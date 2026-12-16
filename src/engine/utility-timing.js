import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Production movement utility policy and explicit historical benchmark controls.
import {ATTACK_TIMING,attackTimeScale,radiusOf} from './config.js?v=engine-360-r16';
import {routeAppraisalEnabled,needsEngagementRoute,cachedEngagementRoute,routeReachTime} from './engagement-route.js?v=engine-360-r16';
import {groundDanger,terrainUtilityClear} from './terrain-mobility.js?v=engine-360-r16';
import {distance,movementLine,projectileLine,clearLine,attackLine,clamp,segmentCircleHit} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';

export function timingMode(state,u,key){
 const a=state.mobilityTimingExperiment;
 if(!a)return 'balanced';
 if(a.id!=null&&a.id!==u.id)return 'legacy';
 const spec=a.owners?.[u.owner]??a;
 return spec.policies?.[key]??((spec.key==='all'||spec.key===key)?spec.mode:'legacy');
}
const angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
export function legalUtilityLanding(state,u,p,key){
 const r=radiusOf(u)+3;
 return p.x>=20+r&&p.x<=arenaRight(state.arena)-r&&p.y>=20+r&&p.y<=arenaBottom(state.arena)-r&&
  terrainUtilityClear(state,u,p,key)&&
  !state.units.some(a=>a!==u&&a.hp>0&&distance(a,p)<radiusOf(a)+radiusOf(u)+2&&distance(a,p)<distance(a,u)-2);
}
const access=(state,p,e,st)=>distance(p,e)<=st.range&&attackLine(p,e,state.arena,st);
function forecast(state,e,seconds){
 const es=stats(e),dir=e.intent||{x:0,y:0},r=es.radius+3;
 const p={x:clamp(e.x+dir.x*es.speed*seconds,20+r,arenaRight(state.arena)-r),y:clamp(e.y+dir.y*es.speed*seconds,20+r,arenaBottom(state.arena)-r)};
 return movementLine(e,p,state.arena,r)?p:e;
}
function reachTime(state,p,e,st){
 const d=distance(p,e);
 return Math.max(0,d-st.range)/Math.max(1,st.speed)+(attackLine(p,e,state.arena,st)?0:.65);
}
export function pressure(state,u,p,st,enemies){
 return enemies.reduce((n,e)=>{
  const es=stats(e),q=forecast(state,e,.38);
  const threat=v=>attackLine(v,p,state.arena,es)?clamp((es.range+es.radius+18-distance(v,p))/42,0,1):0;
  const readiness=e.attack?.phase==='windup'?1:clamp(1-Math.max(0,e.cd||0)/Math.max(.2,es.rate),.15,1);
  return n+Math.max(threat(e)*.85,threat(q))*readiness*Math.max(1,es.damage-st.defense)/Math.max(15,u.hp)*(e.focus===u.id?1:.65);
 },0);
}
function rear(p,e){
 const a=Math.atan2(p.y-e.y,p.x-e.x);
 return clamp((angleDiff(a,e.facing||0)-Math.PI*.5)/(Math.PI*.5),0,1);
}
// The ordinary walk reference includes the attack cooldown window. A burst
// that only arrives a frame earlier, while the target is already approaching,
// has little value unless it also improves safety or useful attack geometry.
export function evaluateUtilityWindow(state,u,target,st,enemies,key,p,{mode='window',positionGain=0,ally=null,aggressor=null}={}){
 if(!legalUtilityLanding(state,u,p,key))return {accepted:false,reason:'landing'};
 const patient=mode==='patient'||mode==='balanced',horizon=.35;
 const t=key==='intercept'&&aggressor?aggressor:target;
 const future=forecast(state,t,horizon);
 const cooldown=Math.max(0,u.cd||0);
 const routed=mode==='balanced'&&routeAppraisalEnabled(state)&&(needsEngagementRoute(state,u,t,st)||needsEngagementRoute(state,u,t,st,p));
 const reference=routed?cachedEngagementRoute(state,u,t,st):null;
 const beforeTime=routed?routeReachTime(state,u,u,t,st,reference):reachTime(state,u,future,st);
 const afterTime=routed?routeReachTime(state,u,p,t,st,reference):reachTime(state,p,future,st);
 if(routed&&(!Number.isFinite(afterTime)||!Number.isFinite(beforeTime)))return {accepted:false,reason:'unreachable'};
 if(mode==='balanced'&&routeAppraisalEnabled(state)&&groundDanger(state,u,p,.8)>Math.max(groundDanger(state,u,u,.8)*.5,u.hp*.06,1))return {accepted:false,reason:'harmful landing'};
 const saved=Math.max(cooldown,beforeTime)-Math.max(cooldown,afterTime);
 const beforeAccess=enemies.some(e=>access(state,u,e,st)),afterAccess=enemies.some(e=>access(state,p,e,st));
 const before=pressure(state,u,u,st,enemies),after=pressure(state,u,p,st,enemies),relief=before-after;
 const newAccess=!beforeAccess&&afterAccess;
 const lostAccess=beforeAccess&&!afterAccess;
 const actionable=newAccess&&cooldown<=(patient?.22:.40);
 const reentry=Math.max(0,afterTime-cooldown);
 const reentryCost=Math.max(0,reentry-Math.max(0,beforeTime-cooldown));
 const finish=access(state,u,target,st)&&target.hp<=Math.max(1,st.damage-stats(target).defense)&&cooldown<.22;
 const safe=after-before<(patient?.035:.075);
 const gain=positionGain;
 let accepted=false,reason='wait',support=0;
 if(key==='dash'){
  accepted=safe&&(actionable||saved>(patient?.30:.13))&&
    (!lostAccess||saved>.28)&&(!finish||newAccess)&&gain>-(routed&&saved>.45?.45:patient?.10:.45);
  if(accepted)reason='engagement';
 }else if(key==='backstep'){
  accepted=relief>(patient?.065:.030)&&reentryCost<(patient?.15:.30)&&
    !(finish&&relief<.20)&&(!lostAccess||reentry<.22||before>.20);
  if(accepted)reason='pressure';
 }else if(key==='flank'){
  const rearGain=rear(p,t)-rear(u,t);
  const geometry=rearGain>(patient?.35:.18)&&afterAccess&&(!lostAccess)&&
   (cooldown<.50||access(state,p,future,st));
  accepted=safe&&(!lostAccess||relief>.10)&&!finish&&
   (actionable||saved>(patient?.30:.18)||geometry||relief>(patient?.085:.055)&&gain>.03);
  if(accepted)reason=geometry?'angle':'position';
 }else if(key==='intercept'&&ally&&aggressor){
  const es=stats(aggressor),ap=forecast(state,aggressor,horizon);
  const danger=aggressor.focus===ally.id&&
   (distance(aggressor,ally)<=es.range+25||distance(ap,ally)<=es.range+15)&&attackLine(aggressor,ally,state.arena,es);
  const progress=routed?(beforeTime-afterTime)*st.speed:distance(u,aggressor)-distance(p,aggressor);
  const allyRisk=Math.max(1,es.damage-stats(ally).defense)/Math.max(15,ally.hp);
  support=danger?Math.min(.4,allyRisk*Math.max(0,progress)/Math.max(20,es.speed*.35)):0;
  accepted=danger&&safe&&progress>10&&
   (access(state,p,aggressor,st)&&!access(state,u,aggressor,st)||saved>(patient?.32:.16)||support>(patient?.13:.07))&&
   !(finish&&support<.20);
  if(accepted)reason='ally danger';
 }
 const priority=gain+Math.max(0,saved)*.45+relief*2+support+(newAccess?.15:0)-reentryCost*.25;
 return {accepted,reason,priority,saved,relief,newAccess,lostAccess,reentryCost,routed};
}

