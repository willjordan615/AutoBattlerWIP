// Optional exploration policy. Competitive arenas retain unrestricted
// opponent selection; exploration uses local, unobstructed perception.
import {terrainTeamworkEnabled} from './terrain-decisions.js?v=engine-360-r16';
import {unifiedObjectives,selectObjective,adoptTerrainObjective} from './objectives.js?v=engine-360-r16';
import {terrainGoalDirection} from './terrain-tactics.js?v=engine-360-r16';
import {distance,clearLine,bound} from './geometry.js?v=engine-360-r16';
import {createOrderedProximity} from './spatial-perception.js?v=engine-360-r16';
import {moveTowardGoal} from './goal-navigation.js?v=engine-360-r16';
// The intent phase may reuse one stationary index. Action calls construct
// a fresh view after all preceding actors' sequential changes.
export function createPerceptionIndex(state){
 return state.exploration?createOrderedProximity(state.units,{minimum:48}):null;
}
function indexedOpponents(state,u,index){
 const units=state.units,seen=new Set(),range=u.awarenessDistance??state.exploration.awarenessDistance??200;
 const hostile=e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time);
 const report=(observer,r)=>{
  for(const i of index.indices(observer,r)){
   const e=units[i];
   if(!seen.has(i)&&hostile(e)&&distance(observer,e)<=r&&clearLine(observer,e,state.arena))seen.add(i);
  }
 };
 report(u,range);
 if(terrainTeamworkEnabled(state)){
  for(const i of index.indices(u,150)){
   const a=units[i];
   if(a!==u&&a.hp>0&&a.owner===u.owner&&distance(a,u)<=150&&clearLine(a,u,state.arena))
    report(a,a.awarenessDistance??state.exploration.awarenessDistance??200);
  }
 }
 return [...seen].sort((a,b)=>a-b).map(i=>units[i]);
}
export function perceivedOpponents(state,u,index=createPerceptionIndex(state)){
 if(state.exploration&&index)return indexedOpponents(state,u,index);
 const opponents=state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time));
 if(!state.exploration)return opponents;
 const range=u.awarenessDistance??state.exploration.awarenessDistance??200;
 const direct=opponents.filter(e=>distance(u,e)<=range&&clearLine(u,e,state.arena));
 if(!terrainTeamworkEnabled(state))return direct;
 // Local allied reports only: a nearby visible teammate can call out an
 // opponent it actually sees. Never propagate reports through a chain.
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&distance(a,u)<=150&&clearLine(a,u,state.arena));
 return opponents.filter(e=>direct.includes(e)||allies.some(a=>distance(a,e)<=(a.awarenessDistance??state.exploration.awarenessDistance??200)&&clearLine(a,e,state.arena)));
}
export function exploreWithoutTarget(state,u,st,dt){
 if(!state.exploration)return;
 u.focus=null;u.holdingPosition=false;if(!unifiedObjectives(state))u.terrainGoal=null;u.moveDecision={x:0,y:0};u.intent={x:0,y:0};u.move={x:0,y:0};
 const goal=state.exploration.goals?.[u.id];
 if(unifiedObjectives(state)){
  const plan=selectObjective(state,u,null,st,[],goal);
  adoptTerrainObjective(state,u,plan);
  if(plan.terrain){
   const dir=terrainGoalDirection(state,u,null,st,[],dt,{selected:true});
   if(dir){u.x+=dir.x*st.speed*dt;u.y+=dir.y*st.speed*dt;bound(u,state.arena);u.move=u.intent=dir;if(dir.x||dir.y)u.facing=Math.atan2(dir.y,dir.x);return;}
  }
  if(['recuperate','wake-follow','hazard-position','benefit-position'].includes(plan.kind)&&!u.attack){moveTowardGoal(state,u,plan.point,st.speed,dt);return;}
  if(['wake-wait','rally-wait','hazard-hold'].includes(plan.kind)){u.holdingPosition=true;return;}
  if(plan.kind!=='travel')return;
 }
 if(goal&&!u.attack)moveTowardGoal(state,u,goal,st.speed,dt);
}
