import {activeTickProfile} from './phase-profiler.js?v=engine-360-r16';
import {createActionMovementIndex} from './action-movement-index.js?v=engine-360-r16';
// Fixed-step simulation orchestration; impact resolution and diagnostics remain ordered phases.
import {recordTickDiagnostics} from './tick-diagnostics.js?v=engine-360-r16';
import {perceivedOpponents,exploreWithoutTarget,createPerceptionIndex,createActionPerceptionIndex} from './exploration.js?v=engine-360-r16';
import {recordMotion} from './motion-history.js?v=engine-360-r16';
import {prepareTerrainStep,checkLethalTerrain,applyTerrainEffects} from './terrain-effects.js?v=engine-360-r16';
import {STEP,CHASSIS,DURATION} from './config.js?v=engine-360-r16';
import {isShambler,shamblerTarget,stepShambler} from './shambler-ai.js?v=engine-360-r16';
import {advanceCastEffects,advanceCast,considerCast,releaseOrphanedWithered,castAftermath,resolveHookContact} from './cast-utilities.js?v=engine-360-r16';
import {inStasis,castSuppressed} from './cast-definitions.js?v=engine-360-r16';
import {chooseTarget} from './targeting.js?v=engine-360-r16';
import {createTargetGeometry} from './target-geometry.js?v=engine-360-r16';
import {createLiveTargetGeometry} from './live-target-geometry.js?v=engine-360-r16';
import {createIntentIntel,workloadPolicy} from './workload-policy.js?v=engine-360-r16';
import {updateLocalWorkload} from './local-workload-density.js?v=engine-360-r16';
import {distance,bound,attackLine,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {recordCombatEvent,collectCombatCues} from './combat-log.js?v=combat-log-1';
import {stats,resolveResistance,syncLivingAllies,coordinationStacks,beginActionStats} from './stats.js?v=engine-360-r16';
import {actionTacticalAssessment,reactToThreat,utilityMove,disengageDirection} from './utilities.js?v=engine-360-r16';
import {startGroundAttack,startAttack,attackMovementMultiplier,advanceAttack,attackWindup,releaseFlankBonus} from './combat.js?v=engine-360-r16';
import {terrainTeamworkEnabled} from './terrain-decisions.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {opportunitiesEnabled,refinedOpportunities,settleOpportunityObservation} from './opportunity-recognition.js?v=engine-360-r16';
import {selectObjective} from './objectives.js?v=engine-360-r16';
import {tacticalProfilesEnabled,profileCopies} from './tactical-profiles.js?v=engine-360-r16';
import {chooseMovement} from './movement.js?v=engine-360-r16';
import {advanceFollowthrough,finishFollowthrough} from './followthrough.js?v=engine-360-r16';
import {resolveCollision} from './collision.js?v=engine-360-r16';
import {flankAccess} from './utility-revisions.js?v=engine-360-r16';
import {advanceProjectiles} from './projectiles.js?v=engine-360-r16';
import {resolveTickImpacts} from './tick-impacts.js?v=engine-360-r16';
export {emitAttackOutcomes} from './attack-outcomes.js?v=engine-360-r16';

// Default deliberation is independent of rendering and device speed. Explicit
// per-state cadence controls remain available for matched research and replay.
// Explicit historical cadence controls opt out of the workload policy unless
// a workload is supplied. Null is the explicit previous 10/10 control.
export function tick(state,dt=STEP){return tickWithActions(state,dt);}
export function tickWithActions(state,dt,regionalActions){if(state.phase!=='fight')return null;if(state.workloadPolicy===undefined)state.workloadPolicy=state.decisionCadence?null:{mode:'balanced'};state.decisionCadence??={targetTicks:3,movementTicks:3};state.time+=dt;state.tick++;state.visualEvents=[];advanceCastEffects(state);for(const u of state.units)if(u.baitObservation)settleOpportunityObservation(state,u);syncLivingAllies(state);const terrainOrigins=prepareTerrainStep(state);
 // Snapshot intentions for all units before sequential movement begins.
 // Arena fighters publish focus and movement intent together before actions.
 // Dense fights share live nearest-team rows across both deliberation stages.
 // Full target selections refresh coordinates and membership before using them.
 updateLocalWorkload(state);
 activeTickProfile?.mark('setup');
 const wasAlive=new Set(state.units.filter(u=>u.hp>0&&state.players[u.owner]).map(u=>u.owner));
 const attacks=regionalActions?.(state,dt)??runActions(state,dt);
 activeTickProfile?.mark('actions');
 resolveCollision(state);
 checkLethalTerrain(state,terrainOrigins);
 for(const u of state.units){
  if(u.followthroughStepStart){
   const commit=u.followthroughCommit;
   const before=u.followthroughStepStart;
   const progress=(u.x-before.x)*commit.x+(u.y-before.y)*commit.y;
   if(u.combatStats)u.combatStats.followthroughDistance=(u.combatStats.followthroughDistance||0)+Math.max(0,progress);
   delete u.followthroughStepStart;
  }
  finishFollowthrough(state,u,attacks);
  if(u.flankBonusPending){
   const pending=u.flankBonusPending;delete u.flankBonusPending;
   const st=stats(u),eligible=state.units.filter(e=>flankAccess(state,u,pending.origin,u,e,st,pending.mode));
   const t=eligible.length?chooseTarget(state,u,eligible,'flankBonus'):null;
   if(t&&u.hp>0&&releaseFlankBonus(state,u,t,attacks,pending.mode))measure(state,u,'flank','bonusAttacks');
  }

  recordMotion(state,u);
 }
 recordTickDiagnostics(state,attacks);
 activeTickProfile?.mark('collision');
 castAftermath(state,dt,attacks);
 const projectilesBefore=state.projectiles||[];
 advanceProjectiles(state,dt,attacks,resolveHookContact);
 resolveTickImpacts(state,dt,attacks,projectilesBefore);
 applyTerrainEffects(state,dt,terrainOrigins);
 releaseOrphanedWithered(state);
 activeTickProfile?.mark('impacts');
 if(terrainOrigins)syncLivingAllies(state);
 for(const u of state.units)if(u.hp===0&&!u.reported){u.reported=true;if(u.combatStats)u.combatStats.deathAt=state.time;if(state.combatLog)recordCombatEvent(state,'death',null,u.id);state.events.push((state.players[u.owner]?.name||'Neutral Withered')+' '+CHASSIS[u.type].name+' defeated');}
 const nowAlive=new Set(state.units.filter(u=>u.hp>0&&state.players[u.owner]).map(u=>u.owner));for(const owner of wasAlive)if(!nowAlive.has(owner)){state.eliminations.push({owner,tick:state.tick});state.events.push(state.players[owner].name+' team eliminated');if(state.combatLog)recordCombatEvent(state,'teamOut',null,null,null,null,{seat:owner})}
 if(state.combatLog)collectCombatCues(state);
 if(state.exploration){if(!state.units.some(u=>u.owner===state.exploration.partyOwner&&u.hp>0))return [...nowAlive];return null;}
 if(nowAlive.size<=1||state.time>=DURATION)return [...nowAlive];return null}

function publishIntent(state,unit,target){
  unit.focus=target?.id??null;
  if(inStasis(state,unit)||unit.cast||unit.ricochetStunUntil>state.time){unit.intent={x:0,y:0};return;}
  const prior=unit.moveDecision||{x:0,y:0};
  const norm=Math.hypot(prior.x,prior.y);
  unit.intent=norm>1e-8?{x:prior.x/norm,y:prior.y/norm}:unit.holdingPosition?{x:0,y:0}:target?{x:(target.x-unit.x)/Math.max(1,distance(unit,target)),y:(target.y-unit.y)/Math.max(1,distance(unit,target))}:{x:0,y:0};
}

export function runActions(state,dt,beforeActor){
 const liveGeometry=state.units.length>=24?createLiveTargetGeometry(state):null;
 const intentGeometry=liveGeometry||createTargetGeometry(state,true);
 const intentIntel=state.workloadPolicy?createIntentIntel(state):null;
 const intentPerception=createPerceptionIndex(state,{phaseLocal:state.actionPerceptionMode!=='exhaustive'});
 const intentTargets=state.targetNeighborhood!==false?createActionMovementIndex(state):null;
 // Keep the previous tick's focus and direction visible to every planner.
 // Leave exploration and custom simulations on their original streaming path.
 const pending=state.targetTieSeed!=null&&!state.exploration?[]:null;
 liveGeometry?.beginIntent();
 try{for(const unit of state.units){
  if(unit.hp<=0)continue;
  const intel=workloadPolicy(state,unit)?intentIntel:null;
  const opponents=intel&&!state.exploration?intel.opponents(unit):perceivedOpponents(state,unit,intentPerception);
  intentTargets?.actor(unit);intentTargets?.opponents(unit,opponents,!state.exploration);
  const target=opponents.length?(isShambler(unit)?shamblerTarget(state,unit,opponents):chooseTarget(state,unit,opponents,'intent',intentGeometry,intel)):null;
  if(pending)pending.push(unit,target);
  else publishIntent(state,unit,target);
 }}finally{intentTargets?.close();liveGeometry?.endIntent();}
 if(pending)for(let i=0;i<pending.length;i+=2)publishIntent(state,pending[i],pending[i+1]);
 activeTickProfile?.mark('intent');
for(const u of state.units){if(u.hp<=0)continue;if(u.chassis.passives.includes('inspiration'))for(const ally of state.units){if(ally===u||ally.hp<=0||ally.owner!==u.owner||castSuppressed(state,ally)||distance(u,ally)>220)continue;for(const cds of [ally.mobilityCd,ally.reactionCd])for(const key of Object.keys(cds||{}))if(cds[key]>state.time){const before=cds[key];cds[key]=Math.max(state.time,cds[key]-dt*.35);measure(state,u,'inspiration','cooldownSecondsSaved',before-cds[key]);if(refinedOpportunities(state)&&ally.objectivePlan?.kind==='benefit-position'&&ally.objectivePlan.allyId===u.id&&ally.objectivePlan.benefit==='inspiration')measure(state,ally,'opportunity','benefitCooldownSecondsSaved',before-cds[key]);}}}
const actionPerception=createActionPerceptionIndex(state,intentPerception);
const actionMovement=createActionMovementIndex(state);
const actionStats=state.units.length>=100&&state.actionStatCache!==false?beginActionStats():null;
const attacks=[];try{for(const u of state.units){beforeActor?.(u);if(u.hp<=0)continue;actionMovement?.actor(u);actionStats?.actor(u);u.stateTime=state.time;if(inStasis(state,u)){u.move=u.intent=u.moveDecision={x:0,y:0};continue;}const st=stats(u);if(coordinationStacks(u))measure(state,u,'coordinated','activeSeconds',dt);if(u.chassis.passives.includes('regen')){const before=u.hp;u.hp=Math.min(u.maxHp,u.hp+2*dt);if(u.hp>before){const healed=u.hp-before;if(u.combatStats)u.combatStats.healing=(u.combatStats.healing||0)+healed;measure(state,u,'regen','actualHealing',healed);state.visualEvents.push({kind:'heal',ability:'regen',targetId:u.id,owner:u.owner,x:u.x,y:u.y,value:healed});}}u.cd-=dt;if(u.interceptHold){const source=state.units.find(e=>e.id===u.interceptHold.sourceId);if(source?.hp>0&&source.attack?.phase==='windup'&&source.attack.interceptorId===u.id){u.moveDecision={x:0,y:0};u.intent={x:0,y:0};u.move={x:0,y:0};u.holdingPosition=true;continue;}delete u.interceptHold;u.holdingPosition=false;}if(u.ricochetStunUntil>state.time){u.cast=null;u.moveDecision={x:0,y:0};u.intent={x:0,y:0};continue;}const enemies=perceivedOpponents(state,u,actionPerception?.refresh(u)??null);actionMovement?.opponents(u,enemies,!state.exploration);if(u.cast&&advanceCast(state,u,attacks)){continue;}if(isShambler(u)){stepShambler(state,u,st,enemies,dt,attacks);continue;}if(!enemies.length){if(!state.exploration&&u.attack&&state.units.some(v=>v.owner!==u.owner&&v.hp>0&&inStasis(state,v)))advanceAttack(state,u,null,st,dt,attacks);if(state.exploration){if(u.attack)advanceAttack(state,u,null,st,dt,attacks);exploreWithoutTarget(state,u,st,dt);}continue;}let t=chooseTarget(state,u,enemies,'action',liveGeometry||undefined);if(!t)continue;u.focus=t.id;const awareness=actionTacticalAssessment(state,u,t,st,enemies);
 reactToThreat(state,u,t,st,awareness);
 if(u.revisedMobilityAt===state.time){t=chooseTarget(state,u,enemies,'utility',liveGeometry||undefined)||t;u.focus=t.id;}
 const activeStats=stats(u);
 if(considerCast(state,u,t,activeStats,enemies,awareness))continue;
 if(state.moduleTelemetry){if(u.rallyUntil>state.time){const source=state.units.find(a=>a.id===u.rallySource);if(source)measure(state,source,'rally','allyBuffSeconds',dt);}if(u.chassis.mods.resolve&&u.effects?.slowUntil>state.time){measure(state,u,'resolve','slowActiveSeconds',dt);measure(state,u,'resolve','slowFractionSecondsAvoided',Math.min(.45,u.effects.slowStrength||0)*resolveResistance(u)*dt);}for(const key of ['fortify','steadfast','anchor'])if(u[key+'Until']>state.time)measure(state,u,key,'activeSeconds',dt);}
 const retreating=u.disengageUntil>state.time;
 if(!retreating&&u.disengageUntil&&u.disengageUntil<=state.time){
  u.disengageUntil=0;u.focus=null;u.navigation=null;u.navProgress=null;
 }
 let d=distance(u,t),visible=attackLine(u,t,state.arena,activeStats),inRange=d<=activeStats.range&&visible;
 if(!u.attack){
  // Facing follows a target smoothly while moving; windup later locks the direction.
  const desired=Math.atan2(t.y-u.y,t.x-u.x);
  const delta=Math.atan2(Math.sin(desired-u.facing),Math.cos(desired-u.facing));
  u.facing+=Math.max(-dt*10,Math.min(dt*10,delta));
 }
 // A directional impulse commits movement, not the attack clock. Both
 // overlapping tokens retain ordinary attack eligibility.
 const groundAppraisal=terrainTeamworkEnabled(state)&&(state.arena.terrain?.length||state.zones?.some(z=>!z.slow&&z.dps>0));
 const profilePlan=(opportunitiesEnabled(state,u,'position')&&!refinedOpportunities(state)||groundAppraisal||state.hazardousGroundCast!==false&&activeStats.delivery==='projectile'&&u.chassis.mods.hazardous||tacticalProfilesEnabled(state)&&(profileCopies(u,'recuperation')||profileCopies(u,'opportunist')))?selectObjective(state,u,t,activeStats,enemies,state.exploration?.goals?.[u.id]):null;
 const tacticalPause=['ground-cast','recuperate','observe','wake-wait','wake-follow','escape','hazard-hold','rally-wait','utility-bait','benefit-position'].includes(profilePlan?.kind)||profilePlan?.kind==='hazard-position'&&(groundDanger(state,u,u,1)>=1||!inRange);
 // A useful bonus-release Flank should not be preempted by an ordinary
 // windup. Other utility actions retain their normal cooldown window.
 if(opportunitiesEnabled(state,u,'mobility')&&!tacticalPause&&!u.attack&&!retreating&&inRange&&u.cd<=0&&activeStats.flank&&!(u.followthroughCommit?.until>state.time-dt)){
  if(utilityMove(state,u,t,activeStats,dt,enemies,{...awareness,opportunityBeforeAttack:true})){
   t=chooseTarget(state,u,enemies,'utility',liveGeometry||undefined)||t;u.focus=t.id;
   d=distance(u,t);visible=attackLine(u,t,state.arena,activeStats);inRange=d<=activeStats.range&&visible;
  }
 }
 if(profilePlan?.kind==='ground-cast'&&!u.attack&&!u.flankBonusPending&&!retreating&&u.cd<=0)startGroundAttack(state,u,profilePlan.castPoint,activeStats,profilePlan);
 if(!tacticalPause&&!u.attack&&!u.flankBonusPending&&!retreating&&inRange&&!terrainRecoveryActive(state,u,t)&&u.cd<=0)startAttack(state,u,t);
 // Committed attacks reduce movement; only an emergency Dodge can cancel windup.
 const committing=u.followthroughCommit?.until>state.time-dt;
 if(!tacticalPause&&!u.attack&&!retreating&&!committing&&utilityMove(state,u,t,activeStats,dt,enemies,awareness)&&u.revisedMobilityAt===state.time){
  t=chooseTarget(state,u,enemies,'utility',liveGeometry||undefined)||t;u.focus=t.id;
  d=distance(u,t);visible=attackLine(u,t,state.arena,activeStats);inRange=d<=activeStats.range&&visible;
  if(!u.flankBonusPending&&inRange&&!terrainRecoveryActive(state,u,t)&&u.cd<=0)startAttack(state,u,t);
 }
 const direction=committing?{x:u.followthroughCommit.x,y:u.followthroughCommit.y}:
  retreating?disengageDirection(state,u,enemies):u.attack?.groundPoint?{x:0,y:0}:chooseMovement(state,u,t,activeStats,enemies,dt);
 if(committing||retreating)u.holdingPosition=false;
 if(state.decisionAudit){
  const row=state.decisionAudit.units[u.id],c=row.counts;
  const access=enemies.some(e=>distance(u,e)<=activeStats.range&&attackLine(u,e,state.arena,activeStats));
  const chosenAccess=distance(u,t)<=activeStats.range&&attackLine(u,t,state.arena,activeStats);
  const mode=committing?'commit':retreating?'retreat':u.supportingAlly!=null?'support':u.localEscape?'escape':u.navigation?'route':u.holdingPosition?'hold':direction.x||direction.y?'free-move':'idle';
  const count=k=>{c[k]=(c[k]||0)+1};
  count('actionFrames');count('mode:'+mode);
  if(access)count('anyAccess');if(chosenAccess)count('chosenAccess');
  if(access&&!chosenAccess)count('alternateAccessOnly');
  if(!direction.x&&!direction.y&&!access&&mode==='idle')count('idleWithoutAccess');
  if(u.holdingPosition&&!access)count('holdWithoutAccess');
  if(state.tick%(state.decisionAudit.interval||15)===0){
   const allies=state.units.filter(a=>a.hp>0&&a.owner===u.owner&&a!==u);
   if(row.moves.length<(state.decisionAudit.limit||128))row.moves.push({tick:state.tick,mode,target:t.id,access,chosenAccess,
    rangeRatio:distance(u,t)/activeStats.range,allyDistance:allies.length?Math.min(...allies.map(a=>distance(u,a))):null,
    supportingAlly:mode==='support'?u.supportingAlly:null,direction:{x:direction.x,y:direction.y}});
  }
 }
 u.moveDecision=direction;u.moveTarget=t.id;
 if(state.diagnostics){const d=state.diagnostics;const record=d.units[u.id]||(d.units[u.id]={owner:u.owner,type:u.type,frames:0,idle:0,blocked:0,replans:0,stuck:0,waypointChanges:0,collisionLoss:0,intended:0,actual:0,attackOpportunities:0,shots:0,damage:0,routeProgress:0,reversals:0,reasonCounts:{},samples:[]});
 record.frames++;if(!direction.x&&!direction.y)record.idle++;
 if(u.supportingAlly!=null){
  record.supportFrames=(record.supportFrames||0)+1;
  if(u.supportMode==='screen')record.screenFrames=(record.screenFrames||0)+1;
  if(u.holdingPosition)record.supportHoldFrames=(record.supportHoldFrames||0)+1;
 }
 if(u.holdingPosition){
  record.deliberateHolds=(record.deliberateHolds||0)+1;
  if(inRange)record.holdWithAttackAccess=(record.holdWithAttackAccess||0)+1;
  else record.holdAwaitingApproach=(record.holdAwaitingApproach||0)+1;
 }
 if(u.navigationBlocked)record.blocked++;
 const route=u.navigation,waypoint=route?.path?.[0];const key=waypoint?Math.round(waypoint.x)+','+Math.round(waypoint.y):'none';
 if(record.lastWaypoint!==undefined&&record.lastWaypoint!==key)record.waypointChanges++;record.lastWaypoint=key;
 if(record.lastRoute&&route!==record.lastRoute){record.replans++;const reason=record.lastTarget!==t.id?'target-changed':u.navRecoverUntil>state.time?'stuck-recovery':'route-invalid-or-destination';record.reasonCounts[reason]=(record.reasonCounts[reason]||0)+1}record.lastRoute=route;record.lastTarget=t.id;
 if((u.navStuckCount||0)>record.stuck){record.stuck=u.navStuckCount;record.reasonCounts.stuck=(record.reasonCounts.stuck||0)+1}
 if(record.lastDirection&&direction.x*record.lastDirection.x+direction.y*record.lastDirection.y<-.5)record.reversals++;record.lastDirection={x:direction.x,y:direction.y};
 if(inRange)record.attackOpportunities++;
 record.before={x:u.x,y:u.y,step:activeStats.speed*dt*(committing?(u.followthroughCommit.speedFactor):attackMovementMultiplier(u)),seeking:!inRange,waypointDistance:waypoint?distance(u,waypoint):null};
 }
 if(direction.x||direction.y){
  if(committing){advanceFollowthrough(state,u,dt)}
  else{const step=activeStats.speed*dt*(retreating?1+Math.min(.35,Math.max(0,u.chassis.mods.disengage-1)*.1):attackMovementMultiplier(u));u.x+=direction.x*step;u.y+=direction.y*step;bound(u,state.arena)}
  u.move=direction;
 }
 if(u.attack){if(state.diagnostics&&u.attack.phase==='windup'&&u.attack.elapsed+dt>=attackWindup(u))state.diagnostics.units[u.id].shots++;advanceAttack(state,u,t,activeStats,dt,attacks)}}}finally{actionStats?.close();actionMovement?.close();actionPerception?.close?.();}
 return attacks;
}
