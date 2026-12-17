// Research-only scoring kernel. No movement, RNG, cooldown or combat mutation.
// Score the same fixed set of candidates on an immutable encounter view with
// the production position, encirclement and projected-clearance functions.
import {STEP,radiusOf} from '../src/engine/config.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {clamp,distance,movementLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from '../src/engine/world-bounds.js?v=engine-360-r16';
import {clearanceContext} from '../src/engine/navigation.js?v=engine-360-r16';
import {encirclementContext,encirclementRisk,positionScoreContext,positionScore,boundMovementScoreContexts} from '../src/engine/positioning.js?v=engine-360-r16';

export const CANDIDATES=17,SCORE_STRIDE=3;
export function scoreSweep(state,index,out,start=0,end=CANDIDATES,coarse=false){
 const u=state.units[index],offset=index*CANDIDATES*SCORE_STRIDE;
 const enemies=state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time));
 const target=enemies.find(e=>e.id===u.focus)??enemies[0];
 if(u.hp<=0||!target){out.fill(NaN,offset+start*SCORE_STRIDE,offset+end*SCORE_STRIDE);return;}
 const st=stats(u),step=st.speed*STEP,r=radiusOf(u)+3,arena=state.arena;
 const angle=Math.atan2(target.y-u.y,target.x-u.x);
 const travel=Math.max(Math.abs(step),Math.abs(st.speed*.85),Math.abs(st.speed*.45));
 const shift=Math.max(Math.abs(clamp(u.x,20+r,arenaRight(arena)-r)-u.x),Math.abs(clamp(u.y,20+r,arenaBottom(arena)-r)-u.y));
 const raw=encirclementContext(state,u,enemies);
 const {position,encirclement}=boundMovementScoreContexts(u,st,Math.max(travel,shift),positionScoreContext(state,u,enemies),raw);
 const clearance=clearanceContext(state,u),oldDistance=distance(u,target);
 for(let k=start;k<end;k+=coarse&&k>0?2:1){
  const a=angle+(k-1)*Math.PI/8,dx=k?Math.cos(a):0,dy=k?Math.sin(a):0;
  const p={x:u.x+dx*step,y:u.y+dy*step};
  const risk=encirclementRisk(encirclement,p),d=distance(p,target);
  const score=positionScore(state,u,target,p,st,enemies,encirclement,position,d,oldDistance,risk);
  let projected=risk;
  if(k&&raw){
   const look={x:clamp(u.x+dx*st.speed*.85,20+r,arenaRight(arena)-r),y:clamp(u.y+dy*st.speed*.85,20+r,arenaBottom(arena)-r)};
   if(movementLine(u,look,arena,r))projected=encirclementRisk(encirclement,look);
  }
  const j=offset+k*SCORE_STRIDE;
  out[j]=score;out[j+1]=clearance(p,STEP*.8);out[j+2]=projected;
 }
}
export function scoreBatch(state,out,start=0,end=state.units.length){
 for(let i=start;i<end;i++)scoreSweep(state,i,out);
 return out;
}
