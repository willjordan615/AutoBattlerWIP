// High-level objective arbitration, preserving policy and recovery interfaces.
import {keepGroundRoute,tradeThroughPatch} from './ground-commitment.js?v=engine-360-r16';
import {localTargetEnemies} from './target-neighborhood.js?v=engine-360-r16';
import {distance,attackLine,clamp} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {chooseTerrainGoal} from './terrain-tactics.js?v=engine-360-r16';
import {cooperativeEngagement,holdingOpportunity} from './positioning.js?v=engine-360-r16';
import {engagementPenalty} from './targeting.js?v=engine-360-r16';
import {terrainAt} from './terrain.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {forecastWalk} from './terrain-route.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {objectiveCompetence} from './tactical-appraisal.js?v=engine-360-r16';
import {tacticalProfileProposals,profileObjectiveEnded} from './tactical-profiles.js?v=engine-360-r16';
import {terrainTeamworkEnabled,hazardPosition,wakeTeamProposal,rallyTravelProposal,teamTerrainEnded} from './terrain-decisions.js?v=engine-360-r16';
import {opportunityProposals,opportunityEnded} from './opportunity-recognition.js?v=engine-360-r16';
import {groundCastProposal} from './ground-cast.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {unifiedObjectives,weights,usable,locked,same,refinedObjectives,objectiveKey} from './objective-policy.js?v=engine-360-r16';
import {coverReentry,refinedCover} from './objective-cover-reentry.js?v=engine-360-r16';
import {optionalRecovery,recoveryOverlapCost,recoveryAppraisal} from './objective-recovery.js?v=engine-360-r16';
export {unifiedObjectives,refinedObjectives} from './objective-policy.js?v=engine-360-r16';
export {coverReentry} from './objective-cover-reentry.js?v=engine-360-r16';
export {optionalRecovery,recoveryOverlapCost,recoveryAppraisal} from './objective-recovery.js?v=engine-360-r16';
export {objectiveCompetence} from './tactical-appraisal.js?v=engine-360-r16';

