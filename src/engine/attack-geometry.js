// Authoritative melee hit footprint and shared projectile lane directions.
// Static contact previews are hypotheses, not hits or guaranteed outcomes.
import {ATTACK_TIMING,radiusOf,PROJECTILE_RADIUS} from './config.js?v=engine-360-r16';
import {distance,clearLine,projectileLine,segmentCircleHit} from './geometry.js?v=engine-360-r16';
export function meleeAttackTargets(state,u,angle,st,actors=state.units){
 const profile=ATTACK_TIMING[u.type],wide=(profile.arc+st.area*12)*Math.PI/180;
 const laneCount=Math.min(9,Math.max(1,st.projectiles));
 const laneSpacing=(profile.arc*.7)*Math.PI/180;
 const lanes=Array.from({length:laneCount},(_,i)=>angle+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*laneSpacing));
 const candidates=[];
 for(const enemy of actors){
  if(enemy.owner===u.owner||enemy.hp<=0||enemy.stasisUntil>state.time||state.exploration?.canAttack?.(u,enemy)===false)continue;
  const reach=st.range+st.area*9+radiusOf(enemy);
  if(Math.abs(u.x-enemy.x)>reach+1||Math.abs(u.y-enemy.y)>reach+1)continue;
  const d=distance(u,enemy);
  if(d>reach||d<1e-7||!clearLine(u,enemy,state.arena))continue;
  const bearing=Math.atan2(enemy.y-u.y,enemy.x-u.x);
  const within=lanes.some(lane=>Math.abs(Math.atan2(Math.sin(bearing-lane),Math.cos(bearing-lane)))<=
   wide/2+Math.asin(Math.min(.98,radiusOf(enemy)/Math.max(1,d))));
  if(within)candidates.push({enemy,d});
 }
 candidates.sort((a,b)=>a.d-b.d||a.enemy.id-b.enemy.id);
 return candidates.slice(0,1+Math.max(0,st.piercing)).map(c=>c.enemy);
}


export function volleyHeadings(angle,count){
 return Array.from({length:Math.min(count,9)},(_,i)=>angle+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*.22));
}
export function staticAttackContacts(state,u,p,target,st,known){
 const origin=p===u?u:{...u,x:p.x,y:p.y},angle=Math.atan2(target.y-p.y,target.x-p.x);
 if(st.delivery!=='projectile')return meleeAttackTargets(state,origin,angle,st,known);
 const radius=PROJECTILE_RADIUS+Math.max(0,st.area)*3,hit=new Set();
 for(const heading of volleyHeadings(angle,st.projectiles)){
  const end={x:p.x+Math.cos(heading)*st.range,y:p.y+Math.sin(heading)*st.range};
  const contacts=[];
  for(const e of known){
   if(e.hp<=0||e.stasisUntil>state.time||e.owner===u.owner||state.exploration?.canAttack?.(u,e)===false)continue;
   const t=segmentCircleHit(p,end,e,radius+radiusOf(e));
   if(t===null)continue;
   const q={x:p.x+(end.x-p.x)*t,y:p.y+(end.y-p.y)*t};
   if(projectileLine(p,q,state.arena,radius))contacts.push({e,t});
  }
  contacts.sort((a,b)=>a.t-b.t||a.e.id-b.e.id);
  for(const {e} of contacts.slice(0,1+Math.max(0,st.piercing)))hit.add(e);
 }
 return [...hit];
}
