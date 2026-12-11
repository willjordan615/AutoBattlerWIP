// Engine subsystem: movement. See AGENTS.md for ownership and test routes.
import {routeAppraisalEnabled,engagementPoints} from './engagement-route.js?v=engine-360-r16';
import {radiusOf,ATTACK_TIMING,attackTimeScale} from './config.js?v=engine-360-r16';
import {movementLine,clearLine,distance,rectHit,clamp,attackLine,nearBodyBlocker,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {actorClearance,navigationPath,navigationCost,physicalLineClear ,recoverClearance} from './navigation.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {cooperativeEngagement,positionWeight,positionScore,holdingOpportunity,encirclementContext,encirclementRisk} from './positioning.js?v=engine-360-r16';
import {coordinationStacks,stats as statsForExposure} from './stats.js?v=engine-360-r16';
import {engagementPenalty,engagementAccess,exposedAt,exposedIdleUrgent} from './targeting.js?v=engine-360-r16';
import {routeAction} from './terrain-route.js?v=engine-360-r16';
import {terrainGoalDirection} from './terrain-tactics.js?v=engine-360-r16';
import {cooperativeYield,combatYieldDirection} from './cooperative-traffic.js?v=engine-360-r16';
import {unifiedObjectives,selectObjective,adoptTerrainObjective} from './objectives.js?v=engine-360-r16';
import {goalDirection} from './goal-navigation.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';

// Only used after actual exposed inactivity (or a would-be exposed idle).
// Commit to a local reachable destination, then reassess. Do not add a
// permanent aggression bias or bypass collision/terrain.
function resolveExposedPosition(state,u,target,st,enemies,dt,encirclement){
 const arena=state.arena,r=radiusOf(u),step=st.speed*dt;
 const legal=p=>p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&
  movementLine(u,p,arena,0)&&terrainLayer(arena,'voluntary').every(o=>!rectHit(p.x,p.y,r,o));
 const pressureAt=p=>enemies.reduce((sum,e)=>{
  const es=statsForExposure(e),d=distance(e,p);
  return sum+(attackLine(e,p,arena,es)?Math.max(0,1-d/(es.range+30)):0);
 },0);
 const exposure=pressureAt(u);
 let route=u.exposedPosition;
 if(route&&(route.until<=state.time||distance(u,route.point)<7||
   state.time-route.time>.22&&distance(u,route.origin)<3))route=null;
 if(!route&&state.time>=(u.exposedPlanAt||0)){
  u.exposedPlanAt=state.time+.12;
  let best=null,score=-Infinity;
  const base=Math.atan2(target.y-u.y,target.x-u.x);
  for(let i=0;i<16;i++){
   const angle=base+i*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
   for(const length of [Math.max(22,st.speed*.4),Math.max(42,st.speed*.72)]){
    const p={x:clamp(u.x+dx*length,20+r,700-r),y:clamp(u.y+dy*length,20+r,500-r)};
    if(distance(u,p)<10||!legal(p)||!physicalLineClear(u,p,arena,r,true))continue;
    const clearance=actorClearance(state,u,p,.3);
    const access=enemies.some(e=>distance(p,e)<=st.range&&attackLine(p,e,arena,st));
    const v=positionScore(state,u,target,p,st,enemies,encirclement)+
     1.3*(exposure-pressureAt(p))+(access?.85:0)-clearance*.065;
    if(v>score){score=v;best=p;}
   }
  }
  if(best){route={point:best,origin:{x:u.x,y:u.y},time:state.time,until:state.time+.55};u.exposedRepositions=(u.exposedRepositions||0)+1;}
  u.exposedPosition=route;
 }
 // If every longer destination is obstructed, use legal local movement
 // rather than pretending a move command has solved the physical stall.
 const goal=route?.point||target,heading=Math.atan2(goal.y-u.y,goal.x-u.x);
 let best=null,score=-Infinity;
 for(let i=0;i<16;i++){
  const a=heading+i*Math.PI/8,dir={x:Math.cos(a),y:Math.sin(a)};
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  if(!legal(p))continue;
  const gain=(distance(u,goal)-distance(p,goal))/Math.max(step,.001);
  const traffic=actorClearance(state,u,p,.2);
  const v=(route?gain*2:positionScore(state,u,target,p,st,enemies,encirclement))-
   traffic*.11+1.2*(exposure-pressureAt(p));
  if(v>score){score=v;best=dir;}
 }
 return best;
}
// Baseline fighters may wait for a demonstrably approaching opponent. Drafted
// tactics additionally express their own hold, regroup and withdrawal priorities.
const BASELINE_MANEUVER=Object.freeze({hold:true,approachOnly:true});
const maneuverProfile=(state,u)=>u.chassis.tacticsProfile||(state.baselineTactics===false?null:BASELINE_MANEUVER);
// Local decision layer; no movement or attack capability is granted.
// It never grants movement, damage, invulnerability or cooldown bonuses.
export function deliberateManeuver(state,u,target,st,enemies,encirclement=encirclementContext(state,u,enemies)){
 const profile=maneuverProfile(state,u);
 if(!profile||(u.attack&&!(profile.tempo&&u.attack.phase==='recovery'))||u.disengageUntil>state.time||u.followthroughCommit?.until>state.time||
  u.tauntedUntil>state.time||u.ricochetStunUntil>state.time||terrainRecoveryActive(state,u,target))return null;
 const arena=state.arena,r=st.radius+3,d=distance(u,target);
 const ready=u.cd<=.10,access=engagementAccess(state,u,target,st);
 const otherAccess=enemies.some(e=>e!==target&&engagementAccess(state,u,e,st));
 const es=statsForExposure(target);
 if(profile.approachOnly&&(access||d>st.range+Math.max(25,es.speed*.55)||otherAccess))return null;
 const finishing=access&&target.hp<=Math.max(1,st.damage-es.defense);
 const horizon=.55;
 const foes=enemies.filter(e=>e.hp>0).map(e=>{
  const enemyStats=statsForExposure(e),intent=e.intent||{x:0,y:0};
  const p={x:clamp(e.x+intent.x*enemyStats.speed*horizon,20+enemyStats.radius,700-enemyStats.radius),
   y:clamp(e.y+intent.y*enemyStats.speed*horizon,20+enemyStats.radius,500-enemyStats.radius)};
  return {e,st:enemyStats,p:movementLine(e,p,arena,enemyStats.radius)?p:e};
 });
 const pressureAt=p=>foes.reduce((sum,f)=>{
  const gap=distance(p,f.e),future=distance(p,f.p);
  const exposure=(q,d)=>attackLine(q,p,arena,f.st)?clamp((f.st.range+24-d)/45,0,1):0;
  const readiness=f.e.attack?.phase==='windup'?1:clamp(1-Math.max(0,f.e.cd||0)/Math.max(.2,f.st.rate),.2,1);
  return sum+Math.max(exposure(f.e,gap),exposure(f.p,future)*.8)*readiness*
   clamp(Math.max(1,f.st.damage-st.defense)/Math.max(1,u.hp)*4,.15,2);
 },0);
 const pressure=pressureAt(u),risk=encirclementRisk(encirclement,u);
 const targetForecast=foes.find(f=>f.e===target);
 const forecastGap=targetForecast?distance(u,targetForecast.p):d;
 const approaching=!access&&d<=st.range+Math.max(25,es.speed*horizon)&&
  forecastGap<=st.range&&d-forecastGap>=5&&targetForecast&&attackLine(u,targetForecast.p,arena,st);
 // Wait only for a real approaching target, not a hypothetical future fight.
 // If an enemy can already be attacked or exposes us, do not wait for another.
 if(profile.hold&&approaching&&!otherAccess&&!exposedAt(state,u,u,enemies)&&risk<.20&&pressure<.35)
  return {mode:'hold',direction:{x:0,y:0}};
 if(profile.approachOnly)return null;
 if(profile.hold&&access&&d>=st.range*(profile.sentinel?.40:.66)&&pressure<(profile.sentinel?.45:.30)&&risk<.12&&
  (!ready||finishing)&&distance(u,targetForecast?.p||target)<=st.range+8)
  return {mode:'hold',direction:{x:0,y:0}};
 // Short withdrawals are an option only during a cooldown window, unless
 // there is substantial danger. A readily available finishing attack wins.
 if(!profile.retreat||finishing||ready&&otherAccess||u.cd<.32&&pressure<1.5)return null;
 if(pressure<.55&&risk<.32)return null;
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 const allyGap=p=>allies.length?Math.min(...allies.map(a=>clearLine(a,p,arena)?distance(a,p):300)):0;
 const currentAlly=allyGap(u),base=Math.atan2(target.y-u.y,target.x-u.x);
 let best=null;
 // Use a fixed small set of endpoints and actual terrain clearance; never
 // consume RNG, walk through walls or create a new utility movement.
 const window=Math.min(.55,Math.max(.32,u.cd||0));
 const recovery=u.attack?.phase==='recovery'?Math.min(window,Math.max(0,ATTACK_TIMING[u.type].recovery*attackTimeScale(u)-u.attack.elapsed)):0;
 const length=st.speed*(window-recovery*(1-ATTACK_TIMING[u.type].recoveryMove));
 for(let i=0;i<12;i++){
  const a=base+i*Math.PI/6,dir={x:Math.cos(a),y:Math.sin(a)};
  const p={x:u.x+dir.x*length,y:u.y+dir.y*length};
  if(p.x<20+r||p.x>700-r||p.y<20+r||p.y>500-r||!physicalLineClear(u,p,arena,r,true))continue;
  const threat=pressureAt(p),nextRisk=encirclementRisk(encirclement,p);
  const relief=pressure-threat+1.2*(risk-nextRisk);
  if(relief<(profile.tempo?.38:.25)||nextRisk>risk+.08)continue;
  const gap=distance(p,targetForecast?.p||target);
  const reentry=Math.max(0,gap-st.range)/Math.max(1,st.speed);
  // A temporary loss of attack access is acceptable; abandoning the fight
  // indefinitely is not. Regrouping cannot justify arbitrary flight.
  if(reentry>Math.max(.75,Math.max(0,u.cd)+.25)&&gap>d+12)continue;
  // Tempo variant: do not give up a usable position merely to make a
  // tiny change in exposure. Account for return time and opponent motion.
  if(profile.tempo){
   if(!attackLine(p,targetForecast?.p||target,arena,st))continue;
   const returning=Math.max(0,Math.max(distance(p,target),gap)-st.range)/Math.max(1,st.speed);
   if(window+returning>Math.max(.30,u.cd)+.08&&risk-nextRisk<.30)continue;
   if(access&&u.cd<.25&&gap>st.range)continue;
  }
  const regroup=profile.regroup?clamp((currentAlly-allyGap(p))/70,-.5,.5):0;
  const value=relief+regroup-.45*reentry-.035*actorClearance(state,u,p,.3);
  if(value>.18&&(!best||value>best.value))best={mode:'retreat',direction:dir,value};
 }
 return best;
}

export function chooseMovement(state,u,target,st,enemies,dt){
 u.previouslyHolding=!!u.holdingPosition;u.holdingPosition=false;
 u.supportingAlly=null;u.supportMode=null;
 const arena=state.arena,step=st.speed*dt,r=radiusOf(u)+3;
 const clearance=recoverClearance(state,u,step);
 if(clearance&&!u.attack){u.navigation=null;u.assistedRoute=null;return clearance;}
 const encirclement=encirclementContext(state,u,enemies),currentRisk=encirclementRisk(encirclement,u),safety=positionWeight(state,u,'safety');
 // Recovery and environmental goals use the same movement tick as combat.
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
 if((!unified||objective.kind==='engage')&&!u.attack&&distance(u,target)>st.range+8&&!(u.tauntedUntil>state.time)&&((state.aiExperiment??'production')==='production')){
  const d=distance(u,target),gap=Math.max(st.range*.75,r+radiusOf(target)+3);
  const goal={x:target.x+(u.x-target.x)/d*gap,y:target.y+(u.y-target.y)/d*gap};
  const action=routeAction(state,u,goal,dt);
  if(action?.kind==='used'||action?.kind==='wait')return {x:0,y:0};
  if(action?.kind==='walk'){
   const len=distance(u,action.point),scale=Math.min(1,len/Math.max(.001,step));
   if(len>1e-6){
    const angle=Math.atan2(action.point.y-u.y,action.point.x-u.x);
    let best=null;
    for(const off of [0,.25,-.25,.5,-.5,.9,-.9]){
     const dir={x:Math.cos(angle+off)*scale,y:Math.sin(angle+off)*scale};
     const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
     if(p.x<20+r||p.x>700-r||p.y<20+r||p.y>500-r||!physicalLineClear(u,p,arena,r,true))continue;
     const score=(len-distance(p,action.point))/Math.max(.001,step)*3-actorClearance(state,u,p,dt)*.035;
     if(!best||score>best.score)best={...dir,score};
    }
    if(best)return {x:best.x,y:best.y};
   }
  }
 }
 // Recover allied traffic jams only when no useful hold or attack is available.
 // Preserve existing module/recovery decisions and tactical safety weights.
 if((!unified||objective.kind==='engage')&&!u.attack&&holdingOpportunity(state,u,target,st,enemies)===0){
  const waypoint=u.navigation?.path?.[0]||u.localEscape?.point||target;
  const ally=cooperativeYield(state,u,waypoint,{kind:'combat',enemies});
  if(ally){
   const direction=combatYieldDirection(state,u,ally,st,dt,p=>positionScore(state,u,target,p,st,enemies,encirclement)-2*Math.max(0,encirclementRisk(encirclement,p)-currentRisk));
   if(direction){u.localEscape=null;u.navProgress=null;measure(state,u,'navigation','combatYieldFrames');return direction;}
  }
 }else u.combatYield=null;
 const recovering=terrainRecoveryActive(state,u,target);
 const frustration=engagementPenalty(state,u,target,st);
 const exposed=!u.attack&&!engagementAccess(state,u,target,st)&&exposedAt(state,u,u,enemies);
 if(!exposed)u.exposedPosition=null;
 if(exposed&&(exposedIdleUrgent(state,u)||u.exposedPosition?.until>state.time)){
  const dir=resolveExposedPosition(state,u,target,st,enemies,dt,encirclement);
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
 const coordinators=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&coordinationStacks(a)>0).sort((a,b)=>coordinationStacks(b)-coordinationStacks(a)||a.id-b.id);
 const leader=coordinators[0],myWeight=coordinationStacks(u);
 const hasAttackAccess=enemies.some(e=>distance(u,e)<=st.range&&attackLine(u,e,arena,st));
 // Formation is a fallback, never an override of productive engagement or terrain navigation.
 if(!unified&&leader&&!teamSupport&&!nav&&!routeBlocked&&!hasAttackAccess&&(coordinationStacks(leader)>myWeight||(coordinationStacks(leader)===myWeight&&leader.id<u.id))){
  const d=distance(u,leader),radius=radiusOf(u)+radiusOf(leader)+55;
  if(d>radius+45){
   const p={x:leader.x+(u.x-leader.x)*radius/d,y:leader.y+(u.y-leader.y)*radius/d};
   if(distance(p,target)<distance(u,target)-15&&p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&!terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o)))teamSupport={point:p,allyId:leader.id,enemyId:target.id,mode:'formation'};
  }
 }
 // Do not choose a fresh support goal that exposes the fighter more than its current position.
 if(teamSupport&&safety*encirclementRisk(encirclement,teamSupport.point)>safety*currentRisk+.35)teamSupport=null;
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
  let chosen=null,best=-Infinity;
  for(const p of points){
   if(p.x<20+r||p.x>700-r||p.y<20+r||p.y>500-r)continue;
   if(terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r+1,o)))continue;
   if(!attackLine(p,target,arena,st,recovering?2:0))continue;
    if(recovering&&distance(p,u.terrainRecovery)<24)continue;
   const route=navigationPath(u,p,arena,r);
   if(!route)continue;
   const length=arena.terrain?.length?navigationCost(u,route,arena):route.reduce((sum,node,i)=>sum+distance(i?route[i-1]:u,node),0);
   // Distance is meaningful to avoid massive detours; a clear firing line
   // and tactical positioning still determine the final destination.
   const score=positionScore(state,u,target,p,st,enemies,encirclement)-length*.008;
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
   for(const a of options){
    const p={x:clamp(u.x+Math.cos(a)*Math.max(35,st.radius*3),20+r,700-r),
             y:clamp(u.y+Math.sin(a)*Math.max(35,st.radius*3),20+r,500-r)};
    if(!terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o))&&navigationPath(u,p,arena,r)?.length===1){
     const score=positionScore(state,u,target,p,st,enemies,encirclement)-actorClearance(state,u,p,.25)*.05-distance(p,target)*.012;
     if(score>bestEscapeScore){bestEscapeScore=score;bestEscape=p;}
    }
   }
   if(bestEscape){u.localEscape={point:bestEscape,until:state.time+1.1,targetId:target.id};u.navStuckCount=(u.navStuckCount||0)+1;}
  }
 }
 const valid=(dir)=>{
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  return p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r
   &&movementLine(u,p,arena,0)&&terrainLayer(arena,'voluntary').every(o=>!rectHit(p.x,p.y,r,o));
 };
 const steer=(goal,committed=false)=>{
  const angle=Math.atan2(goal.y-u.y,goal.x-u.x);
  const scale=routeAppraisalEnabled(state)?Math.min(1,distance(u,goal)/Math.max(.001,step)):1;
  const offsets=[0,.22,-.22,.45,-.45,.8,-.8,1.2,-1.2,1.57,-1.57,2.35,-2.35,Math.PI];
  let selected=null,best=-Infinity;
  for(const offset of offsets){
   const dir={x:Math.cos(angle+offset)*scale,y:Math.sin(angle+offset)*scale};
   if(!valid(dir))continue;
   const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
   const forward=(distance(u,goal)-distance(p,goal))/Math.max(step,.001);
   const pressure=actorClearance(state,u,p,dt*.8);
   // Keep forward movement dominant except when immediately colliding.
   const score=forward*3-pressure*.07+(committed?0:positionScore(state,u,target,p,st,enemies,encirclement)*.02);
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
    if(exposed){const dir=resolveExposedPosition(state,u,target,st,enemies,dt,encirclement);if(dir){u.supportingAlly=null;u.supportMode=null;u.supportNavigation=null;return dir;}}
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
  ]).filter(p=>p.x>20+r&&p.x<700-r&&p.y>20+r&&p.y<500-r);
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
   const result=deliberateManeuver(state,u,target,st,enemies,encirclement);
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
 // Free movement: tactical scores choose positions; local actors only penalize
 // immediate overlaps and do not trigger expensive global replanning.
 const angle=Math.atan2(target.y-u.y,target.x-u.x);
 const candidates=[{x:0,y:0}];
 for(let i=0;i<16;i++){const a=angle+i*Math.PI/8;candidates.push({x:Math.cos(a),y:Math.sin(a)})}
 const riskSensitivity=clamp(safety,0,1)*currentRisk;
 const holdValue=(recovering?0:holdingOpportunity(state,u,target,st,enemies))*(1-.9*riskSensitivity);
 const audit=state.decisionAudit;
 const trace=audit&&state.tick%(audit.interval||15)===0?[]:null;
 // When progress has failed, compare a short legal destination rather than
 // rewarding only a one-tick movement. Safety remains in the tactical score.
 const viabilityLookahead=(dir,p,localScore)=>{
  if(frustration<.65||holdValue>0||u.attack||(!dir.x&&!dir.y))return 0;
  const look={x:clamp(u.x+dir.x*st.speed*.45,20+r,700-r),y:clamp(u.y+dir.y*st.speed*.45,20+r,500-r)};
  const q=movementLine(u,look,arena,r)||physicalLineClear(u,look,arena,r,true)?look:p;
  const gain=(distance(u,target)-distance(q,target))/Math.max(1,st.speed*.45);
  const sight=attackLine(q,target,arena,st)&&terrainBlocked?.6:0;
  const safetyCost=Math.max(0,encirclementRisk(encirclement,q)-currentRisk)*Math.min(2,safety);
  const tacticalDelta=positionScore(state,u,target,q,st,enemies,encirclement)-localScore;
  const traffic=actorClearance(state,u,q,.35)*.008;
  return Math.min(1.1,frustration*.35)*(gain+sight-safetyCost-traffic+Math.min(.6,Math.max(-1.5,tacticalDelta*.4)));
 };
 let best={x:0,y:0,score:-Infinity};
 for(const dir of candidates){
  if((dir.x||dir.y)&&!valid(dir))continue;
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  const pressure=actorClearance(state,u,p,dt*.8);
  const progress=distance(u,target)-distance(p,target);
  // Local steps are only a few pixels. Compare a short legal lookahead as
  // well so a meaningful safety improvement is not drowned out by progress.
  let projectedRisk=currentRisk;
  if(encirclement&&(dir.x||dir.y)){
   const look={x:clamp(u.x+dir.x*st.speed*.85,20+r,700-r),y:clamp(u.y+dir.y*st.speed*.85,20+r,500-r)};
   projectedRisk=encirclementRisk(encirclement,movementLine(u,look,arena,r)?look:p);
  }
  const localScore=positionScore(state,u,target,p,st,enemies,encirclement);
  const score=localScore-pressure*.09
   +(hasGoal?progress*.09*(1-.8*riskSensitivity):0)+(!(dir.x||dir.y)?holdValue:0)
   +3.5*safety*(currentRisk-projectedRisk)
    +(recovering?.6*(distance(p,u.terrainRecovery)-distance(u,u.terrainRecovery)):0)
    +viabilityLookahead(dir,p,localScore);
  if(trace)trace.push({...dir,score,pressure,progress,encirclementRisk:currentRisk,projectedRisk,holdBonus:!(dir.x||dir.y)?holdValue:0});
  if(score>best.score+1e-8)best={...dir,score};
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
  if(dir)return dir;
 }
 u.holdingPosition=!(best.x||best.y)&&holdValue>0;
 if(state.moduleTelemetry&&u.chassis.mods.patience&&u.holdingPosition)measure(state,u,'patience',distance(u,target)<=st.range&&attackLine(u,target,state.arena,st)?'holdWithAttackAccessSeconds':'holdAwaitingApproachSeconds',dt);
 if(u.holdingPosition){
  u.navProgress=null;u.navMotion={x:u.x,y:u.y,time:state.time,stalls:0};
 }
 return {x:best.x,y:best.y};
}
