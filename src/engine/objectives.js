// Shared high-level objective arbitration. The engine's existing attack,
// navigation, terrain and support executors retain authority over legality.
// The refined policy is the production default; explicit legacy remains for controlled comparisons.
import {distance,attackLine,clamp} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {chooseTerrainGoal} from './terrain-tactics.js?v=engine-360-r16';
import {cooperativeEngagement,holdingOpportunity} from './positioning.js?v=engine-360-r16';
import {engagementPenalty} from './targeting.js?v=engine-360-r16';
import {terrainAt} from './terrain.js?v=engine-360-r16';
import {radiusOf,ATTACK_TIMING,attackTimeScale,PROJECTILE_SPEED} from './config.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {forecastWalk} from './terrain-route.js?v=engine-360-r16';
import {engagementRoute,routeReachTime} from './engagement-route.js?v=engine-360-r16';
import {balancedThreat} from './utility-timing.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {objectiveCompetence} from './tactical-appraisal.js?v=engine-360-r16';
import {tacticalProfileProposals,profileObjectiveEnded} from './tactical-profiles.js?v=engine-360-r16';
import {terrainTeamworkEnabled,hazardPosition,wakeTeamProposal,rallyTravelProposal,teamTerrainEnded} from './terrain-decisions.js?v=engine-360-r16';
import {opportunityProposals,opportunityEnded} from './opportunity-recognition.js?v=engine-360-r16';
import {hasReasoning,capabilityPolicy} from './reasoning-capabilities.js?v=engine-360-r16';
import {groundCastProposal} from './ground-cast.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';

