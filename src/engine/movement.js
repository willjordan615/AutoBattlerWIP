import {activeTickProfile} from './phase-profiler.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Movement orchestration; local scoring, deliberate maneuvers and exposed recovery have independent owners.
import {routeAppraisalEnabled,engagementPoints} from './engagement-route.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {movementLine,distance,rectHit,clamp,attackLine,nearBodyBlocker,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {actorClearance,clearanceContext,navigationPath,navigationCost,physicalLineClear,recoverClearance} from './navigation.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {cooperativeEngagement,positionScore,positionScoreContext,holdingOpportunity,encirclementContext,encirclementRisk} from './positioning.js?v=engine-360-r16';
import {coordinationStacks} from './stats.js?v=engine-360-r16';
import {engagementPenalty,engagementAccess,exposedAt,exposedIdleUrgent} from './targeting.js?v=engine-360-r16';
import {routeAction} from './terrain-route.js?v=engine-360-r16';
import {terrainGoalDirection} from './terrain-tactics.js?v=engine-360-r16';
import {cooperativeYield,combatYieldDirection} from './cooperative-traffic.js?v=engine-360-r16';
import {unifiedObjectives,selectObjective,adoptTerrainObjective} from './objectives.js?v=engine-360-r16';
import {goalDirection} from './goal-navigation.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {resolveExposedPosition} from './exposed-movement.js?v=engine-360-r16';
import {deliberateManeuver,maneuverProfile} from './deliberate-maneuver.js?v=engine-360-r16';
import {chooseLocalMovement} from './local-movement.js?v=engine-360-r16';
import {chooseWorkloadMovement} from './workload-movement.js?v=engine-360-r16';
import {currentTargetBatch} from './batched-target-plan.js';
import {movementFieldSampler} from './batched-movement-sample.js';
import {workloadPolicy} from './workload-policy.js?v=engine-360-r16';
import {combatJudgmentEnabled} from './combat-judgment.js?v=engine-360-r16';
import {containedAttackDirection} from './containment.js?v=engine-360-r16';
export {deliberateManeuver} from './deliberate-maneuver.js?v=engine-360-r16';

