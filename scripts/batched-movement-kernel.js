// Research policy: frozen coarse headings propose a bounded set for live full scoring.
// No cached score is ever used as an authoritative movement score.
import {CANDIDATES,SCORE_STRIDE,scoreSweep} from './movement-score-kernel.js';
import {STEP,radiusOf} from '../src/engine/config.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {distance,clamp,movementLine,rectHit} from '../src/engine/geometry.js?v=engine-360-r16';
import {terrainLayer} from '../src/engine/terrain.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from '../src/engine/world-bounds.js?v=engine-360-r16';
export const PLAN_STRIDE=10;
export function buildHeadingPlans(state,eligible,plans,start=0,end=state.units.length){
 const scores=new Float64Array(state.units.length*CANDIDATES*SCORE_STRIDE),arena=state.arena;
 const solids=terrainLayer(arena,'voluntary');
 for(let i=start;i<end;i++){
  const base=i*PLAN_STRIDE;
  plans[base]=0;
  if(!eligible[i])continue;
  const u=state.units[i],target=state.units.find(e=>e.id===u.focus&&e.owner!==u.owner&&e.hp>0&&!(e.stasisUntil>state.time));
  if(!target||u.hp<=0)continue;
  const st=stats(u),r=radiusOf(u)+3,step=st.speed*STEP,angle=Math.atan2(target.y-u.y,target.x-u.x);
  const origin=distance(u,target),safety=u.chassis.weights.safety||0,hasGoal=origin>Math.min(st.range*.85,st.range-5);
  scoreSweep(state,i,scores,0,CANDIDATES,true);
  const offset=i*CANDIDATES*SCORE_STRIDE,risk=scores[offset+2];
  if(!Number.isFinite(risk))continue;
  const ranked=[];
  for(let k=1;k<CANDIDATES;k+=2){
   const a=angle+(k-1)*Math.PI/8,p={x:u.x+Math.cos(a)*step,y:u.y+Math.sin(a)*step};
   if(p.x<20+r||p.x>arenaRight(arena)-r||p.y<20+r||p.y>arenaBottom(arena)-r||!movementLine(u,p,arena,0)||solids.some(o=>rectHit(p.x,p.y,r,o)))continue;
   const j=offset+k*SCORE_STRIDE;
   const score=scores[j]-.09*scores[j+1]+(hasGoal?(origin-distance(p,target))*.09*(1-.8*clamp(safety,0,1)*risk):0)+3.5*safety*(risk-scores[j+2]);
   if(Number.isFinite(score))ranked.push({k,score});
  }
  if(ranked.length<2)continue;
  ranked.sort((a,b)=>b.score-a.score||a.k-b.k);
  const first=ranked[0].k,second=ranked[1].k;
  const mask=1|(1<<first)|(1<<second)|(1<<((first+14)%16+1))|(1<<(first%16+1));
  plans.set([mask,target.id,u.x,u.y,target.x,target.y,st.speed,risk,u.owner,target.owner],base);
 }
}
