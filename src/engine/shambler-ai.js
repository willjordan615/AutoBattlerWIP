import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Opt-in enemy decision policy, not a cosmetic or mode flag. The common
// tick still owns collision, attacks, damage, terrain effects and timing.
import {radiusOf} from './config.js?v=engine-360-r16';
import {distance,clamp,bound,attackLine} from './geometry.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {startAttack,advanceAttack,attackMovementMultiplier} from './combat.js?v=engine-360-r16';
import {advanceFollowthrough} from './followthrough.js?v=engine-360-r16';
import {moveTowardGoal} from "./goal-navigation.js?v=engine-360-r16";

export const isShambler=u=>u.chassis.aiPolicy==='shambler';
export function shamblerTarget(state,u,enemies){
 let nearest=null,best=Infinity;
 for(const e of enemies){
  if(e.hp<=0||e.owner===u.owner)continue;
  if(u.tauntedUntil>state.time&&e.id===u.tauntedBy)return e;
  const d=(e.x-u.x)**2+(e.y-u.y)**2;
  if(d<best){nearest=e;best=d;}
 }
 return nearest;
}
// Cache a physical-only view of the same arena. No voluntary hazard layers,
// path weights, hazard forecasts, healing goals or tactical avoidance.
const physicalArenas=new WeakMap();
function physicalArena(arena){
 const old=physicalArenas.get(arena);
 if(old&&old.terrain===arena.terrain&&old.obstacles===arena.obstacles&&old.bounds===arena.bounds)return old.view;
 const view={obstacles:terrainLayer(arena,'movement'),navigationMode:'exact',partitionNavigation:arena.partitionNavigation,bounds:arena.bounds};
 physicalArenas.set(arena,{terrain:arena.terrain,obstacles:arena.obstacles,bounds:arena.bounds,view});
 return view;
}
function pursuit(state,u,target,st,dt){
 const d=distance(u,target);
 if(d<=st.range&&attackLine(u,target,state.arena,st))return {x:0,y:0};
 const step=st.speed*dt,r=radiusOf(u)+3;
 if(d<1e-8||step<=0)return {x:0,y:0};
 const arena=physicalArena(state.arena);
 let point=target;
 // In the open courtyard the direct pursuit path is the entire policy.
 // Solid walls still require a basic legal route in other game modes.
 if(arena.obstacles.length&&!physicalLineClear(u,target,arena,r)){
  const old=u.shamblerRoute;
  if(!old||old.arena!==arena||old.targetId!==target.id||old.until<=state.time){
   const goal={x:clamp(target.x,20+r,arenaRight(state.arena)-r),y:clamp(target.y,20+r,arenaBottom(state.arena)-r)};
   u.shamblerRoute={arena,targetId:target.id,until:state.time+.5,path:navigationPath(u,goal,arena,r)||[]};
  }
  const path=u.shamblerRoute.path;
  while(path.length>1&&distance(u,path[0])<=Math.max(1,step))path.shift();
  if(path.length)point=path[0];
 }else u.shamblerRoute=null;
 const gap=distance(u,point),heading=Math.atan2(point.y-u.y,point.x-u.x),scale=Math.min(1,gap/step);
 if(!arena.obstacles.length)return {x:Math.cos(heading)*scale,y:Math.sin(heading)*scale};
 // Small physical-only fallback if a moving target or collision invalidates
 // the waypoint. This is wall clearance, not terrain intelligence.
 for(const offset of [0,.4,-.4,.8,-.8,1.4,-1.4]){
  const dir={x:Math.cos(heading+offset)*scale,y:Math.sin(heading+offset)*scale};
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  if(p.x>=20+r&&p.x<=arenaRight(state.arena)-r&&p.y>=20+r&&p.y<=arenaBottom(state.arena)-r&&physicalLineClear(u,p,arena,r))return dir;
 }
 return {x:0,y:0};
}
export function stepShambler(state,u,st,enemies,dt,attacks){
 const target=shamblerTarget(state,u,enemies);
 u.focus=target?.id??null;u.holdingPosition=false;
 if(state.exploration?.patrols&&u.attack?.phase==='windup'&&!enemies.some(e=>e.id===u.attack.targetId&&e.hp>0))u.attack=null;
 const patrol=state.exploration?.patrols?.[u.id];
 if(!target&&patrol&&!u.attack){
  u.moveTarget=null;moveTowardGoal(state,u,patrol,st.speed,dt);u.moveDecision=u.move;return;
 }
 if(target&&!u.attack){
  const angle=Math.atan2(target.y-u.y,target.x-u.x);
  const delta=Math.atan2(Math.sin(angle-u.facing),Math.cos(angle-u.facing));
  u.facing+=clamp(delta,-dt*10,dt*10);
  if(u.cd<=0&&distance(u,target)<=st.range&&attackLine(u,target,state.arena,st))startAttack(state,u,target);
 }
 const commit=u.followthroughCommit?.until>state.time-dt;
 const direction=commit?{x:u.followthroughCommit.x,y:u.followthroughCommit.y}:target?pursuit(state,u,target,st,dt):{x:0,y:0};
 u.moveDecision=direction;u.move=direction;u.moveTarget=target?.id??null;
 if(commit)advanceFollowthrough(state,u,dt);
 else if(direction.x||direction.y){
  const step=st.speed*dt*attackMovementMultiplier(u);
  u.x+=direction.x*step;u.y+=direction.y*step;bound(u,state.arena);
 }
 if(u.attack)advanceAttack(state,u,target,st,dt,attacks);
}