export function chooseMovement(state,u,target,st,enemies,dt){
 const p=activeTickProfile;if(!p)return chooseMovementCore(state,u,target,st,enemies,dt);
 p.count('movementCalls');const start=p.now();
 try{return chooseMovementCore(state,u,target,st,enemies,dt);}finally{p.add('movement',start);}
}
function chooseMovementCore(state,u,target,st,enemies,dt){
 u.previouslyHolding=!!u.holdingPosition;u.holdingPosition=false;
 u.supportingAlly=null;u.supportMode=null;
 const arena=state.arena,step=st.speed*dt,r=radiusOf(u)+3;
 const clearance=recoverClearance(state,u,step);
 if(clearance&&!u.attack){u.navigation=null;u.assistedRoute=null;return clearance;}
 const experimental=!!currentTargetBatch(state)?.fieldResult,safety=u.chassis.weights.safety||0;
 let encirclement,liveRisk,initialized=false;
 const getEncirclement=()=>{if(!initialized){encirclement=encirclementContext(state,u,enemies);initialized=true;}return encirclement;};
 const getLiveRisk=()=>liveRisk??=encirclementRisk(getEncirclement(),u);
 // Legacy control preserves eager context timing.
 if(!experimental&&!combatJudgmentEnabled(state,u))getLiveRisk();
 const unified=unifiedObjectives(state);
 const objective=unified?selectObjective(state,u,target,st,enemies,state.exploration?.goals?.[u.id]):null;
 if(unified){
  adoptTerrainObjective(state,u,objective);
  if(['travel','recuperate','hazard-position','wake-follow','utility-bait','benefit-position','rejoin'].includes(objective.kind))return goalDirection(state,u,objective.point,st.speed,dt);
  if(['ground-cast','observe','wake-wait','hazard-hold','rally-wait'].includes(objective.kind)){u.navigation=null;u.holdingPosition=true;return {x:0,y:0};}
  if(u.navigation?.travelGoal)u.navigation=null;
  if(objective.kind==='engage')u.supportNavigation=null;
 }
 const terrainDirection=terrainGoalDirection(state,u,target,st,enemies,dt,{selected:unified});
 if(terrainDirection){u.navigation=null;u.navProgress=null;u.localEscape=null;u.supportNavigation=null;return terrainDirection;}
 const contained=containedAttackDirection(state,u,target,st,enemies);if(contained)return contained;
 if((!unified||objective.kind==='engage')&&!u.attack&&distance(u,target)>st.range+8&&!(u.tauntedUntil>state.time)){
  const d=distance(u,target),gap=Math.max(st.range*.75,r+radiusOf(target)+3);
  const goal={x:target.x+(u.x-target.x)/d*gap,y:target.y+(u.y-target.y)/d*gap};
  const action=routeAction(state,u,goal,dt);
  if(action?.kind==='used'||action?.kind==='wait')return {x:0,y:0};
  if(action?.kind==='walk'){
   const len=distance(u,action.point),scale=Math.min(1,len/Math.max(.001,step));
   if(len>1e-6){
    const angle=Math.atan2(action.point.y-u.y,action.point.x-u.x);
    let best=null;const clearanceAt=clearanceContext(state,u);
    for(const off of [0,.25,-.25,.5,-.5,.9,-.9]){
     const dir={x:Math.cos(angle+off)*scale,y:Math.sin(angle+off)*scale};
     const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
     if(p.x<20+r||p.x>arenaRight(arena)-r||p.y<20+r||p.y>arenaBottom(arena)-r||!physicalLineClear(u,p,arena,r,true))continue;
     const score=(len-distance(p,action.point))/Math.max(.001,step)*3-clearanceAt(p,dt)*.035;
     if(!best||score>best.score)best={...dir,score};
    }
    if(best)return {x:best.x,y:best.y};
   }
  }
 }
 // Recover allied traffic jams only when no useful hold or attack is available.
 if((!unified||objective.kind==='engage')&&!u.attack&&holdingOpportunity(state,u,target,st,enemies)===0){
  const waypoint=u.navigation?.path?.[0]||u.localEscape?.point||target;
  const ally=cooperativeYield(state,u,waypoint,{kind:'combat',enemies});
  if(ally){
   const context=positionScoreContext(state,u,enemies);
   const direction=combatYieldDirection(state,u,ally,st,dt,p=>positionScore(state,u,target,p,st,enemies,getEncirclement(),context)-2*Math.max(0,encirclementRisk(getEncirclement(),p)-getLiveRisk()));
   if(direction){u.localEscape=null;u.navProgress=null;measure(state,u,'navigation','combatYieldFrames');return direction;}
  }
 }else u.combatYield=null;
 const recovering=terrainRecoveryActive(state,u,target);
 const frustration=engagementPenalty(state,u,target,st);
 const exposed=!u.attack&&!engagementAccess(state,u,target,st)&&exposedAt(state,u,u,enemies);
 if(!exposed)u.exposedPosition=null;
 if(exposed&&(exposedIdleUrgent(state,u)||u.exposedPosition?.until>state.time)){
  const dir=resolveExposedPosition(state,u,target,st,enemies,dt,getEncirclement());
  if(dir){u.navigation=null;u.navProgress=null;u.localEscape=null;u.supportNavigation=null;return dir;}
 }
 if(u.localEscape&&u.localEscape.targetId!==undefined&&u.localEscape.targetId!==target.id)u.localEscape=null;
 const terrainBlocked=!attackLine(u,target,arena,st);
 const bodyBlocked=distance(u,target)>st.range&&nearBodyBlocker(state,u,target);
 const terrainCostly=arena.terrain?.length&&distance(u,target)>st.range&&navigationCost(u,[target],arena)>distance(u,target)*1.2;
 const routeBlocked=recovering||terrainBlocked||terrainCostly||(distance(u,target)>st.range&&!movementLine(u,target,arena,r));
 const actorPressure=actorClearance(state,u,u,dt);
 u.navigationBlocked=routeBlocked;u.navigationActorPressure=actorPressure;
 let nav=u.navigation;
 const hasGoal=routeBlocked||distance(u,target)>Math.min(st.range*.85,st.range-5);
 let teamSupport=recovering?null:unified?objective.support||null:cooperativeEngagement(state,u,st,enemies);
 // Only scan for formation when it can own movement.
 const formation=!unified&&!teamSupport&&!nav&&!routeBlocked;
 const leader=formation?state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&coordinationStacks(a)>0).sort((a,b)=>coordinationStacks(b)-coordinationStacks(a)||a.id-b.id)[0]:null;
 const myWeight=coordinationStacks(u);
 // Formation is a fallback, never an override of productive engagement or terrain navigation.
 if(leader&&!enemies.some(e=>distance(u,e)<=st.range&&attackLine(u,e,arena,st))&&(coordinationStacks(leader)>myWeight||(coordinationStacks(leader)===myWeight&&leader.id<u.id))){
  const d=distance(u,leader),radius=radiusOf(u)+radiusOf(leader)+55;
  if(d>radius+45){
   const p={x:leader.x+(u.x-leader.x)*radius/d,y:leader.y+(u.y-leader.y)*radius/d};
   if(distance(p,target)<distance(u,target)-15&&p.x>=20+r&&p.x<=arenaRight(arena)-r&&p.y>=20+r&&p.y<=arenaBottom(arena)-r&&!terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o)))teamSupport={point:p,allyId:leader.id,enemyId:target.id,mode:'formation'};
  }
 }
 // Do not choose a fresh support goal that exposes the fighter more than its current position.
 if(teamSupport&&safety*encirclementRisk(getEncirclement(),teamSupport.point)>safety*getLiveRisk()+.35)teamSupport=null;
 // A direct attack position needs no terrain route. Tactical movement is free to
 // choose a preferred range, provided no terrain detour is being completed.
 if(nav&&!recovering&&!terrainBlocked&&distance(u,target)<=st.range){u.navigation=null;u.navProgress=null;nav=null;u.navNextPlanTime=state.time+.35}
 if(nav&&nav.path.length){
  while(nav.path.length>1&&distance(u,nav.path[0])<(routeAppraisalEnabled(state)?Math.max(1,step):Math.max(7,step*1.5))&&(!routeAppraisalEnabled(state)||physicalLineClear(u,nav.path[1],arena,r,true)))nav.path.shift();
  // Skip only if terrain visibility genuinely makes a later waypoint reachable.
  for(let i=nav.path.length-1;i>0;i--){
   if(routeAppraisalEnabled(state)?physicalLineClear(u,nav.path[i],arena,r,true)&&navigationCost(u,[nav.path[i]],arena)<=navigationCost(u,nav.path.slice(0,i+1),arena)+.1:!arena.terrain?.length&&movementLine(u,nav.path[i],arena,r)){nav.path.splice(0,i);break}
  }
 }
 // Progress is the remaining route length, not net displacement. Reversals,
 // orbiting and repeated corner visits cannot masquerade as forward progress.
 const remaining=route=>route.path.reduce((sum,p,i)=>sum+distance(i?route.path[i-1]:u,p),0);
 if(nav){
  const length=remaining(nav);
  const tracker=u.navProgress||(u.navProgress={time:state.time,best:length,failures:0});
  if(state.time-tracker.time>=.7){
   if(length>tracker.best-Math.max(3,st.speed*.08))tracker.failures++;
   else tracker.failures=0;
   tracker.best=length;tracker.time=state.time;
   if(tracker.failures>=2){
    u.navStuckCount=(u.navStuckCount||0)+1;
    u.navAlternate=(u.navAlternate||0)+1;
    u.navigation=null;nav=null;u.navProgress=null;
   }
  }
 }
 const refresh=nav&&(nav.targetId!==target.id||distance(nav.targetPosition,target)>Math.max(105,st.range*.8));
 if(refresh){nav=null;u.navigation=null;u.navProgress=null}
 // An active detour is sticky: temporary actors and small target motion never
 // change the side of the obstacle being traversed.
 if(!nav&&routeBlocked&&hasGoal&&state.time>=(u.navNextPlanTime||0)){
  u.navNextPlanTime=state.time+.4;
  const points=engagementPoints(u,target,st,{dense:true});
  // Include an approach close to the target for melee against obstacles.
  points.push({x:target.x,y:target.y});
  let chosen=null,best=-Infinity;const context=positionScoreContext(state,u,enemies);
  for(const p of points){
   if(p.x<20+r||p.x>arenaRight(arena)-r||p.y<20+r||p.y>arenaBottom(arena)-r)continue;
   if(terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r+1,o)))continue;
   if(!attackLine(p,target,arena,st,recovering?2:0))continue;
    if(recovering&&distance(p,u.terrainRecovery)<24)continue;
   const route=navigationPath(u,p,arena,r);
   if(!route)continue;
   const length=arena.terrain?.length?navigationCost(u,route,arena):route.reduce((sum,node,i)=>sum+distance(i?route[i-1]:u,node),0);
   // Distance is meaningful to avoid massive detours; a clear firing line
   // and tactical positioning still determine the final destination.
   const score=positionScore(state,u,target,p,st,enemies,getEncirclement(),context)-length*.008;
   if(score>best){best=score;chosen={targetId:target.id,targetPosition:{x:target.x,y:target.y},destination:p,path:route}}
  }
  if(chosen){nav=chosen;u.navigation=nav;u.navProgress={time:state.time,best:remaining(nav),failures:0}}
 }
 // Independent collision-deadlock detector: route progress alone cannot
 // diagnose characters pushed back by teammates or enemies in open sightlines.
 const supportingAtPosition=teamSupport&&distance(u,teamSupport.point)<Math.max(18,st.radius+10);
 const activeApproach=(distance(u,target)>st.range||terrainBlocked||recovering)&&
  !supportingAtPosition&&(bodyBlocked||recovering||holdingOpportunity(state,u,target,st,enemies)===0);
 const motion=u.navMotion||(u.navMotion={x:u.x,y:u.y,time:state.time,stalls:0});
 if(state.time-motion.time>=.65){
  const displaced=distance(u,motion);
  if(activeApproach&&displaced<Math.max(4,st.speed*.07))motion.stalls++;
  else motion.stalls=0;
  motion.x=u.x;motion.y=u.y;motion.time=state.time;
  if(motion.stalls>=2){
   motion.stalls=0;
   const heading=Math.atan2(target.y-u.y,target.x-u.x);
   const sign=(u.id+Math.floor(state.time))%2?1:-1;
   const side=heading+sign*Math.PI/2;
   // Choose an accessible side step rather than following the same blocked
   // forward instruction. Different unit IDs break symmetric traffic jams.
   const options=[side,side+Math.PI,heading+sign*2.2,heading-sign*2.2];
   let bestEscape=null,bestEscapeScore=-Infinity;
   const context=positionScoreContext(state,u,enemies),clearanceAt=clearanceContext(state,u);
   for(const a of options){
    const p={x:clamp(u.x+Math.cos(a)*Math.max(35,st.radius*3),20+r,arenaRight(arena)-r),
             y:clamp(u.y+Math.sin(a)*Math.max(35,st.radius*3),20+r,arenaBottom(arena)-r)};
    if(!terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o))&&navigationPath(u,p,arena,r)?.length===1){
     const score=positionScore(state,u,target,p,st,enemies,getEncirclement(),context)-clearanceAt(p,.25)*.05-distance(p,target)*.012;
     if(score>bestEscapeScore){bestEscapeScore=score;bestEscape=p;}
    }
   }
   if(bestEscape){u.localEscape={point:bestEscape,until:state.time+1.1,targetId:target.id};u.navStuckCount=(u.navStuckCount||0)+1;}
  }
 }
 const valid=(dir)=>{
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  return p.x>=20+r&&p.x<=arenaRight(arena)-r&&p.y>=20+r&&p.y<=arenaBottom(arena)-r
   &&movementLine(u,p,arena,0)&&terrainLayer(arena,'voluntary').every(o=>!rectHit(p.x,p.y,r,o));
 };
 const steer=(goal,committed=false)=>{
  const context=committed?null:positionScoreContext(state,u,enemies),clearanceAt=clearanceContext(state,u);
  const angle=Math.atan2(goal.y-u.y,goal.x-u.x);
  const scale=routeAppraisalEnabled(state)?Math.min(1,distance(u,goal)/Math.max(.001,step)):1;
  const offsets=[0,.22,-.22,.45,-.45,.8,-.8,1.2,-1.2,1.57,-1.57,2.35,-2.35,Math.PI];
  let selected=null,best=-Infinity;
  for(const offset of offsets){
   const dir={x:Math.cos(angle+offset)*scale,y:Math.sin(angle+offset)*scale};
   if(!valid(dir))continue;
   const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
   const forward=(distance(u,goal)-distance(p,goal))/Math.max(step,.001);
   const pressure=clearanceAt(p,dt*.8);
   // Keep forward movement dominant except when immediately colliding.
   const score=forward*3-pressure*.07+(committed?0:positionScore(state,u,target,p,st,enemies,getEncirclement(),context)*.02);
   if(score>best){best=score;selected={...dir,score}}
  }
  return selected;
 };
 // Idle teammates may position around a real ally engagement instead of
 // waiting at an unrelated location. Reuse the same terrain graph and local
 // collision-aware steering; do not teleport or force target selection.
 const support=teamSupport;
 if(support&&!u.localEscape){
  const goal=support.point;
  let route=u.supportNavigation;
  if(!route||route.enemyId!==support.enemyId||route.allyId!==support.allyId||
     state.time>route.until||distance(route.goal,goal)>24){
   const path=navigationPath(u,goal,arena,r);
   route=path?{allyId:support.allyId,enemyId:support.enemyId,goal,
    path,until:state.time+.45}:null;
   u.supportNavigation=route;
  }
  if(route){
   const waypoint=route.path.find(p=>distance(u,p)>Math.max(7,step*1.5));
   u.supportingAlly=support.allyId;u.supportMode=support.mode;
   if(!waypoint||distance(u,goal)<Math.max(18,st.radius+10)){
    if(exposed){const dir=resolveExposedPosition(state,u,target,st,enemies,dt,getEncirclement());if(dir){u.supportingAlly=null;u.supportMode=null;u.supportNavigation=null;return dir;}}
    u.holdingPosition=true;u.navigation=null;u.navProgress=null;
    return {x:0,y:0};
   }
   const direction=steer(waypoint,true);
   if(direction){
    u.navigation=null;u.navProgress=null;
    return {x:direction.x,y:direction.y};
   }
  }
 }else u.supportNavigation=null;
 if(u.localEscape){
  if(state.time>u.localEscape.until||distance(u,u.localEscape.point)<Math.max(7,step*2)){u.localEscape=null}
  else{
   const direction=steer(u.localEscape.point,true);
   if(direction)return direction;
   u.localEscape=null;
  }
 }
 if(nav&&nav.path.length){
  const waypoint=nav.path[0];
  if(distance(u,waypoint)<(routeAppraisalEnabled(state)?Math.max(1,step):Math.max(7,step*1.5))&&nav.path.length===1){
   u.navigation=null;u.navProgress=null;nav=null;
  }else{
   const direction=steer(waypoint,true);
   if(direction)return direction;
   // Terrain graph may be obsolete after forced collision displacement.
   u.navigation=null;u.navProgress=null;nav=null;
  }
 }
 // If pathfinding cannot start, try reachable corners, committing to one.
 if(routeBlocked&&hasGoal&&!nav&&state.time>=(u.navNextPlanTime||0)){
  u.navNextPlanTime=state.time+.4;
  const corners=terrainLayer(arena,'voluntary').flatMap(o=>[
   {x:o.x-r-6,y:o.y-r-6},{x:o.x+o.w+r+6,y:o.y-r-6},
   {x:o.x-r-6,y:o.y+o.h+r+6},{x:o.x+o.w+r+6,y:o.y+o.h+r+6}
  ]).filter(p=>p.x>20+r&&p.x<arenaRight(arena)-r&&p.y>20+r&&p.y<arenaBottom(arena)-r);
  const options=corners.map(p=>({p,route:navigationPath(u,p,arena,r)})).filter(x=>x.route);
  options.sort((a,b)=>distance(a.p,target)+distance(u,a.p)-distance(b.p,target)-distance(u,b.p));
  if(options.length){
   const choice=options[(u.navAlternate||0)%Math.min(2,options.length)];
   u.navigation={targetId:target.id,targetPosition:{x:target.x,y:target.y},destination:choice.p,path:choice.route};
   u.navProgress={time:state.time,best:remaining(u.navigation),failures:0};
   const dir=steer(choice.route[0],true);if(dir)return dir;
  }
 }
 // Drafted tactics: evaluate deliberate local maneuvers after route commitments.
 // A short reevaluation interval reduces cost and twitching on mobile.
 const localProfile=maneuverProfile(state,u);
 if((localProfile?.hold||localProfile?.retreat)&&!recovering&&!u.navigation&&!u.localEscape){
  const phase=u.attack?.phase||'free';
  const tempo=localProfile.tempo;
  if(u.attack&&!(tempo&&phase==='recovery')||u.tauntedUntil>state.time||u.disengageUntil>state.time||exposedIdleUrgent(state,u))u.tacticalManeuver=null;
  else if(!u.tacticalManeuver||state.time>=u.tacticalManeuver.until||u.tacticalManeuver.targetId!==target.id||tempo&&u.tacticalManeuver.phase!==phase){
   const result=deliberateManeuver(state,u,target,st,enemies,experimental?getEncirclement:getEncirclement());
   u.tacticalManeuver={result,targetId:target.id,phase,until:state.time+(result?.mode==='retreat'?.20:.12)};
  }
  const maneuver=u.tacticalManeuver?.result;
  if(maneuver&&!(maneuver.mode==='hold'&&exposed)&&
   (maneuver.mode==='hold'||valid(maneuver.direction))){
   if(maneuver.mode==='hold')u.holdingPosition=true;
   u.tacticsFrames||={hold:0,retreat:0};
   u.tacticsFrames[maneuver.mode]++;
   return maneuver.direction;
  }
 }
 const policy=workloadPolicy(state,u);
 const field=experimental&&policy&&!exposed&&!recovering&&!terrainBlocked&&frustration<.65&&u.revisedMobilityAt!==state.time&&!state.decisionAudit?movementFieldSampler(state,u,st,enemies,target):null;
 const currentRisk=field?.(u,true)?.risk??getLiveRisk();
 const args={state,u,target,st,enemies,dt,arena,r,step,valid,encirclement:field?null:getEncirclement(),getEncirclement,getLiveRisk,field,currentRisk,safety,frustration,recovering,terrainBlocked,hasGoal,exposed};
 if(policy)return chooseWorkloadMovement(args);
 return chooseLocalMovement(args);
}
