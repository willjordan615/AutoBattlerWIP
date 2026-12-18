// Experimental cadence frames; keep ordinary cadence frame layout unchanged.
// Deterministic free-movement cadence. This does not skip route handling,
// recovery, utilities, attack timing or physical validation.
import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {adaptiveMovementInterval,workloadPolicy,workloadCount} from './workload-policy.js?v=engine-360-r16';
export function movementCadenceActive(state,u){
 const p=state.decisionCadence,n=p?.movementTicks;
 return Number.isInteger(n)&&n>=2&&n<=(p.staggered===true?5:3)&&(!p.owners||p.owners.includes(u.owner));
}
export function movementCadenceFrame({state,u,target,st,terrainBlocked,hasGoal,currentRisk}){
 return {tick:state.tick,targetId:target.id,phase:u.attack?.phase??null,
  targetAccess:!terrainBlocked&&distance(u,target)<=st.range,hasGoal,
  currentRisk,x:u.x,y:u.y,targetX:target.x,targetY:target.y,speed:st.speed,
  traffic:u.navigationActorPressure??0};
}
export function retainedLocalDirection(args,frame){
 const {state,u,target,st,valid,exposed,recovering,frustration,step}=args;
 if(!movementCadenceActive(state,u))return null;
 const base=state.decisionCadence.movementTicks;
 const policy=workloadPolicy(state,u),n=policy?adaptiveMovementInterval(args,base):base,old=u.localCadence;
 if(n>base)workloadCount(state,policy?.denseStride?'denseMoveChecks':'quietMoveChecks');
 if(!old||((state.tick+u.id)%n+n)%n===0||old.lastTick!==state.tick-1||
  state.tick-old.frame.tick>=n||exposed||recovering||frustration>=.65||
  u.tauntedUntil>state.time||u.revisedMobilityAt===state.time)return null;
 const prev=old.frame,dir=old.dir;
 // Never retain a hold or idle command: live hold opportunity can change.
 if(!(dir.x||dir.y)||prev.targetId!==frame.targetId||prev.phase!==frame.phase||
  prev.targetAccess!==frame.targetAccess||prev.hasGoal!==frame.hasGoal||
  Math.abs(prev.currentRisk-frame.currentRisk)>(policy?.denseStride?.08:.15)||prev.speed!==frame.speed||
  (policy?.denseStride&&Math.abs((prev.traffic??0)-frame.traffic)>Math.max(10,Math.abs(prev.traffic??0)*.20))||
  distance(u,prev)>Math.max(8,step*n*2)||distance(target,{x:prev.targetX,y:prev.targetY})>18||
  !valid(dir))return null;
 // A newly reachable attack must be appraised rather than walked past.
 if(!u.attack&&u.cd<=0&&distance(u,target)<=st.range&&attackLine(u,target,state.arena,st))return null;
 return dir;
}
export function recordLocalCadence(state,u,frame,dir,retained){
 if(!movementCadenceActive(state,u))return;
 const counts=state.movementCadenceCounts||={full:0,retained:0};
 counts[retained?'retained':'full']++;
 if(retained)u.localCadence.lastTick=state.tick;
 else u.localCadence={frame,dir:{x:dir.x,y:dir.y},lastTick:state.tick};
}