function shotThreat(state,u,st,p,shot,horizon,evade=0){
 if(shot.owner===u.owner||shot.speed<=0||shot.remaining<=0)return 0;
 const duration=Math.min(horizon,shot.remaining/shot.speed);
 const end={x:shot.x+shot.vx*shot.speed*duration,y:shot.y+shot.vy*shot.speed*duration};
 const hit=segmentCircleHit(shot,end,p,radiusOf(u)+(shot.radius||3));
 if(hit===null||hit*duration<=evade&&evade>0)return 0;
 const impact={x:shot.x+(end.x-shot.x)*hit,y:shot.y+(end.y-shot.y)*hit};
 return projectileLine(shot,impact,state.arena,shot.radius||3)?(shot.utility==='hook'?12:Math.max(1,shot.damage-st.defense)):0;
}
function meleeThreat(state,u,st,p,e,horizon,evade=0){
 if(e.hp<=0||e.owner===u.owner||e.type==='ranged'||e.attack?.phase!=='windup'||!e.attack.locked)return 0;
 const timing=ATTACK_TIMING[e.type];
 const release=Math.max(0,timing.windup*attackTimeScale(e)/(1+.176470588*(e.chassis.mods.velocity||0))-(e.attack.elapsed||0));
 if(release>horizon||evade>0&&release<=evade)return 0;
 const es=stats(e),d=distance(e,p);
 if(d>es.range+es.area*9+radiusOf(u)||!clearLine(e,p,state.arena))return 0;
 const bearing=Math.atan2(p.y-e.y,p.x-e.x);
 const arc=(timing.arc+es.area*12)*Math.PI/360+Math.asin(Math.min(.98,radiusOf(u)/Math.max(1,d)));
 const lanes=Math.min(9,Math.max(1,es.projectiles));
 for(let i=0;i<lanes;i++){
  const a=e.attack.direction+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*timing.arc*.7*Math.PI/180);
  if(angleDiff(bearing,a)<=arc)return Math.max(1,es.damage-st.defense);
 }
 return 0;
}
export function evaluateDodgeWindow(state,u,target,st,p,mode='window'){
 if(!legalUtilityLanding(state,u,p,'dodge'))return {accepted:false,reason:'landing',value:-Infinity};
 if(mode==='balanced'&&routeAppraisalEnabled(state)&&groundDanger(state,u,p,.8)>Math.max(1,groundDanger(state,u,u,.8)*.5,u.hp*.06))return {accepted:false,reason:'harmful landing',value:-Infinity};
 const patient=mode==='patient'||mode==='balanced';
 const horizon=patient?.14:.20;
 const danger=(point,evade)=>state.projectiles.reduce((n,s)=>n+shotThreat(state,u,st,point,s,horizon,evade),0)+
  state.units.reduce((n,e)=>n+meleeThreat(state,u,st,point,e,horizon,evade),0);
 const before=mode==='balanced'?forecastDamage(state,u,st,u,horizon):danger(u,0),after=mode==='balanced'?forecastDamage(state,u,st,p,.22,.13):danger(p,.13),saved=before-after;
 // A productive committed windup has opportunity cost, not a hard lock.
 const productive=u.attack?.phase==='windup'&&target&&access(state,u,target,st);
 const ownHit=productive?Math.max(1,st.damage-stats(target).defense):0;
 const finishing=productive&&target.hp<=ownHit;
 const cost=ownHit*(finishing?.9:patient?.65:.35);
 const urgent=before>=u.hp;
 const accepted=before>0&&saved>0&&(urgent||saved>Math.max(patient?3:1,cost));
 return {accepted,reason:accepted?'imminent hit':'wait',value:saved-cost,saved,cancel:productive};
}

