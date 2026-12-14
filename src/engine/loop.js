// Engine subsystem: loop. See AGENTS.md for ownership and test routes.
import {perceivedOpponents,exploreWithoutTarget} from './exploration.js?v=engine-360-r16';
import {recordMotion} from './motion-history.js?v=engine-360-r16';
import {prepareTerrainStep,checkLethalTerrain,applyTerrainEffects} from './terrain-effects.js?v=engine-360-r16';
import {STEP,CHASSIS,DURATION} from './config.js?v=engine-360-r16';
import {isShambler,shamblerTarget,stepShambler} from './shambler-ai.js?v=engine-360-r16';
import {advanceCastEffects,advanceCast,considerCast,releaseOrphanedWithered,castAftermath,resolveHookContact} from './cast-utilities.js?v=engine-360-r16';
import {inStasis,castSuppressed,hexDamageMultiplier,hitProc} from './cast-definitions.js?v=engine-360-r16';
import {chooseTarget} from './targeting.js?v=engine-360-r16';
import {distance,bound,attackLine,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {recordCombatEvent,collectCombatCues} from './combat-log.js?v=combat-log-1';
import {stats,resolveResistance,syncLivingAllies,coordinationStacks} from './stats.js?v=engine-360-r16';
import {tacticalAssessment,reactToThreat,utilityMove,disengageDirection} from './utilities.js?v=engine-360-r16';
import {startGroundAttack,startAttack,attackMovementMultiplier,advanceAttack,attackWindup,releaseFlankBonus} from './combat.js?v=engine-360-r16';
import {terrainTeamworkEnabled} from './terrain-decisions.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {opportunitiesEnabled,refinedOpportunities,settleOpportunityObservation} from './opportunity-recognition.js?v=engine-360-r16';
import {selectObjective} from './objectives.js?v=engine-360-r16';
import {tacticalProfilesEnabled,profileCopies} from './tactical-profiles.js?v=engine-360-r16';
import {chooseMovement} from './movement.js?v=engine-360-r16';
import {advanceFollowthrough,resolveFollowthroughImpacts,finishFollowthrough} from './followthrough.js?v=engine-360-r16';
import {resolveCollision} from './collision.js?v=engine-360-r16';
import {flankAccess} from './utility-revisions.js?v=engine-360-r16';
import {advanceProjectiles} from './projectiles.js?v=engine-360-r16';
import {resolveAttackModules,environmentalAttacks,applyRicochetSlide,applyKnockback} from './effects.js?v=engine-360-r16';

// Presentation-only outcomes, derived from existing evasion-filtered contacts.
// A volley remains unresolved until its final lane expires; one successful
// contact prevents a false miss when another lane expires later.
export function emitAttackOutcomes(state,landed,before){
 const landedIds=new Set(landed.filter(a=>!a.indirect&&a.attackId!=null).map(a=>a.attackId));
 for(const e of state.visualEvents){
  if(e.kind==='attackRelease'&&e.delivery!=='projectile')e.outcome=landedIds.has(e.attackId)?'hit':'miss';
 }
 if(!before.length)return;
 const active=new Set((state.projectiles||[]).map(p=>p.volley));
 const volleys=new Map();
 for(const shot of before)if(shot.volley)volleys.set(shot.volley,shot);
 for(const [volley,shot] of volleys){
  if(landedIds.has(volley.attackId))volley.presentationContact=true;
  if(!shot.utility&&!active.has(volley)&&!volley.presentationContact)state.visualEvents.push({kind:'attackMiss',type:shot.source.type,x:shot.x,y:shot.y,owner:shot.owner,sourceId:shot.source.id,targetId:shot.aimedAtId??null,attackId:volley.attackId});
 }
}

export function tick(state,dt=STEP){if(state.phase!=='fight')return null;state.time+=dt;state.tick++;state.visualEvents=[];advanceCastEffects(state);for(const u of state.units)if(u.baitObservation)settleOpportunityObservation(state,u);syncLivingAllies(state);const terrainOrigins=prepareTerrainStep(state);
 // Snapshot intentions for all units before sequential movement begins.
 for(const unit of state.units){
  if(unit.hp<=0)continue;
  const opponents=perceivedOpponents(state,unit);
  const target=opponents.length?(isShambler(unit)?shamblerTarget(state,unit,opponents):chooseTarget(state,unit,opponents,'intent')):null;
  unit.focus=target?.id??null;
  if(inStasis(state,unit)||unit.cast||unit.ricochetStunUntil>state.time){unit.intent={x:0,y:0};continue;}
  const prior=unit.moveDecision||{x:0,y:0};
  const norm=Math.hypot(prior.x,prior.y);
  unit.intent=norm>1e-8?{x:prior.x/norm,y:prior.y/norm}:unit.holdingPosition?{x:0,y:0}:target?{x:(target.x-unit.x)/Math.max(1,distance(unit,target)),y:(target.y-unit.y)/Math.max(1,distance(unit,target))}:{x:0,y:0};
 }
for(const u of state.units){if(u.hp<=0)continue;if(u.chassis.passives.includes('inspiration'))for(const ally of state.units){if(ally===u||ally.hp<=0||ally.owner!==u.owner||castSuppressed(state,ally)||distance(u,ally)>220)continue;for(const cds of [ally.mobilityCd,ally.reactionCd])for(const key of Object.keys(cds||{}))if(cds[key]>state.time){const before=cds[key];cds[key]=Math.max(state.time,cds[key]-dt*.35);measure(state,u,'inspiration','cooldownSecondsSaved',before-cds[key]);if(refinedOpportunities(state)&&ally.objectivePlan?.kind==='benefit-position'&&ally.objectivePlan.allyId===u.id&&ally.objectivePlan.benefit==='inspiration')measure(state,ally,'opportunity','benefitCooldownSecondsSaved',before-cds[key]);}}}
const attacks=[],wasAlive=new Set(state.units.filter(u=>u.hp>0&&state.players[u.owner]).map(u=>u.owner));for(const u of state.units){if(u.hp<=0)continue;u.stateTime=state.time;if(inStasis(state,u)){u.move=u.intent=u.moveDecision={x:0,y:0};continue;}const st=stats(u);if(coordinationStacks(u))measure(state,u,'coordinated','activeSeconds',dt);if(u.chassis.passives.includes('regen')){const before=u.hp;u.hp=Math.min(u.maxHp,u.hp+2*dt);if(u.hp>before){const healed=u.hp-before;if(u.combatStats)u.combatStats.healing=(u.combatStats.healing||0)+healed;measure(state,u,'regen','actualHealing',healed);state.visualEvents.push({kind:'heal',ability:'regen',targetId:u.id,owner:u.owner,x:u.x,y:u.y,value:healed});}}u.cd-=dt;if(u.interceptHold){const source=state.units.find(e=>e.id===u.interceptHold.sourceId);if(source?.hp>0&&source.attack?.phase==='windup'&&source.attack.interceptorId===u.id){u.moveDecision={x:0,y:0};u.intent={x:0,y:0};u.move={x:0,y:0};u.holdingPosition=true;continue;}delete u.interceptHold;u.holdingPosition=false;}if(u.ricochetStunUntil>state.time){u.cast=null;u.moveDecision={x:0,y:0};u.intent={x:0,y:0};continue;}const enemies=perceivedOpponents(state,u);if(u.cast&&advanceCast(state,u,attacks)){continue;}if(isShambler(u)){stepShambler(state,u,st,enemies,dt,attacks);continue;}if(!enemies.length){if(!state.exploration&&u.attack&&state.units.some(v=>v.owner!==u.owner&&v.hp>0&&inStasis(state,v)))advanceAttack(state,u,null,st,dt,attacks);if(state.exploration){if(u.attack)advanceAttack(state,u,null,st,dt,attacks);exploreWithoutTarget(state,u,st,dt);}continue;}let t=chooseTarget(state,u,enemies,'action');if(!t)continue;u.focus=t.id;const awareness=tacticalAssessment(state,u,t,st,enemies);
 reactToThreat(state,u,t,st,awareness);
 if(u.revisedMobilityAt===state.time){t=chooseTarget(state,u,enemies,'utility')||t;u.focus=t.id;}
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
 // overlapping tokens retain ordinary attack eligibility. Only the legacy
 // destination commitment suppresses new attacks during its movement.
 const attackBlocked=u.followthroughCommit?.until>state.time&&!u.followthroughCommit.impulse;
 const groundAppraisal=terrainTeamworkEnabled(state)&&(state.arena.terrain?.length||state.zones?.some(z=>!z.slow&&z.dps>0));
 const profilePlan=(opportunitiesEnabled(state,u,'position')&&!refinedOpportunities(state)||groundAppraisal||state.hazardousGroundCast!==false&&activeStats.delivery==='projectile'&&u.chassis.mods.hazardous||tacticalProfilesEnabled(state)&&(profileCopies(u,'recuperation')||profileCopies(u,'opportunist')))?selectObjective(state,u,t,activeStats,enemies,state.exploration?.goals?.[u.id]):null;
 const tacticalPause=['ground-cast','recuperate','observe','wake-wait','wake-follow','escape','hazard-hold','rally-wait','utility-bait','benefit-position'].includes(profilePlan?.kind)||profilePlan?.kind==='hazard-position'&&(groundDanger(state,u,u,1)>=1||!inRange);
 // A useful bonus-release Flank should not be preempted by an ordinary
 // windup. Other utility actions retain their normal cooldown window.
 if(opportunitiesEnabled(state,u,'mobility')&&!tacticalPause&&!u.attack&&!retreating&&!attackBlocked&&inRange&&u.cd<=0&&activeStats.flank&&!(u.followthroughCommit?.until>state.time-dt)){
  if(utilityMove(state,u,t,activeStats,dt,enemies,{...awareness,opportunityBeforeAttack:true})){
   t=chooseTarget(state,u,enemies,'utility')||t;u.focus=t.id;
   d=distance(u,t);visible=attackLine(u,t,state.arena,activeStats);inRange=d<=activeStats.range&&visible;
  }
 }
 if(profilePlan?.kind==='ground-cast'&&!u.attack&&!u.flankBonusPending&&!retreating&&!attackBlocked&&u.cd<=0)startGroundAttack(state,u,profilePlan.castPoint,activeStats,profilePlan);
 if(!tacticalPause&&!u.attack&&!u.flankBonusPending&&!retreating&&!attackBlocked&&inRange&&!terrainRecoveryActive(state,u,t)&&u.cd<=0)startAttack(state,u,t);
 // Committed attacks reduce movement; only an emergency Dodge can cancel windup.
 const committing=u.followthroughCommit?.until>state.time-dt;
 if(!tacticalPause&&!u.attack&&!retreating&&!committing&&utilityMove(state,u,t,activeStats,dt,enemies,awareness)&&u.revisedMobilityAt===state.time){
  t=chooseTarget(state,u,enemies,'utility')||t;u.focus=t.id;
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
 if(u.attack){if(state.diagnostics&&u.attack.phase==='windup'&&u.attack.elapsed+dt>=attackWindup(u))state.diagnostics.units[u.id].shots++;advanceAttack(state,u,t,activeStats,dt,attacks)}}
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
 if(state.diagnostics){for(const u of state.units){const record=state.diagnostics.units[u.id];if(!record?.before)continue;const before=record.before,actual=distance(before,u);record.actual+=actual;record.intended+=before.step*(record.lastDirection.x||record.lastDirection.y?1:0);if(before.step>0&&actual<before.step*.2&&(record.lastDirection.x||record.lastDirection.y))record.collisionLoss++;if(before.seeking&&before.step>0&&(record.lastDirection.x||record.lastDirection.y)&&actual<before.step*.2)record.pursuitStallFrames=(record.pursuitStallFrames||0)+1;else record.pursuitStallFrames=0;record.maxPursuitStallFrames=Math.max(record.maxPursuitStallFrames||0,record.pursuitStallFrames);if(before.waypointDistance!==null&&u.navigation?.path?.[0])record.routeProgress+=before.waypointDistance-distance(u,u.navigation.path[0]);delete record.before;
 if(state.tick%30===0&&record.samples.length<35)record.samples.push({t:Math.round(state.time),x:Math.round(u.x),y:Math.round(u.y),idle:record.idle,blocked:record.blocked,stuck:record.stuck});}}
 // This telemetry is opt-in and does not change AI decisions or reward kills.
 // Mutual passivity requires ALL active fighters to be holding outside an attack
 // opportunity, with no attack committed and no projectile in flight.
 if(state.diagnostics){
  const d=state.diagnostics,units=state.units.filter(u=>u.hp>0);
  const active=units.filter(u=>state.units.some(e=>e.hp>0&&e.owner!==u.owner));
  const holding=active.filter(u=>u.holdingPosition);
  const opportunity=active.some(u=>state.units.some(e=>e.hp>0&&e.owner!==u.owner&&
   attackLine(u,e,state.arena,stats(u))&&distance(u,e)<=stats(u).range));
  const committed=active.some(u=>u.attack)||(state.projectiles||[]).length>0||attacks.length>0;
  const passive=active.length>=2&&holding.length===active.length&&!opportunity&&!committed;
  d.tactical||={frames:0,holdingUnitFrames:0,mutualPassiveFrames:0,
   maxMutualPassiveFrames:0,mutualPassiveStreak:0,productiveCombatFrames:0,
   attackReleases:0,holdWithAttackAccess:0,holdAwaitingApproach:0};
  const t=d.tactical;t.frames++;t.holdingUnitFrames+=holding.length;
  const holdingWithAccess=holding.filter(u=>state.units.some(e=>e.hp>0&&e.owner!==u.owner&&
   attackLine(u,e,state.arena,stats(u))&&distance(u,e)<=stats(u).range)).length;
  t.holdWithAttackAccess+=holdingWithAccess;
  t.holdAwaitingApproach+=holding.length-holdingWithAccess;
  // Attack releases are fighter events, NOT the number of hit records.
  // This includes projectile launches and counts multi-target releases once.
  t.attackReleases=state.units.reduce((sum,u)=>sum+(u.combatStats?.attacks||0),0);
  t.supportUnitFrames=(t.supportUnitFrames||0)+active.filter(u=>u.supportingAlly!=null).length;
  t.screenUnitFrames=(t.screenUnitFrames||0)+active.filter(u=>u.supportMode==='screen').length;
  if(opportunity||committed)t.productiveCombatFrames++;
  if(passive){t.mutualPassiveFrames++;t.mutualPassiveStreak++}
  else t.mutualPassiveStreak=0;
  t.maxMutualPassiveFrames=Math.max(t.maxMutualPassiveFrames,t.mutualPassiveStreak);
 }
 castAftermath(state,dt,attacks);
 const projectilesBefore=state.projectiles||[];
 advanceProjectiles(state,dt,attacks,resolveHookContact);
 // Evasion blocks impacts and their on-hit effects before any status is applied.
 const landed=attacks.filter(a=>{
  if(inStasis(state,a.target)){if(state.combatLog)recordCombatEvent(state,'immune',a.source.id,a.target.id,'stasis');return false;}
  if(a.target.evadingUntil<=state.time)return true;
  if(state.combatLog)recordCombatEvent(state,'evade',a.source.id,a.target.id,a.abilityKey??null,null,{attackId:a.attackId??null});
  a.target.combatStats&&(a.target.combatStats.evaded++);
  state.visualEvents.push({kind:'moduleCue',cue:'evade',x:a.target.x,y:a.target.y,targetId:a.target.id,owner:a.target.owner});
  return false;
 });
 emitAttackOutcomes(state,landed,projectilesBefore);
 const resolved=resolveAttackModules(state,landed).concat(environmentalAttacks(state,dt)).filter(a=>!inStasis(state,a.target));
 // Preserve a visual distinction between direct hits and fractional DoT ticks.
 const directTargets=new Set(resolved.filter(a=>!a.indirect).map(a=>a.target));
 const totals=new Map(),siphonContacts=new Map();
 for(const a of resolved){
  // Estimate the defense prevented by a timed Bulwark rather than counting
  // hypothetical dodged damage as prevention.
  if(a.target.bulwarkUntil>state.time&&a.target.combatStats){
   const base=CHASSIS[a.target.type].defense+(a.target.chassis.passives.includes('bulwark')?0:0);
   const legacy=a.target.chassis.mods||{};
   const raw=a.rawDamage??a.damage;
   const prevented=Math.max(0,Math.max(1,raw-base)-a.damage);
   a.target.combatStats.prevented+=prevented;
  }
  const hexFactor=hexDamageMultiplier(state,a.target);if(hexFactor>1&&a.damage>0){const extra=a.damage*(hexFactor-1);a.damage*=hexFactor;const hexer=state.units.find(v=>v.id===a.target.hexSourceId);if(hexer)measure(state,hexer,'hex','nominalAmplifiedDamage',extra);}
  if(a.projectile&&a.source.combatStats)a.source.combatStats.hits++;
  if(a.target.shieldUntil>state.time&&a.target.shield>0){const absorbed=Math.min(a.target.shield,a.damage);a.target.shield-=absorbed;a.damage-=absorbed;if(a.target.combatStats)a.target.combatStats.shieldAbsorbed=(a.target.combatStats.shieldAbsorbed||0)+absorbed;if(absorbed>0)state.visualEvents.push({kind:'moduleCue',cue:a.target.shield<=0?'shieldBreak':'shieldAbsorb',x:a.target.x,y:a.target.y,targetId:a.target.id,owner:a.target.owner,angle:Math.atan2(a.source.y-a.target.y,a.source.x-a.target.x),value:absorbed});if(state.moduleTelemetry){const source=state.units.find(u=>u.id===a.target.shieldSource);if(source)measure(state,source,'aegis','damageAbsorbed',absorbed);}}
  const prior=totals.get(a.target)||0;
  const dealt=Math.max(0,Math.min(a.damage,a.target.hp-prior));
  if(dealt>0){
   if(state.combatLog){const ability=a.abilityKey??(a.indirect?Object.keys(a.moduleDamage||{})[0]??'damage-over-time':a.secondary?Object.keys(a.moduleDamage||{})[0]??'secondary':null);const bonus=a.indirect?null:Object.fromEntries(Object.entries(a.moduleDamage||{}).filter(([,v])=>v>0).map(([k,v])=>[k,Math.round(Math.min(dealt,v*dealt/Math.max(1e-9,a.damage))*100)/100]));recordCombatEvent(state,a.indirect?'dot':'hit',a.source.id,a.target.id,ability,dealt,a.indirect?null:{attackId:a.attackId??null,bonus,delivery:a.deliveredBy||[]},!!a.indirect);}
   // Cosmetic attribution only: the first actual lethal contribution in resolved order.
   if(prior<a.target.hp&&prior+a.damage>=a.target.hp&&a.source.owner!==a.target.owner){
    if(a.source.combatStats)a.source.combatStats.defeats=(a.source.combatStats.defeats||0)+1;
    if(state.combatLog)recordCombatEvent(state,'defeat',a.source.id,a.target.id);
    state.visualEvents.push({kind:'defeatCredit',sourceId:a.source.id,targetId:a.target.id});
   }
   if(!a.indirect&&!a.secondary){
    // Presentation metadata is derived only from resolved outcomes, never from equipped modules alone.
    const cues=['precision','momentum','resonance','retaliation','expose'].filter(k=>a.moduleDamage?.[k]>0);
    if(a.rearHit)cues.push('rear');if(a.projectile&&a.source.chassis.mods.area>0)cues.push('area');
    if(cues.length)state.visualEvents.push({kind:'moduleCue',cue:'enhancedHit',cues,x:a.target.x,y:a.target.y,targetId:a.target.id,sourceId:a.source.id,owner:a.source.owner,angle:a.attackDirection??Math.atan2(a.target.y-a.source.y,a.target.x-a.source.x),momentum:a.moduleDamage?.momentum||0,area:a.source.chassis.mods.area||0});
   }
   if(a.postBounce)measure(state,a.source,'ricochet','postBounceActualDamage',dealt);
    if(a.moduleDamage?.resonance)measure(state,a.source,'resonance','creditedDamage',Math.min(dealt,a.moduleDamage.resonance*dealt/Math.max(1e-9,a.damage)));
   const combat=a.source.combatStats;
   if(combat){
    combat.moduleDamage||={};
    combat.moduleHits||={};
    for(const [key,potential] of Object.entries(a.moduleDamage||{})){
     const credit=Math.min(dealt,potential*dealt/Math.max(1e-9,a.damage));
     if(credit>0)combat.moduleDamage[key]=(combat.moduleDamage[key]||0)+credit;
    }
    // Delivery-enabled impacts are tracked independently from damage bonuses:
    // a hit can be both a spread-lane hit and a pierced hit.
    for(const key of a.deliveredBy||[]){
     combat.moduleHits[key]=(combat.moduleHits[key]||0)+dealt;
    }
    if(a.chainRedirected)combat.chainRedirected=(combat.chainRedirected||0)+
     a.chainRedirected*dealt/Math.max(1e-9,a.damage);
   }
   if(!a.indirect&&!a.secondary&&a.source.hp>0&&a.source.chassis.mods.siphon&&hitProc(a,'siphon')){const value=dealt*Math.min(.24,.06*a.source.chassis.mods.siphon)*hitProc(a,'siphon');a.source.pendingSiphon=(a.source.pendingSiphon||0)+value;const contacts=siphonContacts.get(a.source)||[];contacts.push({target:a.target,value});siphonContacts.set(a.source,contacts);}
   if(state.players[a.source.owner])state.damageDealt[a.source.owner]+=dealt;
   a.source.combatStats&&(a.source.combatStats.damage+=dealt);
   if(state.diagnostics&&state.diagnostics.units[a.source.id])state.diagnostics.units[a.source.id].damage+=dealt;
  }
  totals.set(a.target,prior+a.damage);
 }
 // Retaliation answers a landed direct melee hit, not projectiles, chain or hazards.
 for(const hit of resolved){
  if(!hit.abilityKey&&!hit.projectile&&!hit.secondary&&!hit.indirect&&hit.damage>0&&
     hit.target.hp>0&&hit.target.chassis.passives.includes('retaliation')){
   hit.target.retaliationReady=state.time+4;
  }
 }
 // Impact displacement occurs only after evasion filtering and direct-hit resolution.
 // One melee release can hit many enemies but can trigger Follow Through once.
 resolveFollowthroughImpacts(state,resolved);
 for(const [target,damage] of totals){
  const applied=Math.min(target.hp,damage);target.hp=Math.max(0,target.hp-damage);
  target.combatStats&&(target.combatStats.damageTaken+=applied);
  if(applied>0)state.visualEvents.push({kind:directTargets.has(target)?'damage':'dotDamage',
   targetId:target.id,x:target.x,y:target.y,value:applied,owner:target.owner});
 }
 syncLivingAllies(state);
 for(const u of state.units){if(u.pendingSiphon){if(u.hp>0){const before=u.hp;u.hp=Math.min(u.maxHp,u.hp+u.pendingSiphon);const healed=u.hp-before;measure(state,u,'siphon','actualHealing',healed);if(healed>0){if(u.combatStats)u.combatStats.healing=(u.combatStats.healing||0)+healed;state.visualEvents.push({kind:'heal',ability:'siphon',targetId:u.id,owner:u.owner,x:u.x,y:u.y,value:healed});for(const contact of siphonContacts.get(u)||[]){state.visualEvents.push({kind:'siphon',owner:u.owner,sourceId:u.id,targetId:contact.target.id,x:contact.target.x,y:contact.target.y,toX:u.x,toY:u.y,value:healed*contact.value/u.pendingSiphon});}}measure(state,u,'siphon','overhealing',u.pendingSiphon-(u.hp-before));}u.pendingSiphon=0;}}
 // Taunt begins on a landed attack. Repeated hits refresh the duration; stacks increase it.
 // Multiple simultaneous taunts resolve deterministically in attack processing order.
 for(const a of resolved){if(a.taunt>0&&a.source.hp>0&&a.target.hp>0){a.target.tauntedBy=a.source.id;a.target.tauntedUntil=state.time+.25*a.taunt}}
 const slideContacts=new Set();
 for(const a of resolved){const key=a.attackId==null?a:a.source.id+':'+a.attackId+':'+a.target.id;if(slideContacts.has(key))continue;if(applyRicochetSlide(state,a)){slideContacts.add(key);continue;}applyKnockback(state,a);}
 applyTerrainEffects(state,dt,terrainOrigins);
 releaseOrphanedWithered(state);
 if(terrainOrigins)syncLivingAllies(state);
 for(const u of state.units)if(u.hp===0&&!u.reported){u.reported=true;if(u.combatStats)u.combatStats.deathAt=state.time;if(state.combatLog)recordCombatEvent(state,'death',null,u.id);state.events.push((state.players[u.owner]?.name||'Neutral Withered')+' '+CHASSIS[u.type].name+' defeated');}
 const nowAlive=new Set(state.units.filter(u=>u.hp>0&&state.players[u.owner]).map(u=>u.owner));for(const owner of wasAlive)if(!nowAlive.has(owner)){state.eliminations.push({owner,tick:state.tick});state.events.push(state.players[owner].name+' team eliminated');if(state.combatLog)recordCombatEvent(state,'teamOut',null,null,null,null,{seat:owner})}
 if(state.combatLog)collectCombatCues(state);
 if(state.exploration){if(!state.units.some(u=>u.owner===state.exploration.partyOwner&&u.hp>0))return [...nowAlive];return null;}
 if(nowAlive.size<=1||state.time>=DURATION)return [...nowAlive];return null}
