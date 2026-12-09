// Shared fixed-step motion history and Wake patch emission. Exploration
// and combat use the same cadence, radius, lifetime and faction rules.
import {distance} from './geometry.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
export function recordMotion(state,u){
 const path=u.motion||(u.motion=[]);
 if(u.hp>0&&u.chassis.passives.includes('wake')&&state.time>=(u.wakeAt||0)&&path.length&&distance(u,path.at(-1))>.5){
  u.wakeAt=state.time+.5;
  measure(state,u,'wake','patchesCreated');
  state.zones.push({x:u.x,y:u.y,owner:u.owner,source:u,radius:20,dps:0,slow:true,until:state.time+1.2});
 }
 path.push({time:state.time,x:u.x,y:u.y});
 while(path.length>2&&path[1].time<state.time-2)path.shift();
}
