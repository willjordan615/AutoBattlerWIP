// Experimental encounter controller. Uses the shared deterministic simulation;
// no accounts, matchmaking, player HP, persistent rewards or new combat rules.
import {ARENAS,CHASSIS,STEP,squadStatMultiplier,spawn,tick,makeChassis,bound,distance,stats,resolveCollision} from './simulation.js?v=engine-360-r16';
import {moveTowardGoal} from './engine/goal-navigation.js?v=engine-360-r16';
import {prepareTerrainStep,applyTerrainEffects} from './engine/terrain-effects.js?v=engine-360-r16';
const wall=(x,y,w,h)=>({x,y,w,h});
const zone=(x,y,w,h,tags,properties={},cycle=null)=>Object.freeze({x,y,w,h,tags:Object.freeze(tags),properties:Object.freeze(properties),cycle:cycle&&Object.freeze(cycle)});
export const GALLERY_TERRAIN=Object.freeze([
 zone(225,110,80,120,['damage']),
 zone(220,280,100,110,['slow']),
 zone(370,230,75,60,['lethal']),
 zone(470,100,36,110,['barrier']),
 zone(470,320,36,95,['solid']),
 zone(330,70,90,75,['obscure']),
 zone(140,400,100,65,['beneficial']),
 zone(360,355,70,70,['damage','periodic'],{damagePerSecond:18},{period:5,active:2,offset:2})
]);
const CONNECTED_TERRAIN=Object.freeze([zone(327,200,66,65,['slow'])]);
export const DUNGEON_ROOMS=[
 {name:'Entrance Hall',description:'A baseline engagement with open approaches.',obstacles:[],enemies:['bruiser','ranged'],enemyPositions:[[520,210],[610,300]]},
 {name:'Broken Gallery',description:'Two barriers require a genuine detour and coordinated movement.',obstacles:[wall(235,20,38,260),wall(425,240,38,260)],enemies:['bruiser','rogue'],enemyPositions:[[565,185],[615,320]]},
 {name:'Serpentine Vault',description:'Three alternating walls stress global pathfinding, target changes and congestion.',obstacles:[wall(195,20,32,285),wall(355,215,32,285),wall(515,20,32,285)],enemies:['bruiser','rogue','ranged'],enemyPositions:[[610,180],[610,260],[610,340]]},
 {name:'Terrain Gallery',description:'All eight tags in one arena. Watch the party choose routes through and around labeled terrain.',obstacles:[],terrain:GALLERY_TERRAIN,enemies:['bruiser','rogue','ranged'],enemyPositions:[[610,180],[610,260],[610,340]]},
 {name:'Utility Trial',description:'Bruiser: Wake + Follow Through; Rogue: Dash + Backstep; Ranged: Dodge. Blue Wake patches shelter allies from damaging ground.',obstacles:[],terrain:Object.freeze([zone(185,120,110,300,['damage']),zone(330,120,36,160,['lethal']),zone(400,280,110,130,['slow'])]),enemies:['bruiser','rogue','ranged'],enemyPositions:[[610,180],[610,260],[610,340]],utilityTrial:true}
];
// Two rooms on the same continuous map. The offset doors are connected by
// a bent corridor; no portal, transition teleport or per-room world reset.
const CONNECTED_WALLS=[
 wall(265,20,60,105),wall(265,225,60,275),
 wall(395,20,60,250),wall(395,370,60,130)
];
export const CONNECTED_ROOMS=[
 {name:'West Chamber',description:'Clear the room, then traverse the corridor.',obstacles:CONNECTED_WALLS,terrain:CONNECTED_TERRAIN,enemies:['bruiser','ranged'],enemyPositions:[[205,140],[205,300]]},
 {name:'East Chamber',description:'Reach the next chamber through the offset doorways.',obstacles:CONNECTED_WALLS,terrain:CONNECTED_TERRAIN,enemies:['bruiser','rogue'],enemyPositions:[[625,130],[625,400]]}
];
export const corridorGoal=i=>({x:530,y:155+i*100});
export const expeditionRooms=run=>run.connected?CONNECTED_ROOMS:DUNGEON_ROOMS;
export const LAB_REWARDS=[
 {key:'damage',name:'Power',detail:'+2 base attack damage'},
 {key:'hp',name:'Vitality',detail:'+20 base maximum HP'},
 {key:'speed',name:'Fleetness',detail:'+18 base movement speed'}
];
export function createExpedition(seed=8127,startRoom=0,{connected=false}={}){
 if(!Number.isInteger(startRoom)||!(connected?CONNECTED_ROOMS:DUNGEON_ROOMS)[startRoom])throw new RangeError('Invalid room');
 const squad=['bruiser','rogue','ranged'].map(makeChassis);
 if(!connected&&DUNGEON_ROOMS[startRoom].utilityTrial){
  squad[0].passives.push('wake');squad[0].mods.followthrough=1;
  squad[1].mods.dash=1;squad[1].mods.backstep=1;
  squad[2].mods.dodge=1;squad[2].passives.push('dodge');
 }
 return {seed,room:startRoom,connected,squad,health:[1,1,1],battle:null,status:'ready',history:[]};
}
// Same soft opening profile as the living-menu challengers. Compensate
// for the shared squad multiplier so every enemy has the intended HP/damage.
export function dungeonMook(type,count){
 const c=makeChassis(type),base=CHASSIS[type],mult=squadStatMultiplier(count);
 c.mods.hp=(10-base.hp*mult)/20;
 c.mods.damage=(1-base.damage*mult)/2;
 c.mods.speed=(24-base.speed)/18;
 c.mods.rate=-2;
 if(type==='ranged')c.mods.range=-5;
 return c;
}
export function startRoom(run){
 if(run.status!=='ready')return false;
 const room=expeditionRooms(run)[run.room];
 const players=[{name:'Adventurers',hp:100,squad:run.squad},{name:'Guardians',hp:100,squad:room.enemies.map(type=>dungeonMook(type,room.enemies.length))}];
 const b=spawn(players,ARENAS[0],run.seed+run.room*101,1);
 b.arena={name:room.name,obstacles:room.obstacles,terrain:room.terrain,navigationMode:'exact'};
 for(const u of b.units){
  const i=u.id%100;
  const arrival=run.arrival?.[i]||(run.connected&&run.room===1?corridorGoal(i):{x:90,y:190+i*70});
  const [x,y]=u.owner===0?[arrival.x,arrival.y]:room.enemyPositions[i];
  u.x=x;u.y=y;u.hp=u.owner===0?u.maxHp*run.health[i]:u.maxHp;
  if(u.owner===1)u.bodyModOverride='withered';
  if(u.hp===0)u.reported=true;
  const before={x,y};bound(u,b.arena);
  if(distance(before,u)>1e-7)throw Error('Invalid encounter spawn');
 }
 b.diagnostics={units:{}};
 run.battle=b;run.arrival=null;run.status='fighting';return true;
}
export function stepExpedition(run){
 if(run.status==='traveling')return stepTravel(run);
 if(run.status!=='fighting')return null;
 const b=run.battle,result=tick(b,STEP);
 if(result===null)return null;
 const party=b.units.filter(u=>u.owner===0),foes=b.units.filter(u=>u.owner===1);
 run.health=party.map(u=>Math.max(0,u.hp)/u.maxHp);
 const cleared=party.some(u=>u.hp>0)&&foes.every(u=>u.hp<=0);
 run.history.push({room:run.room,cleared,seconds:b.time,health:[...run.health],attacks:party.reduce((n,u)=>n+u.combatStats.attacks,0)});
 run.status=cleared?(run.room===expeditionRooms(run).length-1?'complete':'reward'):'failed';
 return run.status;
}
export function advanceRoom(run,fighter,key){
 if(run.status!=='reward'||!Number.isInteger(fighter)||!run.squad[fighter]||run.health[fighter]<=0||!LAB_REWARDS.some(r=>r.key===key))return false;
 // Reward values use the actual existing module stat increments.
 run.squad[fighter].mods[key]++;
 run.room++;
 if(run.connected){
  run.status='traveling';run.travelSeconds=0;
  for(const u of run.battle.units){u.navigation=null;u.intent={x:0,y:0};u.move={x:0,y:0}}
  run.battle.projectiles=[];run.battle.zones=[];
  return true;
 }
 run.status='ready';return startRoom(run);
}

