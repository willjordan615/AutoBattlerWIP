// Continuous dungeon testbed. All opponents exist at tick zero; checkpoints
// are observations, not scripted movement goals or encounter transitions.
import {dungeonRateSelection,dungeonStep,configureDungeonRate,advanceDungeonRate} from './dungeon-tick-rate.js';
import {ARENAS,spawn,distance,bound,stats} from './simulation.js?v=engine-360-r16';
import {expeditionSquad} from './dungeon-draft.js';
import {scaleDungeonLayout} from './dungeon-world.js';
import {dungeonDifficulty} from './dungeon-progression.js';
import {dungeonMook} from './dungeon-lab.js';
import {createActiveBenchmark,stepActiveBenchmark,activeBenchmarkMetrics} from './dungeon-active-benchmark.js';
import {perceivedOpponents} from './engine/exploration.js?v=engine-360-r16';
const wall=(x,y,w,h)=>Object.freeze({x,y,w,h});
const zone=(x,y,w,h,tags,properties={},cycle=null)=>Object.freeze({x,y,w,h,tags:Object.freeze(tags),properties:Object.freeze(properties),cycle:cycle&&Object.freeze(cycle)});
export const COURSE_ARENA=Object.freeze({
 name:'Expedition Circuit',navigationMode:'exact',
 obstacles:Object.freeze([wall(20,165,520,30),wall(180,325,520,30)]),
 terrain:Object.freeze([
  zone(225,20,76,145,['damage']),
  // The bridge is real safe geometry: two pit regions leave a traversable gap.
  zone(405,20,25,48,['lethal']),
  zone(405,132,25,33,['lethal']),
  zone(510,195,30,130,['damage','periodic'],{damagePerSecond:16},{period:3.5,active:1.25,offset:.5}),
  zone(400,195,100,130,['slow']),
  zone(270,195,75,130,['obscure']),
  zone(75,220,95,78,['beneficial']),
  zone(215,355,90,145,['damage','periodic'],{damagePerSecond:18},{period:5,active:2,offset:2}),
  zone(395,400,38,100,['barrier']),
  zone(485,355,42,70,['solid'])
 ])
});
export const COURSE_BRIDGES=Object.freeze([{x:405,y:68,w:25,h:64}]);
export const COURSE_CHECKPOINTS=Object.freeze([
 {name:'Fire hall',passed:p=>p.x>301&&p.y<165},
 {name:'Bridge crossing',passed:p=>p.x>430&&p.y<165},
 {name:'Eastern doorway',passed:p=>p.x>540&&p.y>=195},
 {name:'Slow and fog gallery',passed:p=>p.x<270&&p.y>195&&p.y<325},
 {name:'Western doorway',passed:p=>p.x<180&&p.y>=355},
 {name:'Pulse and barrier hall',passed:p=>p.x>527&&p.y>355}
]);
export const COURSE_ENEMIES=Object.freeze([
 {type:'bruiser',x:350,y:85},{type:'rogue',x:580,y:96},
 {type:'ranged',x:570,y:260},{type:'bruiser',x:210,y:255},
 {type:'rogue',x:105,y:430},{type:'ranged',x:565,y:455}
]);
export const courseGoal=i=>({x:620,y:389+i*42});
export const FIXED_LAYOUT={arena:COURSE_ARENA,bridges:COURSE_BRIDGES,enemies:COURSE_ENEMIES,checkpoints:COURSE_CHECKPOINTS,starts:[0,1,2].map(i=>({x:80,y:52+i*42})),goals:[0,1,2].map(courseGoal)};
export function createCourse(seed=8127,{utilities=true,layout=FIXED_LAYOUT,previous=null,loadout=utilities?'utility':'bare',worldPreset='standard',workload='balanced',benchmark='resident',tickHz=30,residentProfile='legacy',diagnostics=true}={}){
 layout=scaleDungeonLayout(layout,worldPreset);
 if(benchmark!=='resident')return createActiveBenchmark(seed,layout,{benchmark,worldPreset,workload,utilities,loadout,tickHz});
 const squad=previous?previous.battle.units.filter(u=>u.owner===0).map(u=>u.chassis):expeditionSquad(seed,loadout);
 const difficulty=dungeonDifficulty(layout.depth??1);
 const full=residentProfile==='full';
 // Seed ordinary equipment using the same draft API as the party. Reuse a
 // small set of independently cloned builds; never share mutable chassis.
 const builds=full?Array.from({length:8},(_,i)=>expeditionSquad(seed+i*7919,utilities?'drafted':'bare')):null;
 const foes=layout.enemies.map((e,i)=>{
  if(full)return structuredClone(builds[Math.floor(i/3)%builds.length].find(c=>c.type===e.type));
  const c=dungeonMook(e.type,layout.enemies.length);
  c.mods.hp+=(difficulty.hp-10)/20;c.mods.damage+=(difficulty.damage-1)/2;c.mods.speed+=(difficulty.speed-24)/18;
  return c;
 });
 const players=[{name:'Adventurers',hp:100,squad},{name:'Guardians',hp:100,squad:foes}];
 const b=layout.worldPreset?spawn(players,layout.arena,seed,1,null,[layout.starts,layout.enemies]):spawn(players,ARENAS[0],seed,1);
 if(workload!=='balanced')b.workloadPolicy={mode:workload};
 b.arena=layout.arena;if(diagnostics)b.diagnostics={units:{}};b.moduleTelemetry={};
 b.exploration={partyOwner:0,awarenessDistance:200,goals:Object.fromEntries(squad.map((_,i)=>[i,layout.goals[i]]))};
 for(const u of b.units){
  const i=u.id-u.owner*100,p=u.owner===0?layout.starts[i]:layout.enemies[i];
  u.x=p.x;u.y=p.y;u.awarenessDistance=u.owner===0||full?200:110;
  if(u.owner!==0){if(full){u.squadSize=3;u.hp=u.maxHp=stats(u).hp;}else u.bodyModOverride='withered';}
  else if(previous){
   const old=previous.battle.units.find(a=>a.id===u.id);
   u.hp=Math.min(u.maxHp,old.hp);u.cd=Math.max(0,old.cd||0);
   for(const key of ['mobilityCd','reactionCd','effectActivations'])u[key]=Object.fromEntries(Object.entries(old[key]||{}).filter(([,t])=>Number.isFinite(t)).map(([k,t])=>[k,Math.max(0,t-previous.battle.time)]));
  }
  const old={x:u.x,y:u.y};bound(u,b.arena);
  if(distance(old,u)>1e-7)throw Error('Illegal course spawn');
 }
 const run={course:true,status:'exploring',seed,utilities,loadout,worldPreset,workload,residentProfile,layout,battle:b,
  progress:Object.fromEntries(b.units.filter(u=>u.owner===0).map(u=>[u.id,{checkpoints:[],distance:0,combatSeconds:0,stalledSeconds:0}])),
  discovered:new Set(),history:[],health:b.units.filter(u=>u.owner===0).map(u=>u.hp/u.maxHp)};
 return full?configureDungeonRate(run,dungeonRateSelection('full',tickHz)):run;
}
export function stepCourse(run,profiler=null){
 if(run.benchmark)return stepActiveBenchmark(run,profiler);
 if(run.status!=='exploring')return run.status;
 const b=run.battle,party=b.units.filter(u=>u.owner===0&&u.summonedBy==null);
 const before=new Map(party.map(u=>[u.id,{x:u.x,y:u.y}]));
 // Observe perception before movement and after the real shared combat tick.
 for(const u of party)if(u.hp>0)for(const e of perceivedOpponents(b,u))run.discovered.add(e.id);
 const hz=run.tickHz??30,dt=dungeonStep(run);
 tickCourse(b,dt);
 advanceDungeonRate(run,hz);
 for(const u of party){
  const row=run.progress[u.id],moved=distance(before.get(u.id),u);
  row.distance+=moved;
  if(u.focus!=null)row.combatSeconds+=dt;
  if(u.hp>0){
   if(moved<.05&&u.focus==null&&distance(u,run.layout.goals[u.id])>3)row.stalledSeconds+=dt;
   for(const e of perceivedOpponents(b,u))run.discovered.add(e.id);
   const next=run.layout.checkpoints[row.checkpoints.length];
   if(next?.passed(u)){row.checkpoints.push(b.time);}
  }
 }
 run.health=party.map(u=>Math.max(0,u.hp)/u.maxHp);
 const living=party.filter(u=>u.hp>0);
 if(!living.length||b.time>=(run.layout.deadline??180)){run.status='failed';}
 else if(living.every(u=>distance(u,run.layout.goals[u.id])<=3)){run.status='complete';}
 return run.status;
}
import {tick as tickCourse} from './simulation.js?v=engine-360-r16';
export function courseSummary(run){
 if(run.benchmark){const m=activeBenchmarkMetrics(run);return {seconds:run.battle.time,alive:m.living,defeated:m.actors-m.living,totalEnemies:m.actors,discovered:m.actors,checkpoints:0,dashCrossings:0,wakePatches:0,benchmarkMetrics:m};}
 const b=run.battle,party=b.units.filter(u=>u.owner===0&&u.summonedBy==null),foes=b.units.filter(u=>u.owner!==0&&u.summonedBy==null);
 return {seconds:b.time,alive:party.filter(u=>u.hp>0).length,defeated:foes.filter(u=>u.hp<=0).length,
  totalEnemies:foes.length,discovered:run.discovered.size,checkpoints:Math.min(...party.filter(u=>u.hp>0).map(u=>run.progress[u.id].checkpoints.length),run.layout.checkpoints.length),
  dashCrossings:party.reduce((n,u)=>n+(b.moduleTelemetry?.[u.id]?.dash?.routeCrossings||0),0),
  wakePatches:party.reduce((n,u)=>n+(b.moduleTelemetry?.[u.id]?.wake?.patchesCreated||0),0)};
}
