import {activeTickProfile} from './phase-profiler.js?v=engine-360-r16';
// Engine subsystem: targeting. See AGENTS.md for ownership and test routes.
import {localTargetEnemies,perceivedEnemyById} from './target-neighborhood.js?v=engine-360-r16';
import {clamp,distance,clearLine,attackLine,nearBodyBlocker,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {opportunismValue} from './tactical-profiles.js?v=engine-360-r16';
import {terrainDisplacementValue} from './terrain-tactics.js?v=engine-360-r16';
import {opportunityTargetBonus,opportunitiesEnabled} from './opportunity-recognition.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {arenaSupportDamage,createTargetGeometry,engagementWatchPressure} from './target-geometry.js?v=engine-360-r16';
import {workloadPolicy,shortlistTargets,quietApproach,workloadCount} from './workload-policy.js?v=engine-360-r16';
import {METRICS} from './config.js?v=engine-360-r16';
import {standingsFeatures,createStandingEvaluator} from './target-standings.js?v=engine-360-r16';
export {standingsFeatures} from './target-standings.js?v=engine-360-r16';
import {attackOpportunityTarget,committedAttackTarget,recordReadySelection} from './combat-judgment.js?v=engine-360-r16';

export function healthFraction(u){return clamp(u.hp/u.maxHp,0,1)}
export function engagementPreference(state,u,e,st,d,bonus=.65){
 if(Number.isFinite(d)&&Number.isFinite(st.range)&&d>st.range+Math.max(35,st.range*.5)+1&&Number.isFinite(bonus))return 0;
 if(!attackLine(u,e,state.arena,st))return 0;
 if(d<=st.range)return bonus;
 return (.20*bonus/.65)*Math.max(0,1-(d-st.range)/Math.max(35,st.range*.5));
}
// V2 recognizes engagement likelihood, not potential damage severity.
// Current sight is required. Short forecasts are discounted and cannot pass terrain.
export function encounterPressure(state,u,point,e,es,nowDistance,soonDistance,forecastPoint,forecastVisible){
 const reach=Math.max(1,es.range);
 // In score sweeps the live and projected distances are already known.
 // Neither proximity term can contribute beyond reach.
 if(nowDistance>reach&&soonDistance>reach)return 0;
 if(e.hp<=0||!clearLine(point,e,state.arena))return 0;
 const proximity=d=>d<=reach?.6+.4*(1-d/reach):0;
 const now=proximity(nowDistance??distance(point,e));
 // At an explicitly supplied out-of-reach forecast, the forecast term is
 // exactly zero regardless of its terrain visibility. Maintain arithmetic.
 if(soonDistance>reach)return (.75*now+.25*0)*(e.focus===u.id?1:.75);
 const intent=e.intent||{x:0,y:0};
 const future=forecastPoint??{x:e.x+intent.x*es.speed*.45,y:e.y+intent.y*es.speed*.45};
 const valid=(forecastVisible??clearLine(e,future,state.arena))&&clearLine(point,future,state.arena);
 const soon=valid?proximity(soonDistance??distance(point,future)):0;
 const intentFactor=e.focus===u.id?1:.75;
 return (.75*now+.25*soon)*intentFactor;
}
// Damage opportunity measures access and effective output, not remaining HP.
export function productiveOpportunity(state,u,e,st,d,enemyStats){
 const access=engagementPreference(state,u,e,st,d,.40);
 const efficiency=clamp(Math.max(1,st.damage-enemyStats.defense)/Math.max(1,st.damage),0,1);
 return access*(.75+.25*efficiency);
}
// A local playability invariant: an exposed fighter with no usable selected
// engagement must not idle indefinitely. Actual positions, not move commands,
// determine the stall. Attacks and engine-imposed movement locks are exempt.
export const EXPOSURE_RESPONSE=.25;
export function engagementAccess(state,u,e,st=stats(u)){
 return !!e&&!(Math.abs(u.x-e.x)>st.range+1||Math.abs(u.y-e.y)>st.range+1)&&distance(u,e)<=st.range&&attackLine(u,e,state.arena,st)&&!terrainRecoveryActive(state,u,e);
}
export function exposedAt(state,u,p,enemies){
 return localTargetEnemies(state,u,enemies,0,'threat',p).some(e=>{const es=stats(e);return !(Math.abs(p.x-e.x)>es.range+1||Math.abs(p.y-e.y)>es.range+1)&&distance(p,e)<=es.range&&attackLine(e,p,state.arena,es);});
}
export function observeExposedIdle(state,u,enemies){
 const t=perceivedEnemyById(state,u,enemies,u.focus),st=stats(u);
 if(!t||u.attack||u.ricochetStunUntil>state.time||u.disengageUntil>state.time||
  u.followthroughCommit?.until>state.time||engagementAccess(state,u,t,st)||!exposedAt(state,u,u,enemies)){
  u.exposedIdleWatch=null;return;
 }
 const w=u.exposedIdleWatch;
 if(!w||distance(w,u)>5)u.exposedIdleWatch={x:u.x,y:u.y,time:state.time};
}
export function exposedIdleUrgent(state,u){
 return !!u.exposedIdleWatch&&state.time-u.exposedIdleWatch.time>=EXPOSURE_RESPONSE-1e-8;
}
// Per-target viability is transient and independent of draft weights. Old
// frustration fades; a newly accessible target immediately regains its value.
export function engagementPenalty(state,u,e,st=stats(u)){
 const entry=u.engagementViability?.[e.id];
 if(!entry||distance(u,e)<=st.range&&attackLine(u,e,state.arena,st))return 0;
 return Math.max(0,entry.value-Math.max(0,state.time-entry.updated)*.28);
}
function routeLength(u,target){
 const path=u.navigation?.targetId===target.id?u.navigation.path:null;
 return path?.length?path.reduce((n,p,i)=>n+distance(i?path[i-1]:u,p),0):null;
}
// Evaluate actual post-collision progress once per 0.4 simulated seconds.
// A useful detour, a closing target, safe waiting and completed attacks do
// not build frustration. Moving sideways alone is not evidence of progress.
export function observeEngagement(state,u,enemies){
 const target=perceivedEnemyById(state,u,enemies,u.focus);
 if(!target){u.engagementWatch=null;return;}
 const old=u.engagementWatch;
 if(old?.id===target.id&&state.time-old.time<.4-1e-8)return;
 const st=stats(u),d=distance(u,target),visible=attackLine(u,target,state.arena,st);
 const access=visible&&d<=st.range,route=routeLength(u,target);
 const goal=u.navigation?.targetId===target.id?u.navigation.destination:null;
 const pressure=engagementWatchPressure(state,u,enemies);
 const attacks=u.combatStats?.attacks||0,damage=u.combatStats?.damage||0;
 const paused=!!u.attack||u.disengageUntil>state.time||u.followthroughCommit?.until>state.time||
  u.ricochetStunUntil>state.time||u.tauntedUntil>state.time;
 const watch={id:target.id,time:state.time,x:u.x,y:u.y,tx:target.x,ty:target.y,d,visible,route,goal,pressure,attacks,damage,paused,stall:0};
 u.engagementWatch=watch;
 const memory=u.engagementViability||=(Object.create(null));
 const entry=memory[target.id];
 const value=entry?Math.max(0,entry.value-(state.time-entry.updated)*.28):0;
 if(access){if(entry)delete memory[target.id];return;}
 if(old?.id!==target.id)return;
 const dt=Math.min(.5,state.time-old.time);
 if(dt<=0)return;
 const gain=Math.max(4,st.speed*dt*.20);
 const approaching=distance({x:old.x,y:old.y},target)<old.d-gain*.55;
 const routeProgress=route!=null&&old.route!=null&&goal&&old.goal&&distance(goal,old.goal)<8&&old.route-route>=gain;
 const closing=d<old.d-gain;
 const safer=pressure<old.pressure-.12&&(u.chassis.weights.safety||0)>.5;
 const usefulHold=u.holdingPosition&&(approaching||u.supportingAlly!=null&&pressure<.2);
 const useful=paused||old.paused||attacks>old.attacks||damage>old.damage||
  (!old.visible&&visible)||routeProgress||closing||safer||usefulHold;
 if(useful){if(entry){const next=Math.max(0,value-dt*1.5);if(next>0)memory[target.id]={value:next,updated:state.time};else delete memory[target.id];}return;}
 watch.stall=(old.stall||0)+dt;
 if(watch.stall<.75)return;
 const alternate=localTargetEnemies(state,u,enemies,st.range).some(e=>e!==target&&distance(u,e)<=st.range&&attackLine(u,e,state.arena,st));
 const blocked=nearBodyBlocker(state,u,target)||!visible;
 const rate=alternate?1.5+(blocked?.65:0):.55+(blocked?.35:0);
 memory[target.id]={value:Math.min(2.4,value+dt*rate),updated:state.time};
}
// Synchronous selection context; no cross-tick cache.
function targetContext(state,u,geometry=createTargetGeometry(state),intel){
 const allies=geometry.team(u.owner).filter(a=>a.id!==u.id);
 const statsFor=intel?.statsFor||stats,w=u.chassis.weights;
 const neutralStandings=!(w.matchElimination||w.roundElimination||w.underdog);
 const standingFor=createStandingEvaluator(state,u);
 // Compare squad strength only while multiple rival teams are available.
 let rivals=0;
 if(state.targetTieSeed!=null&&!state.exploration){
  for(let i=0;i<state.players.length;i++){
   if(i!==u.owner&&state.players[i].hp>0&&geometry.team(i).length)rivals++;
  }
 }
 return {allies,st:statsFor(u),statsFor,geometry,squadThreat:rivals>=2,allyIds:new Set(allies.map(a=>a.id)),allyFocus:new Set(allies.map(a=>a.focus)),standingFor,standingEvaluator:standingFor,neutralStandings,phaseRankInputs:!intel||intel.phaseRankInputs===true};
}
export function targetScoreDetails(state,u,e,enemies=[e],context=targetContext(state,u),diagnostic=true){
 const w=u.chassis.weights,{allies,st,geometry,allyIds,allyFocus}=context;
 const d=distance(u,e),ratio=healthFraction(e),enemyStats=(context.statsFor||stats)(e);
 const isolated=geometry.nearestOther(e,e.owner,e.id,200)/200,nearAllies=geometry.nearestOther(e,u.owner,u.id,250);
 const features={kill:1-ratio,damage:productiveOpportunity(state,u,e,st,d,enemyStats),threat:enemyStats.damage/30+(e.focus===u.id?.5:0),distance:1-d/500,allyProximity:1-nearAllies/500,safety:d/500,protection:allyIds.has(e.focus)?1:0,ability:u.cd<=0?1:0,isolation:clamp(isolated,0,1),preferredRange:1-Math.abs(d-st.range)/500,coordinated:0,independent:allies.length&&!allyFocus.has(e.id)?1:0,opportunist:clamp((e.cd||0)/Math.max(.1,enemyStats.rate),0,1),pursuer:e.disengageUntil>state.time?1:Math.max(0,((e.intent?.x||0)*(e.x-u.x)+(e.intent?.y||0)*(e.y-u.y))/Math.max(1,d)),challenger:ratio};
 if(context.squadThreat&&isolated<1){
  const support=arenaSupportDamage(state,e,context);
  if(support>0){
   features.threat+=support/30;
   // Full isolation preference in reach. Far away, nearby backup is
   // primarily a strategic threat and less of a tactical disadvantage.
   const approach=clamp((d-st.range)/200,0,.75);
   features.isolation+=(1-features.isolation)*approach;
  }
 }
 // Standings are identical for a given owner throughout one selection.
 const cache=context.standings;
 let standing=context.standingEvaluator?.(e)??cache?.get(e.owner);
 if(!standing){standing=standingsFeatures(state,u,e);cache?.set(e.owner,standing);}
 Object.assign(features,standing);
 const contributions=diagnostic?{}:null;let weighted=0;
 for(const k of METRICS){const v=(w[k]||0)*(features[k]||0);if(contributions)contributions[k]=v;weighted+=v;}
 const restlessness=u.chassis.mods.restless||0;
 const recent=u.lastAttacked===e.id?Math.max(0,1-(state.time-u.lastAttackAt)/3):0;
 const baseTotal=weighted+(u.focus===e.id?.2:0)-Math.min(2.4,.9*restlessness)*recent;
 const viabilityPenalty=engagementPenalty(state,u,e,st);
 // Situational preferences are separate from shared static weights. They
 // never invent attack access, remove terrain restrictions, or lock a target.
 const tactics=u.chassis.tactics;
 let situational=0;
 if(tactics&&(tactics.opener||tactics.persistence||tactics.adaptability)){
  const accessible=engagementAccess(state,u,e,st);
  if(accessible){
   const opportunity=productiveOpportunity(state,u,e,st,d,enemyStats);
   if(tactics.opener){
    const recovery=clamp(Math.max(0,e.cd||0)/Math.max(.1,enemyStats.rate),0,1);
    situational+=tactics.opener*.8*opportunity*recovery;
   }
   if(tactics.persistence&&u.focus===e.id)situational+=tactics.persistence*.65*opportunity;
   if(tactics.adaptability&&u.focus!=null&&u.focus!==e.id){
    const current=state.units.find(t=>t.id===u.focus&&t.hp>0);
    if(!current||!engagementAccess(state,u,current,st))situational+=tactics.adaptability*.8*opportunity;
   }
  }
 }
 situational+=terrainDisplacementValue(state,u,u,e,st)+opportunismValue(state,u,e);
 const recognition=opportunitiesEnabled(state,u,'target')?opportunityTargetBonus(state,u,e,st,enemies,diagnostic):{bonus:0,values:{}};
 situational+=recognition.bonus;
 const total=baseTotal-viabilityPenalty+situational;
 if(!diagnostic)return {total,baseTotal:baseTotal+situational,viabilityPenalty};
 return {opportunities:recognition.values,total,baseTotal:baseTotal+situational,viabilityPenalty,features,contributions,situational};
}
// A fixed permutation of the rival spawn slots for this attacker and round.
// Exact ties only. Preserve formation order within a squad, including summons.
function winsArenaTie(state,u,e,best){
 if(state.targetTieSeed==null||state.exploration||!best||e.owner===best.owner)return false;
 const slots=state.spawnSlots,from=slots[u.owner],a=slots[e.owner],b=slots[best.owner];
 if(from==null||a==null||b==null)return false;
 const salt=state.targetTieSeed^Math.imul(state.round,0x9e3779b9)^Math.imul(from+1,0x85ebca6b);
 return slotRank(salt,a)<slotRank(salt,b);
}
function slotRank(salt,slot){
 let x=salt^slot;
 x=Math.imul(x^(x>>>16),0x7feb352d);
 x=Math.imul(x^(x>>>15),0x846ca68b);
 return (x^(x>>>16))>>>0;
}
function selectTarget(state,u,enemies,geometry,stage,intel){
 activeTickProfile?.count('targetEvaluations');
 if(u.tauntedUntil>state.time){const forced=enemies.find(e=>e.id===u.tauntedBy);if(forced)return forced}
 geometry?.refresh?.();
 const context=targetContext(state,u,geometry,intel),{st}=context;
 const current=perceivedEnemyById(state,u,enemies,u.focus);
 const committed=u.exposedEngagement;
 if(committed?.until>state.time){
  const e=enemies.find(e=>e.id===committed.id);
  if(engagementAccess(state,u,e,st))return e;
 }
 if(exposedIdleUrgent(state,u)&&!u.attack&&exposedAt(state,u,u,enemies)&&!engagementAccess(state,u,current,st)){
  let alternate=null,value=-Infinity;
  for(const e of localTargetEnemies(state,u,enemies,st.range))if(engagementAccess(state,u,e,st)){
   const score=targetScoreDetails(state,u,e,enemies,context,false).total;if(score>value||score===value&&winsArenaTie(state,u,e,alternate)){alternate=e;value=score;}
  }
  if(alternate)return alternate;
 }
 let best=null,score=-Infinity;
 const old=current?targetScoreDetails(state,u,current,enemies,context,false):null;
 const accessibleAlternative=current&&!clearLine(u,current,state.arena)&&localTargetEnemies(state,u,enemies,st.range).some(e=>e!==current&&engagementAccess(state,u,e,st));
 // Taunts, utility retargets and exposed recovery always remain exhaustive.
 const workload=['intent','action'].includes(stage)&&!exposedIdleUrgent(state,u)&&!(u.exposedEngagement?.until>state.time)&&!(u.tauntedUntil>state.time)?workloadPolicy(state,u):null;
 const finalists=shortlistTargets(state,u,enemies,context,workload);
 for(const e of finalists){
  const detail=e===current?old:targetScoreDetails(state,u,e,enemies,context,false);
  let value=detail.total;
  if(accessibleAlternative&&e===current)value-=.85;
  // Frustration alone should not exchange a stalled pursuit for an equally
  // inaccessible one. A normal drafted preference can still choose it.
  if(old&&e!==current&&old.viabilityPenalty>detail.viabilityPenalty&&
     !engagementAccess(state,u,e,st)){
   const betterSight=!attackLine(u,current,state.arena,st)&&attackLine(u,e,state.arena,st);
   const closer=distance(u,e)<distance(u,current)-Math.max(18,st.range*.15)&&attackLine(u,e,state.arena,st);
   if(!betterSight&&!closer)value=Math.min(value,detail.baseTotal-old.viabilityPenalty);
  }
  if(value>score||value===score&&winsArenaTie(state,u,e,best)){score=value;best=e;}
 }
 // Routing to a target is a commitment. Small score changes should not flip
 // destinations every tick, especially while turning around solid obstacles.
 if(current&&current!==best){
  const currentScore=old.total-(accessibleAlternative?.85:0);
  const hysteresis=u.navigation?.path?.length&&engagementPenalty(state,u,current)<.8?.6:.24;
  if(score-currentScore<hysteresis)return current;
 }
 return best;
}

// Deterministic target deliberation cadence. Default policy is set by tick.
// Per-stage offsets distribute work; live eligibility and emergency reactions
// remain on every engine tick. A utility retarget always fully evaluates.
export function shouldRefreshTarget(state,u,enemies,stage,current){
 const policy=state.decisionCadence;let interval=policy?.targetTicks;
 if(!Number.isInteger(interval)||interval<2||interval>30||policy.owners&&!policy.owners.includes(u.owner)||!['intent','action'].includes(stage))return true;
 if(!current||current.hp<=0||current.owner===u.owner||current.stasisUntil>state.time||u.tauntedUntil>state.time||u.exposedEngagement?.until>state.time||exposedIdleUrgent(state,u))return true;
 const adaptive=workloadPolicy(state,u);
 if(adaptive){
  const quiet=quietApproach(state,u,current,stats(u),enemies,0,adaptive);
  const last=u.workloadTargetFrames?.[stage];
  if(quiet){interval=Math.max(interval,adaptive.travelTargetTicks);workloadCount(state,'quietTargetChecks');}
  else if(adaptive.denseIntentTicks&&stage==='intent'&&current&&!(u.engagementViability?.[current.id]?.value>=.45)&&!u.attack&&u.revisedMobilityAt!==state.time){
   interval=Math.max(interval,adaptive.denseIntentTicks);workloadCount(state,'denseIntentChecks');
  }
  if(last&&last.quiet&&!quiet){workloadCount(state,'targetWakeups');return true;}
  if(!last||state.tick-last.tick>=interval)return true;
 }
 const offset=stage==='action'?Math.floor(interval/2):0;
 if(((state.tick+u.id+offset)%interval+interval)%interval===0)return true;
 // Do not defer a legal attack merely to keep a stale inaccessible target.
 const st=stats(u);
 if(!u.attack&&u.cd<=0&&!engagementAccess(state,u,current,st)&&localTargetEnemies(state,u,enemies,st.range).some(e=>e!==current&&engagementAccess(state,u,e,st)))return true;
 return false;
}

export function chooseTarget(state,u,enemies,stage='direct',geometry,intel){
 const p=activeTickProfile;if(!p)return chooseTargetCore(state,u,enemies,stage,geometry,intel);
 p.count('targetCalls');const start=p.now();
 try{return chooseTargetCore(state,u,enemies,stage,geometry,intel);}finally{p.add('target',start);}
}
function chooseTargetCore(state,u,enemies,stage,geometry,intel){
 if(stage==='intent'){observeExposedIdle(state,u,enemies);observeEngagement(state,u,enemies);}
 const current=perceivedEnemyById(state,u,enemies,u.focus);
 const committed=committedAttackTarget(state,u,enemies,stage,current);
 const refresh=!committed&&shouldRefreshTarget(state,u,enemies,stage,current);
 const ranked=committed||(refresh?selectTarget(state,u,enemies,geometry,stage,intel):current);
 const selected=attackOpportunityTarget(state,u,ranked,enemies,stage);
 const workload=workloadPolicy(state,u);
 if(refresh&&workload&&['intent','action'].includes(stage)){
  const frames=u.workloadTargetFrames||={};
  frames[stage]={tick:state.tick,quiet:quietApproach(state,u,selected,stats(u),enemies,0,workload)};
 }
 if(state.decisionCadence?.targetTicks>1&&(!state.decisionCadence.owners||state.decisionCadence.owners.includes(u.owner))&&['intent','action'].includes(stage)){
  const counters=state.decisionCadenceCounts||={full:0,retained:0};
  counters[refresh?'full':'retained']++;
 }
 if(stage==='action'&&selected&&opportunitiesEnabled(state,u,'target')&&state.moduleTelemetry&&state.time>=(u.opportunitySampleAt||0)){
  u.opportunitySampleAt=state.time+.3;
  const info=opportunityTargetBonus(state,u,selected,stats(u),enemies);
  for(const [key,value] of Object.entries(info.values))if(value>0)measure(state,u,'opportunity','recognized:'+key);
 }
 if(stage==='intent'&&current&&selected&&current!==selected&&exposedIdleUrgent(state,u)&&engagementAccess(state,u,selected)&&!(u.tauntedUntil>state.time)){
  u.exposedEngagement={id:selected.id,until:state.time+.65};u.exposedRetargets=(u.exposedRetargets||0)+1;
 }
 // Count only preference changes where the viability adjustment changes
 // the selected-vs-current ordering; no forced target override is involved.
 let recovery=false;
 if(stage==='intent'&&current&&selected&&current!==selected&&!(u.tauntedUntil>state.time)){
  const old=targetScoreDetails(state,u,current,enemies),next=targetScoreDetails(state,u,selected,enemies);
  const rawHysteresis=u.navigation?.path?.length?.6:.24;
  recovery=old.viabilityPenalty>next.viabilityPenalty&&next.baseTotal-old.baseTotal<rawHysteresis;
  if(recovery)u.engagementRecoveries=(u.engagementRecoveries||0)+1;
 }
 if(!state.decisionAudit)return selected;
 const audit=state.decisionAudit,rows=audit.units||=(Object.create(null));
 const row=rows[u.id]||={type:u.type,owner:u.owner,targets:[],moves:[],counts:{}};
 const c=row.counts;
 c[stage+'Calls']=(c[stage+'Calls']||0)+1;
 if(stage==='intent')row.intentTarget=selected?.id??null;
 if(stage==='action'){
  const id=selected?.id??null;
  if(row.intentTarget!==id)c.intentActionDisagreements=(c.intentActionDisagreements||0)+1;
  if(row.lastActionTarget!=null&&id!==row.lastActionTarget)c.actionSwitches=(c.actionSwitches||0)+1;
  row.lastActionTarget=id;
  recordReadySelection(state,u,selected,enemies,c);
 }
 if(state.tick%(audit.interval||15)===0&&row.targets.length<(audit.limit||128)){
  const ranked=enemies.map(e=>({id:e.id,...targetScoreDetails(state,u,e,enemies)})).sort((a,b)=>b.total-a.total);
  const chosen=ranked.find(e=>e.id===selected?.id);
  const alternative=ranked.find(e=>e.id!==selected?.id);
  const forced=u.tauntedUntil>state.time&&selected?.id===u.tauntedBy;
  row.targets.push({tick:state.tick,stage,focus:u.focus,chosen,alternative,
   rawBest:ranked[0]?.id??null,forced:!!forced,
   reason:forced?'taunt':committed?'attack-commit':ranked!==selected?'combat-window':recovery?'engagement-viability':chosen?.id!==ranked[0]?.id?'hysteresis':'score',
   margin:chosen&&alternative?chosen.total-alternative.total:null});
 }
 return selected;
}
