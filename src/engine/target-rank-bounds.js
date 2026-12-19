// Conservative far-candidate proof for the existing cheap shortlist rank.
// No change to the full score, ordering, or number of finalists. Every other
// slot (nearest, wounded, current focus, reachable and distinct owner) must
// also be unable to improve before a candidate is skipped.
import {localTargetEnemies} from './target-neighborhood.js?v=engine-360-r16';
import {distance} from './geometry.js?v=engine-360-r16';
import {actionRankBounds} from './action-movement-index.js?v=engine-360-r16';

export function createRankCutoff(state,u,enemies,context){
 if(state.targetRankPruning===false||context.phaseRankInputs!==true||!context.neutralStandings||
  enemies.length<(state.targetRankPruning==='verify'?48:192))return null;
 const w=u.chassis.weights,range=context.st.range,damage=context.st.damage;
 if(!Number.isFinite(range)||range<0||range>1e7||!Number.isFinite(damage)||Math.abs(damage)>1e7||
  !Number.isFinite(u.x)||!Number.isFinite(u.y)||Math.abs(u.x)>1e7||Math.abs(u.y)>1e7)return null;
 const wk=w.kill||0,wd=w.damage||0,wt=w.threat||0,wx=w.distance||0,ws=w.safety||0,wp=w.protection||0,wf=w.preferredRange||0,wi=w.independent||0,wo=w.opportunist||0,wy=w.pursuer||0,wc=w.challenger||0;
 if(w.matchElimination||w.roundElimination||w.underdog||![wk,wd,wt,wx,ws,wp,wf,wi,wo,wy,wc].every(v=>Number.isFinite(v)&&v>=0&&v<=32))return null;
 const slope=(wx+wf-ws)/500;
 if(slope<.0001)return null; // no proof for distant-preference or nearly flat ranks
 const facts=actionRankBounds(state,u,enemies);if(!facts)return null;
 // Past access falloff the damage term is zero; range preference is linear.
 // kill and challenger are complementary; the remaining terms have finite
 // actor-independent maxima. Focus matches are handled separately by caller.
 const intercept=Math.max(wk,wc)+wt*(facts.maxDamage/30+.5)+wx+wf*(1+range/500)+
  (context.allyIds.size?wp:0)+(context.allies.length?wi:0)+wo+wy*facts.maxIntent;
 const far=range+Math.max(35,range*.5)+2;
 // All rank operands in the tracked domain are <= 1e7 in magnitude, weights
 // <= 32, and slope >= 1e-4. Outward score margin 0.01 greatly exceeds double
 // rounding error under those bounds; the extra two arena units also protect
 // the squared-distance test, access cutoff and nearest-slot tie.
 return (threshold,nearest)=>{
  if(!Number.isFinite(threshold)||!Number.isFinite(nearest))return Infinity;
  const cutoff=Math.max(far,nearest,(intercept-threshold+.01)/slope)+2;
  return cutoff*cutoff;
 };
}

// Exact scores from a small local sample are a lower bound on the final
// global Kth and second-owner winners. This only seeds the exclusion proof;
// every eventual finalist is still visited in original global order.
export function seedRankCutoff(state,u,enemies,context,policy,rankOf){
 if(state.targetRankSeeding===false||enemies.length<500)return null;
 const rows=localTargetEnemies(state,u,enemies,Math.max(190,context.st.range+80));
 const n=Math.min(32,rows.length);
 if(rows===enemies||n<policy.shortlist+1)return null;
 const top=[];let first=null,second=null,nearest=Infinity;
 for(let i=0;i<n;i++){
  const e=rows[Math.floor(i*rows.length/n)],d=distance(u,e),ratio=Math.max(0,Math.min(1,e.hp/e.maxHp));
  const score=rankOf(e,d,ratio,context.statsFor(e));
  if(!Number.isFinite(score)||!Number.isFinite(d)||!Number.isFinite(ratio))return {invalid:true};
  if(!Number.isFinite(e.owner))return null;
  nearest=Math.min(nearest,d);
  let j=top.length;while(j&&score>top[j-1])j--;
  if(j<policy.shortlist){top.splice(j,0,score);if(top.length>policy.shortlist)top.pop();}
  if(first?.owner===e.owner){if(score>first.score)first={owner:e.owner,score};}
  else if(!first||score>first.score){second=first;first={owner:e.owner,score};}
  else if(!second||score>second.score)second={owner:e.owner,score};
 }
 return top.length===policy.shortlist&&second?{threshold:Math.min(top.at(-1),second.score),nearest}:null;
}
