// Bridge strategic rally orders into Dungeon Lab. Only the shared engine
// moves fighters, chooses targets, resolves attacks and changes health.
import {createCourse} from '../dungeon-course.js?v=course-1';
import {tick,STEP,distance} from '../simulation.js?v=engine-360-r16';
import {formation,scale} from './travel.js?v=engine1';
import {sightRadius,visible} from './cover.js?v=engine1';

const slots=['bruiser','rogue','ranged'].map(type=>formation.find(f=>f.type===type));
function goal(s,f){
 return {x:s.x+f.dx*scale,y:s.y+(f.dy-(f.type==='bruiser'?16*(s.inside||0):0))*scale};
}
export function encounter(arena,s,guards,seed=617){
 const starts=slots.map(f=>goal(s,f));
 const layout={arena,worldPreset:'standard',starts,goals:starts.slice(),checkpoints:[],
  enemies:guards.map(p=>({...p,type:'bruiser'}))};
 const run=createCourse(seed,{layout,loadout:'utility',diagnostics:false});
 const state=run.battle,team=state.units.filter(u=>u.owner===0);
 const enemies=state.units.filter(u=>u.owner===1);
 for(const [i,u] of enemies.entries()){
  u.bodyMod=u.bodyModOverride=guards[i].bodyMod;
  u.chassis.aiPolicy='shambler';
 }
 for(const u of state.units)u.awarenessDistance=sightRadius;
 state.terrainTeamwork=false;
 s.fighters=Object.fromEntries(team.map(u=>[u.type,u]));
 return {arena,team,guards:enemies,state,run};
}

// Limit the navigation graph to nearby geometry. Keep global coordinates,
// bounds and all actors. Refresh when any party member enters another sector.
function localArena(b){
 const team=b.team.filter(u=>u.hp>0);
 const key=team.map(u=>Math.floor(u.x/800)+','+Math.floor(u.y/800)).join('/');
 if(key===b.sector)return;
 b.sector=key;
 const near=o=>team.some(u=>u.x>=o.x-1800&&u.x<=o.x+o.w+1800&&u.y>=o.y-1800&&u.y<=o.y+o.h+1800);
 b.state.arena=Object.freeze({...b.arena,obstacles:Object.freeze(b.arena.obstacles.filter(near)),
  terrain:Object.freeze(b.arena.terrain.filter(near))});
}
export function stepBattle(b,s){
 const {team,state,guards}=b;
 localArena(b);
 for(const u of team)state.exploration.goals[u.id]=goal(s,formation.find(f=>f.type===u.type));
 for(const u of guards)if(u.attack?.phase==='windup'){
  const target=team.find(t=>t.id===u.attack.targetId);
  if(!target?.hp||!visible(b.arena,u,target))u.attack=null;
 }
 for(const u of state.units){u.lastX=u.x;u.lastY=u.y;}
 tick(state,STEP);
 for(const u of state.units){
  const d=Math.hypot(u.x-u.lastX,u.y-u.lastY);
  u.walking=d>.001;u.stride=(u.stride||0)+d;
 }
 const living=team.filter(u=>u.hp>0);
 b.engaged=state.projectiles.length>0||state.units.some(u=>u.hp>0&&(u.focus!=null||u.attack));
 b.lag=Math.max(0,...living.map(u=>distance(u,state.exploration.goals[u.id])));
 return b.engaged||b.lag>3;
}
