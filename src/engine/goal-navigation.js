// Shared goal-directed travel: routes use the same static graph and physical
// clearance as combat. No targeting, attack decisions, or encounter rules.
import {radiusOf} from './config.js?v=engine-360-r16';
import {distance} from './geometry.js?v=engine-360-r16';
import {navigationPath,physicalLineClear,actorClearance} from './navigation.js?v=engine-360-r16';

export function moveTowardGoal(state,u,goal,speed,dt){
 const r=radiusOf(u)+3,arena=state.arena;
 const step=Math.max(0,speed*dt);
 if(distance(u,goal)<=2){u.navigation=null;return true}
 let nav=u.navigation;
 // A route can be invalidated by body collision or a changed goal. Replan
 // only on invalidation, not every tick, and preserve valid commitments.
 if(!nav||!nav.travelGoal||distance(nav.travelGoal,goal)>1e-7||
    !nav.path.length||!physicalLineClear(u,nav.path[0],arena,r,true)){
  const path=navigationPath(u,goal,arena,r);
  if(!path){u.navigation=null;return false}
  nav=u.navigation={travelGoal:{...goal},path:[...path]};
 }
 // Never skip across geometry; keep the actual route segments visible.
 while(nav.path.length>1&&distance(u,nav.path[0])<1)nav.path.shift();
 const waypoint=nav.path[0],gap=distance(u,waypoint);
 if(gap<1e-8)return false;
 const heading=Math.atan2(waypoint.y-u.y,waypoint.x-u.x);
 const length=Math.min(step,gap);
 let best=null;
 for(const offset of [0,.22,-.22,.45,-.45,.8,-.8,1.2,-1.2]){
  const angle=heading+offset,p={x:u.x+Math.cos(angle)*length,y:u.y+Math.sin(angle)*length};
  if(p.x<20+r||p.x>700-r||p.y<20+r||p.y>500-r||!physicalLineClear(u,p,arena,r,true))continue;
  // Prefer forward progress; modest local traffic pressure permits yielding.
  const progress=(gap-distance(p,waypoint))/Math.max(.001,length);
  const score=progress*3-actorClearance(state,u,p,dt)*.025;
  if(!best||score>best.score)best={p,angle,score};
 }
 if(best){u.x=best.p.x;u.y=best.p.y;u.facing=best.angle;u.move={x:Math.cos(best.angle),y:Math.sin(best.angle)};u.intent=u.move}
 else{u.move={x:0,y:0};u.intent=u.move}
 return distance(u,goal)<=2;
}
