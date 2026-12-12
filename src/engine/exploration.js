// Optional exploration policy. Competitive arenas retain unrestricted
// opponent selection; exploration uses local, unobstructed perception.
import {terrainTeamworkEnabled} from './terrain-decisions.js?v=engine-360-r16';
import {unifiedObjectives,selectObjective,adoptTerrainObjective} from './objectives.js?v=engine-360-r16';
import {terrainGoalDirection} from './terrain-tactics.js?v=engine-360-r16';
import {distance,clearLine,bound} from './geometry.js?v=engine-360-r16';
import {moveTowardGoal} from './goal-navigation.js?v=engine-360-r16';
export function perceivedOpponents(state,u){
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