// Encounter travel uses the shared global planner and body collision, with
// each surviving fighter assigned a distinct staging goal in the next room.
// Combat time, rewards and match scoring remain outside this travel phase.
function stepTravel(run){
 const b=run.battle;
 run.travelSeconds+=STEP;b.time+=STEP;b.tick++;b.visualEvents=[];
 const terrainOrigins=prepareTerrainStep(b);
 const party=b.units.filter(u=>u.owner===0&&u.hp>0);
 for(const u of party){
  const goal=corridorGoal(u.id%100);
  if(distance(u,goal)>2)moveTowardGoal(b,u,goal,stats(u).speed,STEP);
  else{u.navigation=null;u.intent={x:0,y:0};u.move={x:0,y:0}}
 }
 resolveCollision(b);
 applyTerrainEffects(b,STEP,terrainOrigins);
 const survivors=party.filter(u=>u.hp>0);
 run.health=b.units.filter(u=>u.owner===0).map(u=>Math.max(0,u.hp)/u.maxHp);
 if(survivors.length&&survivors.every(u=>distance(u,corridorGoal(u.id%100))<=2)){
  run.arrival=b.units.filter(u=>u.owner===0).map(u=>u.hp>0?{x:u.x,y:u.y}:corridorGoal(u.id%100));
  run.status='ready';startRoom(run);return run.status;
 }
 if(!survivors.length||run.travelSeconds>60){run.status='failed';return run.status}
 return null;
}
