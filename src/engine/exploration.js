// Optional exploration policy. Competitive arenas retain unrestricted
// opponent selection; exploration uses local, unobstructed perception.
import {distance,clearLine} from './geometry.js?v=engine-360-r16';
import {moveTowardGoal} from './goal-navigation.js?v=engine-360-r16';
export function perceivedOpponents(state,u){
 const opponents=state.units.filter(e=>e.hp>0&&e.owner!==u.owner);
 if(!state.exploration)return opponents;
 const range=u.awarenessDistance??state.exploration.awarenessDistance??200;
 return opponents.filter(e=>distance(u,e)<=range&&clearLine(u,e,state.arena));
}
export function exploreWithoutTarget(state,u,st,dt){
 if(!state.exploration)return;
 u.focus=null;u.holdingPosition=false;u.terrainGoal=null;u.moveDecision={x:0,y:0};u.intent={x:0,y:0};u.move={x:0,y:0};
 const goal=state.exploration.goals?.[u.id];
 if(goal&&!u.attack)moveTowardGoal(state,u,goal,st.speed,dt);
}
