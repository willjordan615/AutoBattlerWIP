// Shared goal-directed travel: routes use the same static graph and physical
// clearance as combat. No targeting, attack decisions, or encounter rules.
import {measure} from './telemetry.js?v=engine-360-r16';
import {routeAction} from './terrain-route.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {distance} from './geometry.js?v=engine-360-r16';
import {navigationPath,navigationCost,physicalLineClear,actorClearance} from './navigation.js?v=engine-360-r16';

export function moveTowardGoal(state,u,goal,speed,dt){
 const r=radiusOf(u)+3,arena=state.arena;
 const step=Math.max(0,speed*dt);
 if(distance(u,goal)<=2){u.navigation=null;return true}
 const action=routeAction(state,u,goal,dt);
 if(action?.kind==='used'||action?.kind==='wait')return distance(u,goal)<=2;
 let nav=u.navigation;
 // A route can be invalidated by body collision or a changed goal. Replan
 // only on invalidation, not every tick, and preserve valid commitments.
 if(!action&&(!nav||!nav.travelGoal||distance(nav.travelGoal,goal)>1e-7||
    !nav.path.length||!physicalLineClear(u,nav.path[0],arena,r,true))){
  const path=navigationPath(u,goal,arena,r);
  if(!path){u.navigation=null;return false}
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
 if(gap<1e-8)return false;
 // A stopped traveler yields briefly to an allied traveler closer to its
 // next waypoint. Use observed net motion, not intended velocity, and a
 // deterministic tie-break. Ordinary combat and enemy collisions are unchanged.
 const recent=u.motion?.find(p=>p.time>=state.time-.65);
 const jammed=recent&&state.time-recent.time>.5&&distance(u,recent)<2;
 const ally=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&a.navigation?.travelGoal&&distance(u,a)<radiusOf(u)+radiusOf(a)+14&&a.navigation.path?.length).sort((a,b)=>distance(u,a)-distance(u,b)||a.id-b.id)[0];
 if(jammed&&ally&&!(u.travelYield?.until>state.time)&&!(ally.travelYield?.until>state.time)){
  const ag=distance(ally,ally.navigation.path[0]),ug=distance(u,waypoint);
  if(ug>ag+1||Math.abs(ug-ag)<=1&&u.id>ally.id){
   u.travelYield={id:ally.id,until:state.time+.8};
   measure(state,u,'navigation','yieldCommitments');
  }
 }
 const yielding=u.travelYield?.until>state.time&&state.units.find(a=>a.id===u.travelYield.id&&a.hp>0&&a.owner===u.owner&&a.navigation?.travelGoal);
 const heading=yielding?Math.atan2(u.y-yielding.y,u.x-yielding.x):Math.atan2(waypoint.y-u.y,waypoint.x-u.x);
 const length=Math.min(step,yielding?step:gap);
 let best=null;
 for(const offset of [0,.22,-.22,.45,-.45,.8,-.8,1.2,-1.2]){
  const angle=heading+offset,p={x:u.x+Math.cos(angle)*length,y:u.y+Math.sin(angle)*length};
  if(p.x<20+r||p.x>700-r||p.y<20+r||p.y>500-r||!physicalLineClear(u,p,arena,r,true))continue;
  // Prefer forward progress; modest local traffic pressure permits yielding.
  const progress=(yielding?distance(p,yielding)-distance(u,yielding):gap-distance(p,waypoint))/Math.max(.001,length);
  const score=progress*3-actorClearance(state,u,p,dt)*.025;
  if(!best||score>best.score)best={p,angle,score};
 }
 if(best){u.x=best.p.x;u.y=best.p.y;u.facing=best.angle;u.move={x:Math.cos(best.angle),y:Math.sin(best.angle)};u.intent=u.move}
 else{u.move={x:0,y:0};u.intent=u.move}
 return distance(u,goal)<=2;
}
