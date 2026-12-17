import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Experimental movement evaluator; retain original production evaluator until a policy is selected.
import {movementLine,distance,clamp,attackLine} from './geometry.js?v=engine-360-r16';
import {clearanceContext,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {positionScore,positionScoreContext,holdingOpportunity,encirclementRisk,boundMovementScoreContexts} from './positioning.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {resolveExposedPosition} from './exposed-movement.js?v=engine-360-r16';
import {workloadPolicy,adaptiveMovementInterval,workloadCount,denseMovementEligible} from './workload-policy.js?v=engine-360-r16';
import {movementScoreExperiment,batchedMovementExperiment} from './movement-score-experiment.js?v=engine-360-r16';
import {movementCadenceActive,movementCadenceFrame,retainedLocalDirection,recordLocalCadence} from './workload-movement-cadence.js?v=engine-360-r16';

export function chooseWorkloadMovement(args){
 const {state,u,target,st,enemies,dt,arena,r,step,valid,encirclement,currentRisk,safety,frustration,recovering,terrainBlocked,hasGoal,exposed}=args;
 const cadenceFrame=movementCadenceActive(state,u)?movementCadenceFrame(args):null;
 if(cadenceFrame){
  const retained=retainedLocalDirection(args,cadenceFrame);
  if(retained){recordLocalCadence(state,u,cadenceFrame,retained,true);return {x:retained.x,y:retained.y};}
 }
 // Free movement: tactical scores choose positions; local actors only penalize
 // immediate overlaps and do not trigger expensive global replanning.
 const angle=Math.atan2(target.y-u.y,target.x-u.x);
 const candidates=[{x:0,y:0}];
 const policy=workloadPolicy(state,u),base=state.decisionCadence?.movementTicks||3;
 const refine=!!(policy?.refine&&!exposed&&!recovering&&!terrainBlocked&&!u.attack&&frustration<.65&&currentRisk<=policy.risk&&hasGoal);
 const dense=denseMovementEligible(args,policy);
 const stride=dense?policy.denseStride:policy?.coarse&&(refine||adaptiveMovementInterval(args,base)>base)?2:1;
 if(policy){workloadCount(state,'movementSweeps');workloadCount(state,'movementCandidates',1+16/stride);if(stride>1)workloadCount(state,'coarseSweeps');}
 for(let i=0;i<16;i+=stride){const a=angle+i*Math.PI/8;candidates.push({x:Math.cos(a),y:Math.sin(a)})}
 const riskSensitivity=clamp(safety,0,1)*currentRisk;
 const holdValue=(recovering?0:holdingOpportunity(state,u,target,st,enemies))*(1-.9*riskSensitivity);
 // Every candidate and legal lookahead lies inside this conservative square.
 const travel=Math.max(Math.abs(step),Math.abs(st.speed*.85),Math.abs(st.speed*.45));
 const shift=Math.max(Math.abs(clamp(u.x,20+r,arenaRight(arena)-r)-u.x),Math.abs(clamp(u.y,20+r,arenaBottom(arena)-r)-u.y));
 const scoped=boundMovementScoreContexts(u,st,Math.max(travel,shift),positionScoreContext(state,u,enemies),encirclement);
 const positionContext=scoped.position,localEncirclement=scoped.encirclement;
 // Extra candidate bookkeeping pays off only for larger threat sets.
 const shareFacts=enemies.length>=48;
 const targetDistance=distance(u,target),recoveryDistance=recovering?distance(u,u.terrainRecovery):0;
 const clearance=clearanceContext(state,u);
 const audit=state.decisionAudit;
 const trace=audit&&state.tick%(audit.interval||15)===0?[]:null;
 // When progress has failed, compare a short legal destination rather than
 // rewarding only a one-tick movement. Safety remains in the tactical score.
 const viabilityLookahead=(dir,p,localScore,pDistance,pRisk)=>{
  if(frustration<.65||holdValue>0||u.attack||(!dir.x&&!dir.y))return 0;
  const look={x:clamp(u.x+dir.x*st.speed*.45,20+r,arenaRight(arena)-r),y:clamp(u.y+dir.y*st.speed*.45,20+r,arenaBottom(arena)-r)};
  const q=movementLine(u,look,arena,r)||physicalLineClear(u,look,arena,r,true)?look:p;
  const qDistance=shareFacts&&q===p?pDistance:distance(q,target);
  const gain=(targetDistance-qDistance)/Math.max(1,st.speed*.45);
  const sight=attackLine(q,target,arena,st)&&terrainBlocked?.6:0;
  const qRisk=shareFacts&&q===p?pRisk:encirclementRisk(localEncirclement,q);
  const safetyCost=Math.max(0,qRisk-currentRisk)*Math.min(2,safety);
  const tacticalDelta=shareFacts?(q===p?localScore-localScore:positionScore(state,u,target,q,st,enemies,localEncirclement,positionContext,qDistance,targetDistance,qRisk)-localScore):positionScore(state,u,target,q,st,enemies,localEncirclement,positionContext)-localScore;
  const traffic=clearance(q,.35)*.008;
  return Math.min(1.1,frustration*.35)*(gain+sight-safetyCost-traffic+Math.min(.6,Math.max(-1.5,tacticalDelta*.4)));
 };
 let best={x:0,y:0,score:-Infinity},bestIndex=-1,holdScore=-Infinity;
 const evaluated=dense?new Set():null;
 // Opt-in research provider: only the initial sweep is eligible. The host
 // computes immutable facts; this loop retains validity, tie order and refinement.
 const provider=shareFacts?movementScoreExperiment(state):null;
 const work=provider?.({state,u,target,st,enemies,dt,r,step,currentRisk,candidates});
 const evaluate=(dir,index,remote)=>{
  evaluated?.add(index);
  if((dir.x||dir.y)&&!valid(dir))return;
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  const supplied=remote&&!work.shadow;
  const pressure=supplied?remote[0]:clearance(p,dt*.8);
  const pDistance=distance(p,target),progress=targetDistance-pDistance;
  // Local steps are only a few pixels. Compare a short legal lookahead as
  // well so a meaningful safety improvement is not drowned out by progress.
  let projectedRisk=currentRisk,pRisk;
  if(supplied){projectedRisk=remote[1];pRisk=remote[2];}
  else if(encirclement&&(dir.x||dir.y)){
   const look={x:clamp(u.x+dir.x*st.speed*.85,20+r,arenaRight(arena)-r),y:clamp(u.y+dir.y*st.speed*.85,20+r,arenaBottom(arena)-r)};
   if(movementLine(u,look,arena,r))projectedRisk=encirclementRisk(localEncirclement,look);
   else projectedRisk=pRisk=encirclementRisk(localEncirclement,p);
  }
  if(shareFacts)pRisk??=encirclementRisk(localEncirclement,p);
  const localScore=supplied?remote[3]:shareFacts?positionScore(state,u,target,p,st,enemies,localEncirclement,positionContext,pDistance,targetDistance,pRisk):positionScore(state,u,target,p,st,enemies,localEncirclement,positionContext);
  if(remote)work.record();
  if(remote&&work.shadow&&![pressure,projectedRisk,pRisk,localScore].every((v,i)=>Object.is(v,remote[i])))throw Error('Live movement score mismatch at actor '+u.id+' candidate '+index);
  const score=localScore-pressure*.09
   +(hasGoal?progress*.09*(1-.8*riskSensitivity):0)+(!(dir.x||dir.y)?holdValue:0)
   +3.5*safety*(currentRisk-projectedRisk)
    +(recovering?.6*(distance(p,u.terrainRecovery)-recoveryDistance):0)
    +viabilityLookahead(dir,p,localScore,pDistance,pRisk);
  if(index===-1)holdScore=score;
  if(trace)trace.push({...dir,score,pressure,progress,encirclementRisk:currentRisk,projectedRisk,holdBonus:!(dir.x||dir.y)?holdValue:0});
  if(score>best.score+1e-8){best={...dir,score};bestIndex=index;}
 };
 // The separate batch experiment proposes headings, not final scores.
 // Preserve live scoring and original ordering; a likely hold or a failed
 // shortlist triggers the original exhaustive sweep.
 const proposal=!work&&stride===1&&!dense&&!refine?batchedMovementExperiment(state)?.select(args):null;
 if(proposal){
  let sampled=0;
  for(let i=0;i<candidates.length;i++)if(proposal.mask&(1<<i)){
   evaluate(candidates[i],i-1);sampled++;
  }
  const accepted=bestIndex>=0&&Number.isFinite(holdScore)&&best.score-holdScore>.04;
  proposal.record(accepted,sampled,candidates.length);
  if(accepted){
   if(policy)workloadCount(state,'movementCandidates',sampled-candidates.length);
  }else{
   if(policy)workloadCount(state,'movementCandidates',sampled);
   best={x:0,y:0,score:-Infinity};bestIndex=-1;holdScore=-Infinity;
   if(trace)trace.length=0;
   for(let i=0;i<candidates.length;i++)evaluate(candidates[i],i-1);
  }
 }else{
  const split=work?.split??candidates.length;
  for(let i=0;i<split;i++)evaluate(candidates[i],i===0?-1:(i-1)*stride);
  if(work){
   const results=work.finish();
   for(let i=split;i<candidates.length;i++)evaluate(candidates[i],i===0?-1:(i-1)*stride,results[i]);
  }
 }
 if(dense){
  // Hierarchical angular search: wide headings, neighboring half-angle,
  // then original 22.5-degree neighbors. Every sampled direction uses the
  // complete tactical score and physical checks. Hold/no viable heading
  // falls back to all directions so a narrow escape is not missed.
  const sample=i=>{i=(i+16)%16;if(evaluated.has(i))return;const a=angle+i*Math.PI/8;evaluate({x:Math.cos(a),y:Math.sin(a)},i);workloadCount(state,'movementCandidates');};
  if(stride===4&&bestIndex>=0){const center=bestIndex;sample(center-2);sample(center+2);}
  if(bestIndex>=0){const center=bestIndex;sample(center-1);sample(center+1);workloadCount(state,'denseRefinements');}
  if(bestIndex<0){for(let i=0;i<16;i++)sample(i);workloadCount(state,'denseFallbacks');}
 }else if(refine&&stride===2&&bestIndex>=0){
  const adjacent=[(bestIndex+15)%16,(bestIndex+1)%16].sort((a,b)=>a-b);
  for(const i of adjacent){const a=angle+i*Math.PI/8;evaluate({x:Math.cos(a),y:Math.sin(a)},i);}
  workloadCount(state,'movementCandidates',2);workloadCount(state,'refinements');
 }
 if(trace){
  const rows=audit.units||=(Object.create(null));
  const row=rows[u.id]||={type:u.type,owner:u.owner,targets:[],moves:[],counts:{}};
  const samples=row.freeChoices||=[];
  if(samples.length<(audit.limit||128)){
   const chosen=trace.find(v=>v.x===best.x&&v.y===best.y);
   const alternative=trace.filter(v=>v!==chosen).sort((a,b)=>b.score-a.score)[0];
   samples.push({tick:state.tick,target:target.id,holdValue,hasGoal,chosen,alternative,
    margin:chosen&&alternative?chosen.score-alternative.score:null});
  }
 }
 if(exposed&&!(best.x||best.y)){
  const dir=resolveExposedPosition(state,u,target,st,enemies,dt,encirclement);
  if(dir){if(cadenceFrame)recordLocalCadence(state,u,cadenceFrame,{x:0,y:0},false);return dir;}
 }
 u.holdingPosition=!(best.x||best.y)&&holdValue>0;
 if(state.moduleTelemetry&&u.chassis.mods.patience&&u.holdingPosition)measure(state,u,'patience',distance(u,target)<=st.range&&attackLine(u,target,state.arena,st)?'holdWithAttackAccessSeconds':'holdAwaitingApproachSeconds',dt);
 if(u.holdingPosition){
  u.navProgress=null;u.navMotion={x:u.x,y:u.y,time:state.time,stalls:0};
 }
 if(cadenceFrame)recordLocalCadence(state,u,cadenceFrame,best,false);
 return {x:best.x,y:best.y};
}
