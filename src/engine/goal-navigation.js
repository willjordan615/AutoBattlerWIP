import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Shared goal-directed travel: routes use the same static graph and physical
// clearance as combat. No targeting, attack decisions, or encounter rules.
import {cooperativeYield} from './cooperative-traffic.js?v=engine-360-r16';
import {routeAction} from './terrain-route.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {distance} from './geometry.js?v=engine-360-r16';
import {navigationPath,navigationCost,physicalLineClear,clearanceContext,recoverClearance} from './navigation.js?v=engine-360-r16';

export function goalDirection(state,u,goal,speed,dt){
 const r=radiusOf(u)+3,arena=state.arena;
 const step=Math.max(0,speed*dt);
 if(distance(u,goal)<=2){u.navigation=null;return {x:0,y:0}}
 const recovery=recoverClearance(state,u,step);
 if(recovery){u.navigation=null;u.assistedRoute=null;return recovery;}
 const action=routeAction(state,u,goal,dt);
 if(action?.kind==='used'||action?.kind==='wait')return {x:0,y:0};
 let nav=u.navigation;
 // A route can be invalidated by body collision or a changed goal. Replan
 // only on invalidation, not every tick, and preserve valid commitments.
 if(!action&&(!nav||!nav.travelGoal||distance(nav.travelGoal,goal)>1e-7||
    !nav.path.length||!physicalLineClear(u,nav.path[0],arena,r,true))){
  const path=navigationPath(u,goal,arena,r);
  if(!path){u.navigation=null;return {x:0,y:0}}
  nav=u.navigation={travelGoal:{...goal},path:[...path]};
 }
 // A collision may push a fighter past its waypoint. Allow a later waypoint
 // only when clearance and weighted cost both agree; do not backtrack into
 // a teammate or cut a costly hazard detour just to shorten the route.
 if(action?.kind==='walk')nav={path:[action.point]};
 while(nav.path.length>1&&distance(u,nav.path[0])<1)nav.path.shift();
 if(arena.terrain?.length||arena.navigationMode==='exact'){
  for(let i=nav.path.length-1;i>0;i--){
   const p=nav.path[i];
   if(!physicalLineClear(u,p,arena,r,true))continue;
   if(navigationCost(u,[p],arena)<=navigationCost(u,nav.path.slice(0,i+1),arena)+.1){
    nav.path.splice(0,i);break;
   }
  }
 }
 const waypoint=nav.path[0],gap=distance(u,waypoint);
 if(gap<1e-8)return {x:0,y:0};
 const yielding=cooperativeYield(state,u,waypoint);
 const heading=yielding?Math.atan2(u.y-yielding.y,u.x-yielding.x):Math.atan2(waypoint.y-u.y,waypoint.x-u.x);
 const length=Math.min(step,yielding?step:gap);
 const clearance=clearanceContext(state,u,{radius:length+1,seconds:dt});
 let best=null;
 for(const offset of [0,.22,-.22,.45,-.45,.8,-.8,1.2,-1.2]){
  const angle=heading+offset,p={x:u.x+Math.cos(angle)*length,y:u.y+Math.sin(angle)*length};
  if(p.x<20+r||p.x>arenaRight(arena)-r||p.y<20+r||p.y>arenaBottom(arena)-r||!physicalLineClear(u,p,arena,r,true))continue;
  // Prefer forward progress; modest local traffic pressure permits yielding.
  const progress=(yielding?distance(p,yielding)-distance(u,yielding):gap-distance(p,waypoint))/Math.max(.001,length);
  const score=progress*3-clearance(p,dt)*.025;
  if(!best||score>best.score)best={p,angle,score};
 }
 return best&&step>0?{x:(best.p.x-u.x)/step,y:(best.p.y-u.y)/step}:{x:0,y:0};
}
export function moveTowardGoal(state,u,goal,speed,dt){
 const dir=goalDirection(state,u,goal,speed,dt),step=Math.max(0,speed*dt);
 if(dir.x||dir.y){u.x+=dir.x*step;u.y+=dir.y*step;u.facing=Math.atan2(dir.y,dir.x);}
 const n=Math.hypot(dir.x,dir.y);u.move=n?{x:dir.x/n,y:dir.y/n}:dir;u.intent=u.move;
 return distance(u,goal)<=2;
}