function updateObjectiveMemory(state,u,previous,skill){
 const memory=u.objectiveMemory||={entries:{},watch:null};
 for(const [key,e] of Object.entries(memory.entries))if(e.until<=state.time)delete memory.entries[key];
 const old=memory.watch;
 if(!previous||previous.locked||!['recover','support','engage'].includes(previous.kind)){
  memory.watch=null;return memory.entries;
 }
 const key=objectiveKey(previous),p=previous.point||state.units.find(e=>e.id===previous.targetId&&e.hp>0);
 if(!p){memory.watch=null;return memory.entries;}
 const gap=distance(u,p),attacks=u.combatStats?.attacks||0;
 if(!old||old.key!==key||distance(old.point,p)>36){
  memory.watch={key,point:{x:p.x,y:p.y},gap,hp:u.hp,attacks,time:state.time};return memory.entries;
 }
 const elapsed=state.time-old.time;
 if(elapsed<1.0-skill.adaptation*.6)return memory.entries;
 const progress=gap<old.gap-5||u.hp>old.hp+2||attacks>old.attacks;
 const stationary=gap>=old.gap-2&&u.hp<=old.hp+.5&&attacks===old.attacks;
 // Healing and useful attack positions are not failed movement.
 const useful=previous.kind==='recover'&&gap<6&&previous.terrain?.kind==='heal'||previous.kind==='engage'&&gap<=stats(u).range&&attackLine(u,p,state.arena,stats(u));
 if(progress||useful)delete memory.entries[key];
 else if(stationary){
  const prior=memory.entries[key]?.penalty||0;
  memory.entries[key]={penalty:Math.min(.9,prior+.22+skill.adaptation*.7),until:state.time+2.5+skill.adaptation};
  measure(state,u,'objective','failedApproaches');
 }
 memory.watch={key,point:{x:p.x,y:p.y},gap,hp:u.hp,attacks,time:state.time};
 return memory.entries;
}
// Score the predicted damage of a reachable destination, rather than the
// geometric distance alone. Keep this bounded to the existing candidate set.
function riskAdjusted(state,u,p,skill,w){
 if(!p.point||['ground-cast','hazard-position','wake-follow','wake-wait','hazard-hold','rally-wait'].includes(p.kind)||p.kind==='travel'||p.kind==='escape'||!state.arena.terrain?.length&&!state.zones?.some(z=>!z.slow&&z.owner!==u.owner))return p;
 const r=radiusOf(u)+3,arena=state.arena;
 const path=p.terrain?.path|| (physicalLineClear(u,p.point,arena,r,true)?[p.point]:navigationPath(u,p.point,arena,r));
 if(!path)return {...p,score:-Infinity};
 const forecast=forecastWalk(state,u,path);
 if(!Number.isFinite(forecast.damage)||forecast.damage>=u.hp*.85)return {...p,score:-Infinity};
 const risk=(forecast.damage+groundDanger(state,u,p.point,1))/Math.max(10,u.hp);
 return {...p,score:p.score-Math.min(2,risk*(1.7+.4*w.safety+skill.recovery)),forecastDamage:forecast.damage};
}
// Proposal utility units are dimensionless and explicit: HP at risk,
// engagement access, travel time, and team value. No module/stat mutations.
export function objectiveProposals(state,u,target,st,enemies,goal=null){
 const proposals=[],w=weights(u),skill=objectiveCompetence(u),refined=refinedObjectives(state),missing=clamp(1-u.hp/Math.max(1,u.maxHp),0,1);
 let access=false,finishing=false;
 for(const e of localTargetEnemies(state,u,enemies,st.range))if(usable(state,u,e,st)){
  access=true;
  if(u.cd<=.15&&e.hp<=Math.max(1,st.damage-stats(e).defense)){finishing=true;break;}
  if(!(u.cd<=.15))break;
 }
 if(target){
  const frustration=engagementPenalty(state,u,target,st);
  const hold=holdingOpportunity(state,u,target,st,enemies);
  proposals.push({kind:'engage',targetId:target.id,score:1.15+.12*w.distance+(access?.9+skill.opportunity:0)+(u.cd<=.15&&access?.5:0)+(finishing?1.8:0)+Math.min(.5,hold)-Math.min(.8,frustration*(.25+skill.adaptation))});
 }
 if(goal)proposals.push({kind:'travel',point:goal,score:target?.55:1});
 if(locked(state,u))return [{kind:target?'engage':'hold',targetId:target?.id,score:100,locked:true}];
 // Existing terrain candidate generator already checks route legality and
 // projected harm. With no opponents, allow healing and environmental escape.
 const prior=u.terrainGoal;
 const rejoin=coverReentry(state,u,st,enemies);
 if(rejoin)proposals.push(rejoin);
 const terrain=chooseTerrainGoal(state,u,target,st,enemies,{allowUnopposed:true});
 if(terrain&&!(rejoin&&['cover','regroup'].includes(terrain.kind))){
  const escape=terrain.kind==='escape';
  const score=escape?1.5+terrain.value/16+missing*1.4:
   .35+terrain.value/14+missing*.8+w.safety*.16+skill.recovery*missing;
  // A mandatory ground crossing should not cause endless escape/re-entry.
  // With no threats and healthy HP, ordinary route forecasting can handle it.
  if(!escape||target||!goal)proposals.push({kind:escape?'escape':'recover',point:terrain.point,terrain,score});
 }
 if(prior&&!(rejoin&&prior.kind==='cover')&&prior.kind!=='escape'&&prior.commitUntil>state.time&&missing>.25&&(!prior.arrived||prior.holdUntil>state.time)&&
   !terrainAt(state.arena,prior.point,state.time+.5).some(z=>z.lethal||z.damagePerSecond)){
  if(!terrain||terrain.kind!=='escape')proposals.push({kind:'recover',point:prior.point,terrain:prior,score:.9+prior.value/14+missing*.8+w.safety*.16});
 }
 if(target&&!access){
  const support=cooperativeEngagement(state,u,st,enemies);
  if(support)proposals.push({kind:'support',allyId:support.allyId,targetId:support.enemyId,point:support.point,support,score:.65+Math.max(0,support.score)*.35+w.protection*.18+skill.cooperation});
 }
 const cast=groundCastProposal(state,u,st,enemies);
 if(cast)proposals.push(cast);
 const hazard=hazardPosition(state,u,target,st,enemies,goal);
 if(hazard)proposals.push(hazard);
 const teamwork=wakeTeamProposal(state,u,st,enemies,goal||target);
 if(teamwork)proposals.push(teamwork);
 const rally=rallyTravelProposal(state,u,st,enemies,goal);
 if(rally)proposals.push(rally);
 proposals.push(...opportunityProposals(state,u,target,st,enemies,goal));
 proposals.push(...tacticalProfileProposals(state,u,st,enemies).filter(p=>!(refinedCover(state)&&rejoin&&p.kind==='recuperate')));
 if(!proposals.length)proposals.push({kind:'hold',score:0});
 if(!refined)return proposals;
 const ranked=proposals.map(p=>riskAdjusted(state,u,p,skill,w)).filter(p=>Number.isFinite(p.score)).map(p=>recoveryAppraisal(state,u,st,enemies,p,target)).map(p=>{const cost=recoveryOverlapCost(state,u,st,enemies,p);return cost?{...p,score:p.score-cost,recoveryOverlapCost:cost}:p;});
 return ranked.length?ranked:[{kind:'hold',score:0}];
}
export function selectObjective(state,u,target,st,enemies,goal=null){
 if(!unifiedObjectives(state))return null;
 const previous=u.objectivePlan;
 const hasTarget=!!target,previousTarget=previous?.contextTarget??null;
 const contextChanged=previousTarget!==(target?.id??null)||!!previous?.contextGoal!==!!goal||
  (goal&&previous?.contextGoal&&distance(goal,previous.contextGoal)>12);
 const committed=!!locked(state,u);
 if((previous?.evaluatedAt===state.time||previous?.crossingCheckedAt===state.time)&&!contextChanged&&committed===!!previous.locked)return previous;
 const ground=terrainTeamworkEnabled(state)&&!committed;
 const harm=ground&&(hasTarget||goal)?groundDanger(state,u,u,1):0;
 const leaving=previous?.kind==='hazard-position'||previous?.kind==='escape';
 const trading=harm>=1&&tradeThroughPatch(state,u,target,st);
 if(ground&&previous&&!previous.locked&&!contextChanged&&!trading&&
    (leaving||harm>=1)&&keepGroundRoute(state,u,previous,target,st,harm)){
  // Target selection and movement can request the same decision this tick.
  previous.crossingCheckedAt=state.time;
  return previous;
 }
 const staleSupport=previous?.kind==='support'&&!state.units.some(a=>a.id===previous.allyId&&a.hp>0&&a.owner===u.owner);
 const safe=previous?.point&&!['travel','support'].includes(previous.kind)?!terrainAt(state.arena,previous.point,state.time+.5).some(z=>z.lethal||z.damagePerSecond):true;
 const urgentGround=ground&&(leaving||harm>=1&&!trading);
 const teamChoice=['ground-cast','rejoin','wake-wait','wake-follow','hazard-position','hazard-hold','rally-wait','utility-bait','benefit-position'].includes(previous?.kind);
 const teamRefresh=teamChoice&&(state.time-previous.evaluatedAt>=.12||groundDanger(state,u,previous.point||u,1)>=1&&previous.kind!=='wake-follow');
 const readyAttack=hasTarget&&u.cd<=.15&&localTargetEnemies(state,u,enemies,st.range).some(e=>usable(state,u,e,st));
 if(previous&&!urgentGround&&!teamRefresh&&previous.until>state.time&&!contextChanged&&!staleSupport&&safe&&committed===!!previous.locked&&!['recuperate','observe'].includes(previous.kind)&&!(readyAttack&&previous.kind!=='engage'&&previous.kind!=='escape'))return previous;
 const proposals=objectiveProposals(state,u,target,st,enemies,goal);
 const memory=refinedObjectives(state)?updateObjectiveMemory(state,u,previous,objectiveCompetence(u)):{};
 // Hysteresis gives a useful choice time to work, but never keeps invalid
 // objectives alive. Emergency escape and action commitments remain urgent.
 let best=null;
 for(const p of proposals){
  const penalty=!p.locked&&!['escape','travel','hold'].includes(p.kind)?memory[objectiveKey(p)]?.penalty||0:0;
  const rank=p.score-penalty+(same(previous,p)&&!p.locked?.18:0);
  if(!best||rank>best.rank)best={...p,rank};
 }
 const plan={...best,evaluatedAt:state.time,until:state.time+.30-objectiveCompetence(u).adaptation*.25,contextTarget:target?.id??null,contextGoal:goal?{x:goal.x,y:goal.y}:null};
 profileObjectiveEnded(state,u,previous,plan);
 teamTerrainEnded(state,u,previous,plan);
 opportunityEnded(state,u,previous,plan);
 if(plan.kind==='rejoin'&&previous?.kind!=='rejoin'){measure(state,u,'objective','coverReentry');if(plan.closing)measure(state,u,'objective','teamClosingReentry');}
 if(refinedCover(state)&&plan.kind==='rejoin'&&!u.coverReentryCommit){u.coverReentryCommit={targetId:plan.targetId,allyId:plan.allyId,started:state.time,until:state.time+3.1,attacks:u.combatStats?.attacks||0,closing:plan.closing};if(plan.trade)measure(state,u,'objective','regenTeamTrade');}
 if(proposals.some(p=>p.recoveryOpportunityCost>0)&&!optionalRecovery(plan))measure(state,u,'objective','recoveryOpportunity');
 if(proposals.some(p=>p.recoveryOverlapCost>0)&&!optionalRecovery(plan))measure(state,u,'objective','coordinatedRecovery');
 if(!same(previous,plan))measure(state,u,'objective','switches');
 measure(state,u,'objective','evaluations');
 measure(state,u,'objective','selected:'+plan.kind);
 if(state.decisionAudit){
  const row=state.decisionAudit.units?.[u.id];
  if(row){const records=row.objectives||=[];if(records.length<(state.decisionAudit.limit||128))records.push({tick:state.tick,selected:plan.kind,proposals:proposals.map(p=>({kind:p.kind,score:p.score,targetId:p.targetId,allyId:p.allyId,point:p.point}))});}
 }
 u.objectivePlan=plan;
 return plan;
}
export function adoptTerrainObjective(state,u,plan){
 if(!plan?.terrain){u.terrainGoal=null;return;}
 if(u.terrainGoal===plan.terrain)return;
 if(u.terrainGoal&&u.terrainGoal.kind===plan.terrain.kind&&distance(u.terrainGoal.point,plan.terrain.point)<5&&u.terrainGoal.commitUntil>state.time&&u.terrainGoal.path.length)return;
 u.terrainGoal={...plan.terrain,path:[...plan.terrain.path],commitUntil:state.time+6,holdUntil:state.time+(plan.terrain.kind==='cover'?(u.chassis.passives.includes('regen')?2.5:.8):6)};
}
