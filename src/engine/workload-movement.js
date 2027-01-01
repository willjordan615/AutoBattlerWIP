import {activeTickProfile} from './phase-profiler.js?v=engine-360-r16';
import {predictsEncirclement} from './encirclement.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Experimental movement evaluator; retain original production evaluator until a policy is selected.
import {movementLine,distance,clamp,attackLine} from './geometry.js?v=engine-360-r16';
import {clearanceContext,physicalLineClear} from './navigation.js?v=navmesh1';
import {positionScore,positionScoreContext,holdingOpportunity,encirclementRisk,boundMovementScoreContexts} from './positioning.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {resolveExposedPosition} from './exposed-movement.js?v=engine-360-r16';
import {workloadPolicy,adaptiveMovementInterval,workloadCount,denseMovementEligible} from './workload-policy.js?v=engine-360-r16';
import {packedBoundKernel} from './packed-bound-kernel.js?v=engine-360-r16';
import {prepareBoundScore} from './position-bound-score.js?v=engine-360-r16';
import {batchedPositionContext} from './batched-movement-sample.js';
import {movementCadenceActive,movementCadenceFrame,retainedLocalDirection,recordLocalCadence} from './workload-movement-cadence.js?v=engine-360-r16';

// Offline synchronous experiment. Never retain a snapshot across actors.
let splitSweep=null;
export function withMovementSweep(split,run){
 const prior=splitSweep;
 splitSweep=split;
 try{return run();}finally{splitSweep=prior;}
}
export function chooseWorkloadMovement(args){
 const p=activeTickProfile;if(!p)return chooseWorkloadMovementCore(args);
 p.count('workloadMovementCalls');const start=p.now();
 try{return chooseWorkloadMovementCore(args);}finally{p.add('workloadMovement',start);}
}
function chooseWorkloadMovementCore(args){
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
 // Emergency/recovery/blocked travel always receives the exact live scorer.
 const field=args.field??null;
 const sweepRadius=Math.max(travel,shift);
 let scoped=null;
 const live=()=>scoped??=boundMovementScoreContexts(u,st,sweepRadius,positionScoreContext(state,u,enemies,{radius:sweepRadius,st}),args.getEncirclement?args.getEncirclement():encirclement);
 if(!field)live();
 // Exact candidate rejection only for dense, solo, ordinary movement.
 // No score or cadence changes for small, spread, allied or emergency sweeps.
 const packed=state.movementBoundPruning!==false&&!field&&!state.decisionAudit&&!recovering&&!terrainBlocked&&
  (frustration<.65||holdValue>0||u.attack)&&!live().position.allies.length&&
  live().position.enemyForecast.length>=24&&!live().position.enemyQuery?
  packedBoundKernel(state,u,target,st,live().position,sweepRadius,step):null;
 const forecast=field||packed?undefined:splitSweep?.(args,candidates,live().position);
 const facts=p=>field?.(p)??null;
 const riskAt=(p,f)=>f?.risk??encirclementRisk(live().encirclement,p);
 const scoreAt=(p,d,old,risk,f)=>f?positionScore(state,u,target,p,st,enemies,null,batchedPositionContext,d,old,risk,f):
  positionScore(state,u,target,p,st,enemies,live().encirclement,live().position,d,old,risk,forecast?.(p));
 const planningRisk=currentRisk;
 const referenceRisk=()=>field&&args.getLiveRisk?args.getLiveRisk():currentRisk;
 // Extra candidate bookkeeping pays off only for larger threat sets.
 const shareFacts=enemies.length>=48;
 const targetDistance=distance(u,target),recoveryDistance=recovering?distance(u,u.terrainRecovery):0;
 const clearanceSweep={radius:Math.max(travel,shift)+2,seconds:Math.max(dt*.8,.35)};
 let liveClearance=null;const clearance=(p,t)=>(liveClearance??=clearanceContext(state,u,clearanceSweep))(p,t);
 if(!field)liveClearance=clearanceContext(state,u,clearanceSweep);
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
  const qField=facts(q),qRisk=shareFacts&&q===p?pRisk:riskAt(q,qField);
  const safetyCost=Math.max(0,qRisk-(qField?planningRisk:referenceRisk()))*Math.min(2,safety);
  const tacticalDelta=shareFacts?(q===p?localScore-localScore:scoreAt(q,qDistance,targetDistance,qRisk,qField)-localScore):scoreAt(q,undefined,undefined,undefined,qField)-localScore;
  const traffic=clearance(q,.35)*.008;
  return Math.min(1.1,frustration*.35)*(gain+sight-safetyCost-traffic+Math.min(.6,Math.max(-1.5,tacticalDelta*.4)));
 };
 let best={x:0,y:0,score:-Infinity},bestIndex=-1;
 const evaluated=dense?new Set():null;
 const evaluate=(dir,index)=>{
  evaluated?.add(index);
  if((dir.x||dir.y)&&!valid(dir))return;
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  const pField=facts(p);
  const pressure=pField?.crowd??clearance(p,dt*.8);
  const pDistance=distance(p,target),progress=targetDistance-pDistance;
  // Local steps are only a few pixels. Compare a short legal lookahead as
  // well so a meaningful safety improvement is not drowned out by progress.
  let projectedRisk=pField?planningRisk:referenceRisk(),pRisk,projectedField=pField;
  if((encirclement||field&&predictsEncirclement(u))&&(dir.x||dir.y)){
   const look={x:clamp(u.x+dir.x*st.speed*.85,20+r,arenaRight(arena)-r),y:clamp(u.y+dir.y*st.speed*.85,20+r,arenaBottom(arena)-r)};
   if(movementLine(u,look,arena,r)){projectedField=facts(look);projectedRisk=riskAt(look,projectedField);}
   else projectedRisk=pRisk=riskAt(p,pField);
  }
  // The live hold point was scored before the sweep; do not repeat its
  // exact encirclement calculation when no field approximation is in use.
  if(!field&&args.getLiveRisk&&!(dir.x||dir.y))pRisk=currentRisk;
  if(shareFacts||pField)pRisk??=riskAt(p,pField);
  if(packed?.canPrune&&Number.isFinite(best.score)){
   const scorer=prepareBoundScore(state,u,target,p,st,live().position,pDistance,targetDistance,pRisk??riskAt(p,null),pressure,progress,
    !(dir.x||dir.y)?holdValue:0,safety,referenceRisk()-projectedRisk,0,hasGoal,riskSensitivity);
   if(scorer){
    const verify=state.movementBoundPruning==='verify';
    const loses=f=>scorer(f)<best.score-1e-7;
    let exact=packed(p,loses);
    if(exact===false&&!verify)return;
    const rejected=exact===false;
    if(rejected)exact=packed(p);
    if(exact){
     const score=scorer(exact);
     if(verify){
      const local=scoreAt(p,pDistance,targetDistance,pRisk,null);
      const reference=local-pressure*.09+(hasGoal?progress*.09*(1-.8*riskSensitivity):0)+(!(dir.x||dir.y)?holdValue:0)+3.5*safety*(referenceRisk()-projectedRisk)+0+0;
      if(score!==reference||rejected&&reference>best.score+1e-8)throw Error('Unsafe movement bound at tick '+state.tick);
     }
     if(!rejected&&score>best.score+1e-8){best={...dir,score};bestIndex=index;}return;
    }
   }
  }
  const localScore=shareFacts||pField?scoreAt(p,pDistance,targetDistance,pRisk,pField):scoreAt(p,undefined,undefined,pRisk,null);
  const score=localScore-pressure*.09
   +(hasGoal?progress*.09*(1-.8*riskSensitivity):0)+(!(dir.x||dir.y)?holdValue:0)
   +3.5*safety*((projectedField?planningRisk:referenceRisk())-projectedRisk)
    +(recovering?.6*(distance(p,u.terrainRecovery)-recoveryDistance):0)
    +viabilityLookahead(dir,p,localScore,pDistance,pRisk);
  if(trace)trace.push({...dir,score,pressure,progress,encirclementRisk:currentRisk,projectedRisk,holdBonus:!(dir.x||dir.y)?holdValue:0});
  if(score>best.score+1e-8){best={...dir,score};bestIndex=index;}
 };
 try{
  for(let i=0;i<candidates.length;i++)evaluate(candidates[i],i===0?-1:(i-1)*stride);
 }finally{forecast?.finish();}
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