export const unifiedObjectives=state=>(state.objectivePolicy==='unified'||(state.objectivePolicy??'unified-v2')==='unified-v2')&&(state.aiExperiment??'production')==='production';
const weights=u=>({safety:clamp(u.chassis.weights.safety||0,0,3),protection:clamp(u.chassis.weights.protection||0,0,3),distance:clamp(u.chassis.weights.distance||0,0,3)});
export {objectiveCompetence} from './tactical-appraisal.js?v=engine-360-r16';
const usable=(state,u,target,st)=>target?.hp>0&&distance(u,target)<=st.range&&attackLine(u,target,state.arena,st);
const locked=(state,u)=>u.attack||u.tauntedUntil>state.time||u.disengageUntil>state.time||u.followthroughCommit?.until>state.time||u.ricochetStunUntil>state.time;
const same=(a,b)=>a?.kind===b?.kind&&(a?.targetId??null)===(b?.targetId??null)&&(a?.allyId??null)===(b?.allyId??null)&&(!a?.point&&!b?.point||a?.point&&b?.point&&distance(a.point,b.point)<16);
export const refinedObjectives=state=>(state.objectivePolicy??'unified-v2')==='unified-v2';
const objectiveKey=p=>p.kind+':'+(p.targetId??p.allyId??(p.point?Math.round(p.point.x/24)+','+Math.round(p.point.y/24):''));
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
// Bounded end-of-round estimate, not a guarantee of future hits. Count
// only an accessible ally's next impact and the rejoining unit's next
// impact; include remaining shield and the enemy's next attack window.
function closingWindow(state,u,ally,enemy,st,route,f,teamFraction){
 if(teamFraction>.45||state.units.some(e=>e.hp>0&&e.owner!==u.owner&&e!==enemy))return false;
 const ast=stats(ally),es=stats(enemy);
 const contact=(a,s,p,travel=0)=>{
  const windup=ATTACK_TIMING[a.type].windup*attackTimeScale(a);
  const ready=Math.max(travel,Math.max(0,a.cd||0));
  const release=a.attack?.phase==='windup'&&travel===0?Math.max(0,windup-(a.attack.elapsed||0)):ready+windup;
  return release+(s.delivery==='projectile'?distance(p,enemy)/(PROJECTILE_SPEED*(1+.25*(a.chassis.mods.velocity||0))):0);
 };
 const ownTime=contact(u,st,route.point,f.seconds),allyTime=contact(ally,ast,ally);
 const end=Math.max(ownTime,allyTime);
 if(end>2.4||Math.abs(ownTime-allyTime)>1.6||state.time+end>30)return false;
 const ownHit=Math.max(1,st.damage-es.defense),allyHit=Math.max(1,ast.damage-es.defense);
 const hp=enemy.hp+(enemy.shieldUntil>state.time+Math.min(ownTime,allyTime)?enemy.shield||0:0)+(enemy.chassis.passives.includes('regen')?2*end:0);
 if(hp>ownHit+allyHit||hp<=allyHit)return false;
 const incoming=Math.max(1,es.damage-ast.defense);
 const firstEnemy=Math.max(0,enemy.cd||0);
 // A committed enemy windup can release immediately. Assume one shot is
 // enough to remove a fragile ally rather than counting a posthumous hit.
 const first=enemy.attack?.phase==='windup'?0:firstEnemy;
 const attacksBefore=t=>Math.max(0,1+Math.floor((t-first)/Math.max(.3,es.rate)));
 const allyShield=ally.shieldUntil>state.time+allyTime?ally.shield||0:0;
 if(attacksBefore(allyTime)*incoming>=ally.hp+allyShield)return false;
 // The rejoining fighter must still be able to contribute after ground cost.
 return f.damage<u.hp*.8;
}
// A regenerating fighter should compare the health actually gained while
// waiting with the chance of losing an ally's contribution during that wait.
function recoveryTrade(state,u,ally,enemy,st,f){
 const ast=stats(ally),es=stats(enemy);
 const allyDps=Math.max(1,ast.damage-es.defense)/Math.max(.3,ast.rate);
 const enemyDps=Math.max(1,es.damage-ast.defense)/Math.max(.3,es.rate);
 const ownDps=Math.max(1,st.damage-es.defense)/Math.max(.3,st.rate);
 const enemyHP=enemy.hp+(enemy.shieldUntil>state.time?enemy.shield||0:0);
 const allyLife=ally.hp/enemyDps;
 const wait=Math.min(2.5,Math.max(.5,(u.maxHp*.72-u.hp)/2));
 // Do not interrupt useful recovery if the ally can plausibly finish alone.
 if(enemyHP/allyDps<Math.min(allyLife,wait+f.seconds))return false;
 const beforeArrival=Math.max(0,enemyHP-allyDps*f.seconds);
 const combinedTime=f.seconds+beforeArrival/(allyDps+ownDps);
 const lostAllyHP=Math.min(ally.hp,enemyDps*wait),gainedHP=Math.min(u.maxHp-u.hp,2*wait);
 return combinedTime<allyLife+.4&&enemyHP/allyDps>allyLife*.85&&lostAllyHP>gainedHP*1.5;
}
const coverEnabled=s=>s.coverReentry!==false&&(s.aiExperiment??'production')==='production';
const refinedCover=s=>coverEnabled(s)&&s.coverReentryPolicy!=='initial';
function liveCoverCommit(state,u){
 const c=u.coverReentryCommit;
 if(!c)return null;
 const target=state.units.find(e=>e.id===c.targetId&&e.hp>0);
 const ally=state.units.find(a=>a.id===c.allyId&&a.hp>0);
 if(state.time>=c.until||!target||!ally||(u.combatStats?.attacks||0)>c.attacks){
  u.coverReentryCommit=null;u.coverReentryRetryAt=state.time+.8;return null;
 }
 return c;
}
// Experimental dynamic reappraisal of an existing cover commitment. The
// initial retreat remains unchanged; a real allied engagement can reopen it.
export function coverReentry(state,u,st,enemies){
 if(!coverEnabled(state)||!refinedObjectives(state)||locked(state,u))return null;
 const old=u.objectivePlan,prior=u.terrainGoal;
 const commit=refinedCover(state)?liveCoverCommit(state,u):null;
 const continuing=!!commit||old?.kind==='rejoin'&&state.time<old.started+2.6;
 if(refinedCover(state)&&!commit&&u.coverReentryRetryAt>state.time)return null;
 if(prior?.kind!=='cover'&&!continuing)return null;
 const recovering=u.chassis.passives.includes('regen')&&u.hp/u.maxHp<.72;
 if(groundDanger(state,u,u,1)>=1)return null;
 if(!commit&&enemies.some(e=>usable(state,e,u,stats(e))&&e.focus===u.id))return null;
 if(commit&&balancedThreat(state,u,st,u,.35)>=u.hp){u.coverReentryCommit=null;u.coverReentryRetryAt=state.time+.8;return null;}
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 const team=state.units.filter(a=>a.owner===u.owner);
 const teamFraction=team.reduce((n,a)=>n+Math.max(0,a.hp),0)/Math.max(1,team.reduce((n,a)=>n+a.maxHp,0));
 let best=null;
 for(const enemy of enemies){
  const committed=commit?.targetId===enemy.id;
  if(commit&&!committed)continue;
  const ally=allies.find(a=>committed?a.id===commit.allyId:a.id===enemy.focus&&a.focus===enemy.id&&usable(state,a,enemy,stats(a))&&usable(state,enemy,a,stats(enemy)));
  if(!ally||!committed&&!ally.attack&&state.time-(ally.lastAttackAt??-100)>1.2)continue;
  // Require a real, reachable contribution before the ally is likely to fall.
  const route=engagementRoute(state,u,enemy,st);
  if(!route)continue;
  const f=forecastWalk(state,u,route.path);
  const enemyDps=Math.max(1,stats(enemy).damage-stats(ally).defense)/Math.max(.3,stats(enemy).rate);
  const allyWindow=ally.hp/enemyDps;
  if(!Number.isFinite(f.seconds)||!Number.isFinite(f.damage)||groundDanger(state,u,route.point,1)>=1)continue;
  const closing=closingWindow(state,u,ally,enemy,st,route,f,teamFraction);
  const trade=refinedCover(state)&&recovering&&recoveryTrade(state,u,ally,enemy,st,f);
  if(recovering&&!closing&&!trade&&!committed)continue;
  // Preserve ordinary individual safety until a credible team-winning
  // window exists; then tolerate limited cost, never an impossible route.
  if(!closing&&!committed&&(f.seconds>Math.min(2.2,allyWindow-.35)||f.damage>=Math.max(.5,u.hp*.15)))continue;
  if(committed&&(f.seconds>Math.max(.25,commit.until-state.time)||f.damage>=u.hp*(commit.closing?.8:.5)))continue;
  const otherThreat=enemies.some(e=>e!==enemy&&distance(e,route.point)<=stats(e).range&&attackLine(e,route.point,state.arena,stats(e))&&e.focus!==ally.id);
  if(otherThreat)continue;
  const score=3.6+Math.min(.6,(1-enemy.hp/enemy.maxHp)*.6)-f.seconds*.35+(closing?1.2:0)+(committed?1.25:0);
  if(!best||score>best.score)best={kind:'rejoin',point:route.point,targetId:enemy.id,allyId:ally.id,started:commit?.started??(continuing?old.started:state.time),closing:closing||!!commit?.closing,trade,score};
 }
 return best;
}
// Optional recovery is a shared team resource. This shared adjustment
// only discounts overlapping withdrawal when a fighter can still contribute.
// It never changes emergency escape, terrain healing, attack locks or stats.
export function optionalRecovery(p){
 return p?.kind==='recuperate'||p?.kind==='recover'&&['cover','regroup'].includes(p.terrain?.kind);
}
export function recoveryOverlapCost(state,u,st,enemies,p){
 if(state.coordinatedRecovery===false||(state.aiExperiment??'production')!=='production'||!refinedObjectives(state)||!optionalRecovery(p)||!enemies.length)return 0;
 const allies=state.units.filter(a=>a!==u&&a.owner===u.owner&&a.hp>0);
 if(!allies.length||groundDanger(state,u,u,1)>=1||balancedThreat(state,u,st,u,.5)>=u.hp*.65)return 0;
 const priority=a=>1-a.hp/Math.max(1,a.maxHp)+(a.chassis.passives.includes('regen')?.18:0);
 const withdrawing=allies.filter(a=>!a.attack&&(optionalRecovery(a.objectivePlan)||['cover','regroup'].includes(a.terrainGoal?.kind)));
 if(!withdrawing.length)return 0;
 // Prefer the more injured or better recovering ally. A small deterministic
 // tie break avoids two identical units indefinitely deferring to each other.
 const higher=withdrawing.filter(a=>priority(a)>priority(u)+.03||Math.abs(priority(a)-priority(u))<=.03&&a.id<u.id);
 if(!higher.length)return 0;
 // If all opponents are productively occupied by other factions, recovery
 // can still be mutually beneficial. Avoid imposing a one-unit cover cap.
 const independent=enemies.every(e=>enemies.some(o=>o.id===e.focus&&o.owner!==e.owner&&o.owner!==u.owner&&usable(state,e,o,stats(e))));
 if(independent)return 0;
 // Do not penalize a ranged recovery position that retains useful access.
 if(p.kind!=='recuperate'&&p.point&&enemies.some(e=>distance(p.point,e)<=st.range&&attackLine(p.point,e,state.arena,st)))return 0;
 // Check actual reachability before reducing the optional recovery score.
 let reachable=false;
 for(const e of enemies){
  const route=engagementRoute(state,u,e,st);
  if(!route)continue;
  const f=forecastWalk(state,u,route.path);
  if(f.seconds>2||f.damage>=u.hp*.2||groundDanger(state,u,route.point,1)>=1)continue;
  if(balancedThreat(state,u,st,route.point,.45)>=u.hp*.65)continue;
  reachable=true;break;
 }
 if(!reachable)return 0;
 const otherActive=allies.length-withdrawing.length;
 const survival=clamp((u.hp/u.maxHp-.12)/.35,0,1);
 return Math.min(3.5,(otherActive===0?3.2:1.2)+.4*(higher.length-1))*survival;
}
// Optional recovery trades time away from productive engagement for relief.
// Personal Safety is a preference, not a physical restriction. In particular,
// passive regeneration occurs during ordinary movement and attacks as well.
export function recoveryAppraisal(state,u,st,enemies,p,target){
 if(state.recoveryOpportunity===false||(state.aiExperiment??'production')!=='production'||!refinedObjectives(state)||!optionalRecovery(p)||!p.point||!target||!enemies.length)return p;
 if(groundDanger(state,u,u,1)>=1||balancedThreat(state,u,st,u,.5)>=u.hp*.65)return p;
 // A usable position need not surrender engagement at all.
 if(p.kind!=='recuperate'&&enemies.some(e=>distance(p.point,e)<=st.range&&attackLine(p.point,e,state.arena,st)))return p;
 const safety=clamp(u.chassis.weights.safety||0,0,3);
 const outward=p.terrain?.path?.length?p.terrain.path:physicalLineClear(u,p.point,state.arena,radiusOf(u)+3,true)?[p.point]:navigationPath(u,p.point,state.arena,radiusOf(u)+3);
 if(!outward)return p;
 const travel=forecastWalk(state,u,outward);
 const direct=routeReachTime(state,u,u,target,st);
 const returning=routeReachTime(state,u,p.point,target,st);
 if(!Number.isFinite(travel.seconds)||!Number.isFinite(direct)||!Number.isFinite(returning))return p;
 const lostTime=Math.max(0,travel.seconds+returning-direct);
 const near=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 const solo=!near.length&&state.units.filter(a=>a.hp>0&&a.owner!==u.owner).length===1;
 const regen=u.chassis.passives.includes('regen')?2:0;
 const es=stats(target);
 const ownDps=Math.max(1,st.damage-es.defense)/Math.max(.3,st.rate);
 const incomingDps=Math.max(1,es.damage-st.defense)/Math.max(.3,es.rate);
 const exposure=attackLine(target,u,state.arena,es)?clamp(1-Math.max(0,distance(u,target)-es.range)/(es.speed+1),0,1):0;
 const entryLoss=Math.max(0,incomingDps*exposure-regen)*Math.min(3,direct);
 // Static route and exchange estimates are deliberately bounded; neither
 // predicts opponent motion or guarantees a win.
 if(solo&&entryLoss>=u.hp*.75)return p;
 const survival=clamp((u.hp/u.maxHp-.08)/.24,0,1);
 const scale=.60+.40*safety;
 let cost=Math.min(2,lostTime*.5)*survival/(.75+safety*.45);
 let advantage=0;
 if(solo){
  const enemyRegen=target.chassis.passives.includes('regen')?2:0;
  const duration=target.hp/Math.max(1,ownDps-enemyRegen);
  const margin=u.hp-entryLoss-Math.max(0,incomingDps-regen)*duration;
  const remaining=Math.max(0,30-state.time);
  const canContribute=direct+Math.max(.2,u.cd||0)<remaining;
  advantage=canContribute?clamp((margin/u.maxHp+.12)*3,0,1):0;
  const cannotOvertake=(u.hp+regen*remaining)/u.maxHp<target.hp/target.maxHp;
  // Waiting can be valuable when it preserves placement, but not when
  // healing alone cannot improve the result and engagement is feasible.
  cost+=survival*(advantage*1.55+(canContribute&&cannotOvertake?.75:0))/(.75+safety*.45);
 }
 let adjustment=(p.score*(scale-1)-cost)*survival;
 let recoveryWindow=null,pressureAdvantage=null;
 if(state.recoveryOpportunityPolicy!=='initial'){
  // Compare access in both directions at the proposed recovery point.
  // A slower, short-reach opponent may allow genuine recovery; losing
  // access against an opponent with greater reach is much more expensive.
  const destination={type:u.type,chassis:u.chassis,x:p.point.x,y:p.point.y};
  const enemyArrival=routeReachTime(state,target,target,destination,es);
  const rangeGap=clamp((es.range-st.range)/100,0,1);
  const speedEdge=clamp((st.speed-es.speed)/Math.max(1,es.speed),0,1);
  const shielded=!attackLine(target,p.point,state.arena,es);
  recoveryWindow=Number.isFinite(enemyArrival)?Math.max(0,enemyArrival-travel.seconds):5;
  // The point estimate understates separation for faster movers. Credit
  // a modest additional window only if the destination breaks access.
  const safeWindow=Math.min(5,recoveryWindow+(shielded?speedEdge*2:0));
  const usefulRecovery=regen>0?clamp(safeWindow/2.5,0,1):0;
  const timePressure=solo&&30-state.time<8?clamp((8-(30-state.time))/8,0,1):0;
  pressureAdvantage=rangeGap*clamp(1-speedEdge*.5,0,1);
  // Preserve the proven policy for useful recovery against short-reach
  // opponents. The stronger correction is reserved for loss of productive
  // access, particularly when a long-reach opponent can resume pressure.
  const opportunity=solo?Math.max(pressureAdvantage,advantage*.35,timePressure*.35):.2;
  const discount=clamp(opportunity*(1-.75*usefulRecovery*(1-pressureAdvantage)),0,1);
  const preference=p.score*(scale-1)*(.25+.75*discount);
  const loss=cost*discount;
  adjustment=(preference-loss)*survival;
 }
 const score=p.score+adjustment;
 return {...p,score,recoveryOpportunityCost:p.score-score,recoveryReturnSeconds:returning,recoveryAdvantage:advantage,recoveryWindow,pressureAdvantage};
}
// Proposal utility units are dimensionless and explicit: HP at risk,
// engagement access, travel time, and team value. No module/stat mutations.
export function objectiveProposals(state,u,target,st,enemies,goal=null){
 const proposals=[],w=weights(u),skill=objectiveCompetence(u),refined=refinedObjectives(state),missing=clamp(1-u.hp/Math.max(1,u.maxHp),0,1);
 const access=enemies.some(e=>usable(state,u,e,st));
 const finishing=enemies.some(e=>usable(state,u,e,st)&&e.hp<=Math.max(1,st.damage-stats(e).defense)&&u.cd<=.15);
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
 const hazard=hazardPosition(state,u,target,st,enemies);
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
 const staleCapability=previous?.kind==='ground-cast'&&!hasReasoning(state,u,'hazardousGroundPlacement')||capabilityPolicy(state)&&(previous?.kind==='support'&&!hasReasoning(state,u,'allyAssessment')||previous?.kind==='recuperate'&&!hasReasoning(state,u,'recoveryAssessment')||['utility-bait','benefit-position'].includes(previous?.kind)&&!hasReasoning(state,u,'positionOpportunity'));
 const hasTarget=!!target,previousTarget=previous?.contextTarget??null;
 const contextChanged=previousTarget!==(target?.id??null)||!!previous?.contextGoal!==!!goal||
  (goal&&previous?.contextGoal&&distance(goal,previous.contextGoal)>12);
 const staleSupport=previous?.kind==='support'&&!state.units.some(a=>a.id===previous.allyId&&a.hp>0&&a.owner===u.owner);
 const safe=previous?.point&&!['travel','support'].includes(previous.kind)?!terrainAt(state.arena,previous.point,state.time+.5).some(z=>z.lethal||z.damagePerSecond):true;
 const committed=!!locked(state,u);
 const urgentGround=terrainTeamworkEnabled(state)&&hasTarget&&!committed&&groundDanger(state,u,u,1)>=1&&previous?.kind!=='hazard-position'&&previous?.kind!=='escape';
 const teamChoice=['ground-cast','rejoin','wake-wait','wake-follow','hazard-position','hazard-hold','rally-wait','utility-bait','benefit-position'].includes(previous?.kind);
 const teamRefresh=teamChoice&&(state.time-previous.evaluatedAt>=.12||groundDanger(state,u,previous.point||u,1)>=1&&previous.kind!=='wake-follow');
 const readyAttack=hasTarget&&u.cd<=.15&&enemies.some(e=>usable(state,u,e,st));
 if(previous?.evaluatedAt===state.time&&!staleCapability&&!contextChanged&&committed===!!previous.locked)return previous;
 if(previous&&!staleCapability&&!urgentGround&&!teamRefresh&&previous.until>state.time&&!contextChanged&&!staleSupport&&safe&&committed===!!previous.locked&&!['recuperate','observe'].includes(previous.kind)&&!(readyAttack&&previous.kind!=='engage'&&previous.kind!=='escape'))return previous;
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