// Actual projected hit geometry shared by reactive displacement; no invulnerability.
export function imminentUtilityDamage(state,u,st,p,horizon=.20){
 return (state.projectiles||[]).reduce((n,s)=>n+shotThreat(state,u,st,p,s,horizon),0)+state.units.reduce((n,e)=>n+meleeThreat(state,u,st,p,e,horizon),0);
}

// Package-specific cooldowns. Copies continue to halve the interval, never
// amplify distance. Keep old arms exactly reproducible.
export const BALANCED_COOLDOWNS=Object.freeze({dash:5,dodge:5,backstep:5.5,flank:6,intercept:5});
export function timingCooldown(key,base,mode){return mode==='balanced'?(BALANCED_COOLDOWNS[key]??base):base;}
export function legalBalancedLanding(state,u,p,key){
 if(!legalUtilityLanding(state,u,p,key))return false;
 return !state.units.some(a=>{
  if(a===u||a.hp<=0)return false;
  const r=radiusOf(u)+radiusOf(a)+2,old=distance(u,a),next=distance(p,a);
  if(next<r)return true;
  return old>=r&&segmentCircleHit(u,p,a,r)!==null;
 });
}
// Multiple lanes from a single volley can only hit one fighter once.
function forecastDamage(state,u,st,p,horizon,evade=0){
 const volleys=new Map();
 for(const shot of state.projectiles||[]){
  if(shot.volley?.hitIds?.has(u.id)||shot.hitIds?.has(u.id))continue;
  const hit=shotThreat(state,u,st,p,shot,horizon,evade);
  if(hit>0){const key=shot.volley||shot;volleys.set(key,Math.max(volleys.get(key)||0,hit));}
 }
 return [...volleys.values()].reduce((n,v)=>n+v,0)+state.units.reduce((n,e)=>n+meleeThreat(state,u,st,p,e,horizon,evade),0);
}
export function balancedThreat(state,u,st,p,horizon=.20){return forecastDamage(state,u,st,p,horizon);}
export function urgentThreatSource(state,u,st,horizon=.20){
 const shot=(state.projectiles||[]).filter(s=>!s.volley?.hitIds?.has(u.id)&&!s.hitIds?.has(u.id)&&shotThreat(state,u,st,u,s,horizon)>0).sort((a,b)=>distance(a,u)/Math.max(1,a.speed)-distance(b,u)/Math.max(1,b.speed)||a.id-b.id)[0];
 if(shot)return {shot,source:shot};
 const source=state.units.filter(e=>meleeThreat(state,u,st,u,e,horizon)>0).sort((a,b)=>distance(a,u)-distance(b,u)||a.id-b.id)[0];
 return source?{source}:null;
}
