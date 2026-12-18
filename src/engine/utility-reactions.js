import {markActionPosition} from './action-position-tracking.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
import {UTILITY_MOVE_SCALE,radiusOf} from './config.js?v=engine-360-r16';
import {routeAppraisalEnabled,needsEngagementRoute} from './engagement-route.js?v=engine-360-r16';
import {terrainUtilityClear,recordTerrainTransit,unimpededTerrainSpeed} from './terrain-mobility.js?v=engine-360-r16';
import {terrainPushValue} from './terrain-tactics.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {segmentCircleHit,attackLine,distance,bound} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {utilityRechargeSeconds} from './tactical-appraisal.js?v=engine-360-r16';
import {opportunitiesEnabled,refinedOpportunities} from './opportunity-recognition.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {healthFraction} from './targeting.js?v=engine-360-r16';
import {holdingOpportunity} from './positioning.js?v=engine-360-r16';
import {timingMode,evaluateDodgeWindow,timingCooldown,legalBalancedLanding,urgentThreatSource,balancedThreat} from './utility-timing.js?v=engine-360-r16';
import {revisedMode,backstepDestination,resetUtilityRoute,resetEmergencyRoute} from './utility-revisions.js?v=engine-360-r16';

export function reactToThreat(state,u,target,st,context){
 if(u.suppressedUntil>state.time||u.stasisUntil>state.time||u.cast)return;
 const cds=u.reactionCd||(u.reactionCd={}),now=state.time,recognition=opportunitiesEnabled(state,u,'reaction');
 const ready=k=>(cds[k]||0)<=now;
 const activate=(key,duration,cooldown)=>{
  cds[key]=now+cooldown;u[key+'Until']=now+duration;measure(state,u,key,'activations');
  if(u.combatStats)u.combatStats[key]=(u.combatStats[key]||0)+1;
  state.visualEvents.push({kind:'reaction',ability:key,sourceId:u.id,x:u.x,y:u.y,owner:u.owner});
 };
 // Emergency defense has priority. Dodge is displacement away from the actual
 // incoming projectile direction, not a generic target-relative sidestep.
 const dodgeMode=timingMode(state,u,'dodge');
 const urgent=dodgeMode==='balanced'&&u.chassis.passives.includes('dodge')&&ready('dodge')?urgentThreatSource(state,u,st,.14):null;
 if(dodgeMode!=='off'&&u.chassis.passives.includes('dodge')&&ready('dodge')&&(dodgeMode==='balanced'?urgent:context.shots.length||context.melee.length)){
  const imminent=context.shots.filter(x=>x.when<=.20);
  const threat=dodgeMode==='balanced'?urgent.source:imminent[0]?.shot||(!context.shots.length?context.melee[0]:null);
  if(threat){
   const heading=(dodgeMode==='balanced'?urgent.shot:imminent.length)?{x:threat.vx,y:threat.vy}:
    {x:(u.x-threat.x)/Math.max(1,distance(u,threat)),y:(u.y-threat.y)/Math.max(1,distance(u,threat))};
   const travel=unimpededTerrainSpeed(u,st.speed)*.4*.85*UTILITY_MOVE_SCALE,r=radiusOf(u)+3;
   const candidates=[1,-1].flatMap(sign=>(dodgeMode==='balanced'&&routeAppraisalEnabled(state)&&terrainLayer(state.arena,'voluntary').length?[[1,0],[.75,0],[.6,.45],[.6,-.45],[.45,0]]:(dodgeMode==='balanced'?[[1,0],[.75,0]]:[[1,0]])).map(([fraction,offset])=>{
    const a=Math.atan2(heading.x*sign,-heading.y*sign)+offset;
    const p=offset===0?{x:u.x-heading.y*sign*travel*fraction,y:u.y+heading.x*sign*travel*fraction}:{x:u.x+Math.cos(a)*travel*fraction,y:u.y+Math.sin(a)*travel*fraction};
    const valid=p.x>=20+r&&p.x<=arenaRight(state.arena)-r&&p.y>=20+r&&p.y<=arenaBottom(state.arena)-r&&
     terrainUtilityClear(state,u,p,'dodge');
    if(!valid||dodgeMode==='balanced'&&!legalBalancedLanding(state,u,p,'dodge'))return {valid:false,score:-Infinity};
    const projectileRisk=context.shots.filter(({shot})=>{
     const horizon=Math.min(.26,shot.remaining/Math.max(1,shot.speed));
     const end={x:shot.x+shot.vx*shot.speed*horizon,y:shot.y+shot.vy*shot.speed*horizon};
     return segmentCircleHit(shot,end,p,radiusOf(u)+(shot.radius||3))!==null;
    }).length;
    const meleeRisk=context.melee.filter(e=>distance(e,p)<stats(e).range+radiusOf(u)+2).length;
    // Prefer a genuine escape from the path; don't roll sideways into another attacker.
    return {p,valid:true,score:-projectileRisk*10-meleeRisk*3+
     (context.melee.length?Math.min(...context.melee.map(e=>distance(e,p)))*.008:0)};
   })).sort((a,b)=>b.score-a.score);
   const assessed=dodgeMode==='legacy'?null:candidates.filter(c=>c.valid).map(c=>({...c,timing:evaluateDodgeWindow(state,u,target,st,c.p,dodgeMode)})).filter(c=>c.timing.accepted).sort((a,b)=>b.timing.value-a.timing.value||b.score-a.score);
   const safest=assessed?assessed[0]:candidates[0];
   // Even a partial lateral roll is worthwhile when its brief invulnerability
   // covers a shot arriving before the fighter can clear the whole collision radius.
   const pathImproved=imminent.length?safest?.score>=-imminent.length*10:
    safest?.score> -context.melee.length*3+.1;
   if(safest?.valid&&(assessed?safest.timing.accepted:pathImproved)){
    measure(state,u,'dodge','activations');
    if(u.attack?.phase==='windup')measure(state,u,'dodge','cancelledWindups');
    if(safest.timing)measure(state,u,'dodge','predictedDamageAvoided',safest.timing.saved);
    // Evasion sacrifices an uncommitted attack windup, never grants an instant retry.
    if(u.attack?.phase==='windup'){u.attack=null;u.cd=Math.max(u.cd,.18)}
    const old={x:u.x,y:u.y};u.x=safest.p.x;u.y=safest.p.y;bound(u,state.arena);recordTerrainTransit(state,u,old,'dodge');
    // Covers the roll frame but cannot substitute for an unsafe landing point.
    measure(state,u,'dodge','distance',distance(old,u));
    u.evadingUntil=now+.13;
    cds.dodge=now+utilityRechargeSeconds(timingCooldown('dodge',5,dodgeMode),u,'dodge');
    if(dodgeMode==='balanced')resetEmergencyRoute(state,u,'dodge');
    u.combatStats&&(u.combatStats.dodges++);
    state.visualEvents.push({kind:'mobility',ability:'dodge',sourceId:u.id,owner:u.owner,type:u.type,x:old.x,y:old.y,toX:u.x,toY:u.y});
   }
  }
 }
 const backstepMode=timingMode(state,u,'backstep');
 if(revisedMode(backstepMode)&&st.backstep&&(u.mobilityCd?.backstep||0)<=now){
  const escape=backstepDestination(state,u,target,st,context,backstepMode);
  if(escape){
   const old={x:u.x,y:u.y};u.x=escape.p.x;u.y=escape.p.y;bound(u,state.arena);recordTerrainTransit(state,u,old,'backstep');
   if(escape.cancel){u.attack=null;u.cd=Math.max(u.cd,.18);measure(state,u,'backstep','cancelledWindups');}
   (u.mobilityCd||={}).backstep=now+utilityRechargeSeconds(timingCooldown('backstep',4.5,backstepMode),u,'backstep');
   if(backstepMode==='balanced')resetEmergencyRoute(state,u,'backstep');else resetUtilityRoute(state,u,'backstep');measure(state,u,'backstep','activations');measure(state,u,'backstep','distance',distance(old,u));measure(state,u,'backstep','predictedDamageAvoided',escape.saved);
   state.visualEvents.push({kind:'mobility',ability:'backstep',owner:u.owner,type:u.type,id:u.id,x:old.x,y:old.y,toX:u.x,toY:u.y});
  }
 }
 // Re-evaluate after any displacement: do not spend defensive cooldowns on
 // the stale position we just left, or on rivals engaged elsewhere.
 const refined=recognition&&refinedOpportunities(state);
 const passiveReady=k=>u.chassis.passives.includes(k)&&ready(k);
 const bulwark=passiveReady('bulwark')&&(!recognition||u.evadingUntil<=now);
 const anchor=passiveReady('anchor'),repulsion=passiveReady('repulsion');
 // Preserve the pre-defense snapshot for Anchor/Repulsion, but do not
 // calculate a forecast that no ready reaction can consume.
 const imminent=(anchor||repulsion||bulwark&&!refined)?
  (recognition&&!refined?(u.evadingUntil>now?0:balancedThreat(state,u,stats(u),u,.35)):context.incoming):0;
 const defenseIncoming=bulwark&&refined?(u.evadingUntil>now?0:balancedThreat(state,u,stats(u),u,.55)):imminent;
 if(bulwark&&(defenseIncoming>=Math.max(8,u.hp*.055)||
  (recognition?context.close.filter(e=>e.focus===u.id&&attackLine(e,u,state.arena,stats(e))&&distance(e,u)<=stats(e).range+12):context.close).length>=2)){
  activate('bulwark',2,6);
 }
 if(u.chassis.passives.includes('haste')&&ready('haste')&&(context.engaging||context.retreating||recognition&&needsEngagementRoute(state,u,target,st)&&distance(u,target)>st.range+35&&u.navigation?.path?.length)&&(!recognition||!['observe','utility-bait','wake-wait','rally-wait'].includes(u.objectivePlan?.kind))){
  activate('haste',1.5,5);
 }
 if(u.chassis.passives.includes('aegis')&&ready('aegis')){const eligible=context.endangeredAllies.filter(a=>distance(a,u)<=120);
 const risk=a=>{const es=stats(a);const incoming=balancedThreat(state,a,es,a,.65);const pursuing=state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&e.focus===a.id&&distance(e,a)<=stats(e).range+12&&attackLine(e,a,state.arena,stats(e))).reduce((n,e)=>n+Math.max(1,stats(e).damage-es.defense),0);return Math.max(incoming,pursuing)-(a.shieldUntil>now+.35?a.shield||0:0);};
 const ally=recognition?eligible.filter(a=>!refined||!(a.shieldUntil>now+.55&&a.shield>=8)).map(a=>({a,r:risk(a)})).filter(x=>x.r>2).sort((a,b)=>b.r/Math.max(10,b.a.hp)-a.r/Math.max(10,a.a.hp)||a.a.id-b.a.id)[0]?.a:eligible.sort((a,b)=>healthFraction(a)-healthFraction(b)||a.id-b.id)[0];if(ally){ally.shield=Math.max(ally.shieldUntil>now?ally.shield||0:0,12);ally.shieldUntil=now+2;ally.shieldSource=u.id;measure(state,u,'aegis','shieldApplications');activate('aegis',0,6);state.visualEvents.push({kind:'moduleCue',cue:'aegisTransfer',x:u.x,y:u.y,toX:ally.x,toY:ally.y,owner:u.owner,sourceId:u.id,targetId:ally.id});}}
 if(anchor&&imminent>0&&holdingOpportunity(state,u,target,st,state.units.filter(e=>e.hp>0&&e.owner!==u.owner))>0)activate('anchor',1.5,6);
 if(repulsion){const close=context.close.filter(e=>distance(e,u)<55);if(close.length&&(imminent>0||close.some(e=>terrainPushValue(state,u,e,14)>.5))){for(const e of close){const d=Math.max(1,distance(e,u));const ox=e.x,oy=e.y;e.x+=(e.x-u.x)/d*14;e.y+=(e.y-u.y)/d*14;bound(e,state.arena);markActionPosition(state,e);measure(state,u,'repulsion','actualDisplacement',Math.hypot(e.x-ox,e.y-oy));}activate('repulsion',0,6);}}
 if(u.chassis.passives.includes('focus')&&ready('focus')&&context.finish){
  activate('focus',1.5,6);
 }
}
