import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {ATTACK_TIMING,attackTimeScale,PROJECTILE_SPEED} from './config.js?v=engine-360-r16';
import {forecastWalk} from './terrain-route.js?v=engine-360-r16';
import {engagementRoute} from './engagement-route.js?v=engine-360-r16';
import {balancedThreat} from './utility-timing.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {usable,locked,refinedObjectives} from './objective-policy.js?v=engine-360-r16';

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
const coverEnabled=s=>s.coverReentry!==false;
export const refinedCover=s=>coverEnabled(s)&&s.coverReentryPolicy!=='initial';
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
