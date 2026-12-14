// Engine subsystem: utilities. See AGENTS.md for ownership and test routes.
import {reactiveIntercept} from './intercept.js?v=engine-360-r16';
import {PROJECTILE_RADIUS,ATTACK_TIMING,UTILITY_MOVE_SCALE,STEP,radiusOf} from './config.js?v=engine-360-r16';
import {routeAppraisalEnabled,needsEngagementRoute,routeBurstPoints} from './engagement-route.js?v=engine-360-r16';
import {terrainUtilityClear,recordTerrainTransit,terrainTransitBenefit,groundDanger,unimpededTerrainSpeed} from './terrain-mobility.js?v=engine-360-r16';
import {terrainPushValue} from './terrain-tactics.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {segmentCircleHit,movementLine,projectileLine,clearLine,attackLine,distance,rectHit,bound} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {utilityRechargeSeconds} from './tactical-appraisal.js?v=engine-360-r16';
import {opportunitiesEnabled,conservativeOpportunities,refinedOpportunities} from './opportunity-recognition.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {healthFraction} from './targeting.js?v=engine-360-r16';
import {holdingOpportunity,positionScore} from './positioning.js?v=engine-360-r16';
import {timingMode,evaluateUtilityWindow,evaluateDodgeWindow,timingCooldown,legalBalancedLanding,urgentThreatSource,balancedThreat} from './utility-timing.js?v=engine-360-r16';
import {revisedMode,flankDestinations,dashEscapeDestinations,backstepDestination,resetUtilityRoute,resetEmergencyRoute} from './utility-revisions.js?v=engine-360-r16';

// One small deterministic threat/opportunity assessment per fighter per tick.
// Projectile risk uses projected swept motion; melee risk uses attack readiness.
export function tacticalAssessment(state,u,target,st,enemies){
 const now=state.time,lookahead=.26,radius=radiusOf(u)+PROJECTILE_RADIUS+2;
 const shots=[];
 for(const shot of state.projectiles||[]){
  if(shot.owner===u.owner)continue;
  const horizon=Math.min(lookahead,shot.remaining/Math.max(1,shot.speed));
  if(horizon<=0)continue;
  const end={x:shot.x+shot.vx*shot.speed*horizon,y:shot.y+shot.vy*shot.speed*horizon};
  const impact=segmentCircleHit(shot,end,u,radius+Math.max(0,(shot.radius||3)-PROJECTILE_RADIUS));
  if(impact===null)continue;
  const when=horizon*impact;
  // A blocking wall means the shot will not reach this fighter.
  const hitPoint={x:shot.x+(end.x-shot.x)*impact,y:shot.y+(end.y-shot.y)*impact};
  if(!projectileLine(shot,hitPoint,state.arena,shot.radius||PROJECTILE_RADIUS))continue;
  shots.push({shot,when,damage:shot.utility==='hook'?12:Math.max(1,shot.damage-st.defense)});
 }
 shots.sort((a,b)=>a.when-b.when||a.shot.id-b.shot.id);
 const melee=enemies.filter(e=>e.type!=='ranged'&&
  distance(e,u)<stats(e).range+radiusOf(u)+8&&clearLine(e,u,state.arena)&&
  e.attack?.phase==='windup'&&e.attack.locked&&
  Math.abs(Math.atan2(Math.sin(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction),
    Math.cos(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction)))<
  ATTACK_TIMING[e.type].arc*Math.PI/360+.2);
 const incoming=shots.reduce((sum,x)=>sum+x.damage,0)+melee.reduce((sum,e)=>sum+Math.max(1,stats(e).damage-st.defense),0);
 const close=enemies.filter(e=>distance(e,u)<Math.max(75,stats(e).range+30));
 const d=distance(u,target),clear=clearLine(u,target,state.arena);
 const engaging=d>st.range+20&&clear,retreating=close.length>0&&
  (u.chassis.weights.safety||0)>(u.chassis.weights.distance||0)+.2;
 // A finishing burst needs attacks available soon enough to exploit its window.
 // Requiring more than one ordinary hit prevents using Focus on trivial cleanup.
 const estimatedHit=Math.max(1,st.damage-stats(target).defense);
 const attacksDuringBurst=Math.max(1,Math.floor((1.5-Math.max(0,u.cd))/
  Math.max(.2,st.rate/1.35))+1);
 const finish=clear&&d<=st.range&&u.cd<=st.rate*.85&&
  target.hp>estimatedHit&&target.hp<=estimatedHit*attacksDuringBurst;
 const endangeredAllies=state.units.filter(a=>a!==u&&a.owner===u.owner&&a.hp>0&&
  enemies.some(e=>e.focus===a.id&&distance(e,a)<=stats(e).range+35));
 return {shots,melee,incoming,close,engaging,retreating,finish,endangeredAllies,now};
}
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
    const valid=p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&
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
 const imminent=recognition&&!refined?(u.evadingUntil>now?0:balancedThreat(state,u,stats(u),u,.35)):context.incoming;
 const defenseIncoming=refined?(u.evadingUntil>now?0:balancedThreat(state,u,stats(u),u,.55)):imminent;
 const threatening=recognition?context.close.filter(e=>e.focus===u.id&&attackLine(e,u,state.arena,stats(e))&&distance(e,u)<=stats(e).range+12):context.close;
 if(u.chassis.passives.includes('bulwark')&&ready('bulwark')&&(!recognition||u.evadingUntil<=now)&&
  (defenseIncoming>=Math.max(8,u.hp*.055)||threatening.length>=2)){
  activate('bulwark',2,6);
 }
 if(u.chassis.passives.includes('haste')&&ready('haste')&&(context.engaging||context.retreating||recognition&&needsEngagementRoute(state,u,target,st)&&distance(u,target)>st.range+35&&u.navigation?.path?.length)&&(!recognition||!['observe','utility-bait','wake-wait','rally-wait'].includes(u.objectivePlan?.kind))){
  activate('haste',1.5,5);
 }
 if(u.chassis.passives.includes('aegis')&&ready('aegis')){const eligible=context.endangeredAllies.filter(a=>distance(a,u)<=120);
 const risk=a=>{const es=stats(a);const incoming=balancedThreat(state,a,es,a,.65);const pursuing=state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&e.focus===a.id&&distance(e,a)<=stats(e).range+12&&attackLine(e,a,state.arena,stats(e))).reduce((n,e)=>n+Math.max(1,stats(e).damage-es.defense),0);return Math.max(incoming,pursuing)-(a.shieldUntil>now+.35?a.shield||0:0);};
 const ally=recognition?eligible.filter(a=>!refined||!(a.shieldUntil>now+.55&&a.shield>=8)).map(a=>({a,r:risk(a)})).filter(x=>x.r>2).sort((a,b)=>b.r/Math.max(10,b.a.hp)-a.r/Math.max(10,a.a.hp)||a.a.id-b.a.id)[0]?.a:eligible.sort((a,b)=>healthFraction(a)-healthFraction(b)||a.id-b.id)[0];if(ally){ally.shield=Math.max(ally.shieldUntil>now?ally.shield||0:0,12);ally.shieldUntil=now+2;ally.shieldSource=u.id;measure(state,u,'aegis','shieldApplications');activate('aegis',0,6);state.visualEvents.push({kind:'moduleCue',cue:'aegisTransfer',x:u.x,y:u.y,toX:ally.x,toY:ally.y,owner:u.owner,sourceId:u.id,targetId:ally.id});}}
 if(u.chassis.passives.includes('anchor')&&ready('anchor')&&imminent>0&&holdingOpportunity(state,u,target,st,state.units.filter(e=>e.hp>0&&e.owner!==u.owner))>0)activate('anchor',1.5,6);
 if(u.chassis.passives.includes('repulsion')&&ready('repulsion')){const close=context.close.filter(e=>distance(e,u)<55);if(close.length&&(imminent>0||close.some(e=>terrainPushValue(state,u,e,14)>.5))){for(const e of close){const d=Math.max(1,distance(e,u));const ox=e.x,oy=e.y;e.x+=(e.x-u.x)/d*14;e.y+=(e.y-u.y)/d*14;bound(e,state.arena);measure(state,u,'repulsion','actualDisplacement',Math.hypot(e.x-ox,e.y-oy));}activate('repulsion',0,6);}}
 if(u.chassis.passives.includes('focus')&&ready('focus')&&context.finish){
  activate('focus',1.5,6);
 }
}
// Utility upgrades add a second use window, not a stronger teleport.
export function utilityCooldown(base,copies){return base/Math.min(2,Math.max(1,copies||1))}
export function utilityMove(state,u,target,st,dt,enemies,context){
 if(u.suppressedUntil>state.time||u.stasisUntil>state.time||u.cast)return false;
 const cds=u.mobilityCd||(u.mobilityCd={}),now=state.time,burst=st.speed*.4*UTILITY_MOVE_SCALE;
 // A second copy provides twice the use frequency without longer teleports.
 const ready=key=>(cds[key]||0)<=now;
 const strength=key=>Math.min(1,st[key]||0);
 if(u.revisedMobilityAt===now||u.evadingUntil>now&&timingMode(state,u,'dodge')==='balanced')return false;
 if(!['dash','backstep','flank','intercept'].some(k=>st[k]&&ready(k)&&timingMode(state,u,k)!=='off'))return false;
 const recognition=opportunitiesEnabled(state,u,'mobility'),beforeAttack=recognition&&context.opportunityBeforeAttack;
 if(beforeAttack&&(!st.flank||!ready('flank')||timingMode(state,u,'flank')!=='balanced'||target.hp<=Math.max(1,st.damage-stats(target).defense)))return false;
 const base=positionScore(state,u,target,u,st,enemies);
 const d=distance(u,target),dx=(target.x-u.x)/Math.max(1,d),dy=(target.y-u.y)/Math.max(1,d);
 const proposals=[];
 const offer=(key,point,dist,cooldown,options={})=>{
  const mode=timingMode(state,u,key);
  if(beforeAttack&&key!=='flank')return;
  if(mode==='off'||!st[key]||!ready(key))return;
  const length=distance(u,point);
  if(length<1)return;
  const step=Math.min(['dash','backstep','dodge'].includes(key)?unimpededTerrainSpeed(u,dist):dist,length);
  const p={x:u.x+(point.x-u.x)/length*step,y:u.y+(point.y-u.y)/length*step};
  if(!(state.arena.terrain?.length?terrainUtilityClear(state,u,p,key):movementLine(u,p,state.arena,radiusOf(u)+3))||mode==='balanced'&&!legalBalancedLanding(state,u,p,key))return;
  if(recognition&&groundDanger(state,u,p,.8)>Math.max(1,groundDanger(state,u,u,.8)*.5,u.hp*.06))return;
  const aimed=options.aimTarget||target;
  const score=positionScore(state,u,aimed,p,st,enemies)+terrainTransitBenefit(state,u,p,key);
  if(mode!=='legacy'&&(!(key==='dash'&&revisedMode(mode))||recognition&&!conservativeOpportunities(state)&&mode==='balanced'||options.route||mode==='balanced'&&routeAppraisalEnabled(state)&&needsEngagementRoute(state,u,target,st))){
   const result=evaluateUtilityWindow(state,u,aimed,st,enemies,key,p,{mode,positionGain:score-base,ally:options.ally,aggressor:options.aggressor});
   if(!result.accepted)return;
   proposals.push({key,p,score:base+Math.max(.02,result.priority),cooldown,options,timing:result});
  }else proposals.push({key,p,score,cooldown,options});
 };
 const nearest=enemies.reduce((n,e)=>Math.min(n,distance(u,e)),Infinity);
 const threatened=nearest<Math.max(65,st.range*.65);
 const allies=state.units.filter(a=>a.hp>0&&a.owner===u.owner&&a!==u);
 // Intercept the aggressor, not the ally being defended.
 // Prefer an enemy explicitly focused on an ally; nearby threats are a fallback.
 const attackers=enemies.flatMap(e=>allies.map(a=>({
  enemy:e,ally:a,explicit:e.focus===a.id,proximity:distance(e,a)
 })).filter(pair=>pair.explicit||pair.proximity<65))
 .sort((a,b)=>Number(b.explicit)-Number(a.explicit)||a.proximity-b.proximity||distance(u,a.enemy)-distance(u,b.enemy)||a.enemy.id-b.enemy.id);
 const candidates=attackers.filter(pair=>distance(u,pair.enemy)>st.range*.6&&distance(u,pair.enemy)<260);
 const interceptMode=timingMode(state,u,'intercept');
 if(!reactiveIntercept(state,u)&&st.intercept&&ready('intercept')&&context.endangeredAllies.length)for(const intercept of (interceptMode==='balanced'?candidates.filter(p=>p.explicit).slice(0,4):candidates.slice(0,1)))offer('intercept',intercept.enemy,burst*(.8+.2*strength('intercept')),5,{urgent:true,allyId:intercept.ally.id,ally:intercept.ally,aggressor:intercept.enemy});
 // Dodge is an emergency reaction, handled before routine utility movement.
 if(!revisedMode(timingMode(state,u,'backstep'))&&(context.close.length>0||context.melee.length>0)&&d<Math.max(85,st.range*.8))offer('backstep',{x:u.x-dx*110,y:u.y-dy*110},burst*(.75+.2*strength('backstep')),4.5);
 if(context.engaging&&d<st.range+190)offer('dash',{x:target.x-dx*Math.max(10,st.range*.7),y:target.y-dy*Math.max(10,st.range*.7)},burst*(1+.35*strength('dash')),5);
 if(!revisedMode(timingMode(state,u,'flank'))&&d>st.range*.7&&d<st.range+100&&clearLine(u,target,state.arena))for(const side of [-1,1])offer('flank',{x:target.x-dx*st.range-side*dy*(35+strength('flank')*12),y:target.y-dy*st.range+side*dx*(35+strength('flank')*12)},burst*(.65+.2*strength('flank')),4);
 // Route-aware Dash and Intercept can use the accessible side of a wall,
 // including partial bursts near corners. Preserve ability ranges and costs.
 if(!beforeAttack&&routeAppraisalEnabled(state)&&now>=(u.utilityRouteCheck||0)){
  u.utilityRouteCheck=now+.20;
  if(!beforeAttack&&st.dash&&ready('dash')&&timingMode(state,u,'dash')==='balanced'&&d<st.range+220){
   const range=unimpededTerrainSpeed(u,burst)*1.35;
   for(const p of routeBurstPoints(state,u,target,st,range))offer('dash',p,burst*1.35,5,{route:true});
   // Search actual accessible alternatives, not just the currently selected target.
   if(recognition&&!enemies.some(e=>distance(u,e)<=st.range&&attackLine(u,e,state.arena,st))&&!(u.tauntedUntil>now)){
    const alternate=enemies.filter(e=>e!==target&&distance(u,e)<=st.range+range+8).sort((a,b)=>distance(u,a)-distance(u,b)||a.id-b.id).slice(0,2);
    for(const e of alternate){
     const gap=distance(u,e);if(gap<1)continue;
     const length=Math.min(range,Math.max(0,gap-st.range*.82));
     const p={x:u.x+(e.x-u.x)*length/gap,y:u.y+(e.y-u.y)*length/gap};
     if(distance(p,e)<=st.range&&attackLine(p,e,state.arena,st))offer('dash',p,burst*1.35,5,{route:true,aimTarget:e,opportunity:true});
    }
   }
  }
  if(!reactiveIntercept(state,u)&&st.intercept&&ready('intercept')&&interceptMode==='balanced'&&context.endangeredAllies.length){
   for(const pair of candidates.filter(p=>p.explicit).slice(0,2))
    for(const p of routeBurstPoints(state,u,pair.enemy,st,burst).slice(0,6))
     offer('intercept',p,burst,5,{route:true,urgent:true,allyId:pair.ally.id,ally:pair.ally,aggressor:pair.enemy});
  }
 }
 // A dash may be worth spending on a safer route even without an imminent
 // attack. Keep the same cooldown, range, collision and landing restrictions.
 if(st.dash&&ready('dash')&&timingMode(state,u,'dash')!=='off'&&(state.arena.terrain?.length||groundDanger(state,u)>0)){
  const travel=unimpededTerrainSpeed(u,burst)*1.35;
  const goal=u.terrainGoal?.path?.[0]||u.terrainGoal?.point||target;
  const heading=Math.atan2(goal.y-u.y,goal.x-u.x);
  for(const offset of [0,.5,-.5,1,-1,Math.PI]){
   const p={x:u.x+Math.cos(heading+offset)*travel,y:u.y+Math.sin(heading+offset)*travel};
   if(!legalBalancedLanding(state,u,p,'dash'))continue;
   const benefit=terrainTransitBenefit(state,u,p,'dash');
   if(benefit<=.1)continue;
   if(groundDanger(state,u)<=0&&distance(p,goal)>=distance(u,goal))continue;
   proposals.push({key:'dash',p,score:base+benefit,cooldown:5,options:{revision:true,terrain:true}});
  }
 }
 const dashMode=timingMode(state,u,'dash'),flankMode=timingMode(state,u,'flank');
 if(st.dash&&ready('dash')&&revisedMode(dashMode))for(const v of dashEscapeDestinations(state,u,target,st,enemies,dashMode))proposals.push({key:'dash',p:v.p,score:base+v.score,cooldown:5,options:{revision:true,escape:true}});
 if(st.flank&&ready('flank')&&revisedMode(flankMode))for(const v of flankDestinations(state,u,target,st,enemies,flankMode))proposals.push({key:'flank',p:v.p,score:base+v.score,cooldown:4,options:{revision:true,bonusTargetId:v.targetId}});
 // Abilities are optional tools. Their projected position must beat staying
 // and ordinary walking; high Safety/Protection/etc. determines their use.
 const normal=u.moveDecision||{x:0,y:0};
 const walk={x:u.x+normal.x*st.speed*dt,y:u.y+normal.y*st.speed*dt};
 const threshold=Math.max(base,positionScore(state,u,target,walk,st,enemies))+.015;
 const eligible=beforeAttack?proposals.filter(p=>p.key==='flank'&&p.options.bonusTargetId!=null&&p.score>base+.08):proposals;
 const best=eligible.sort((a,b)=>b.score-a.score)[0];
 if(!best||(!best.timing&&!best.options.urgent&&best.score<=threshold))return false;
 const ox=u.x,oy=u.y;u.x=best.p.x;u.y=best.p.y;bound(u,state.arena);recordTerrainTransit(state,u,{x:ox,y:oy},best.key);
 if(revisedMode(timingMode(state,u,best.key))){
  resetUtilityRoute(state,u,best.key);
  if(best.key==='flank')u.flankBonusPending={origin:{x:ox,y:oy},targetId:best.options.bonusTargetId,mode:timingMode(state,u,'flank')};
  if(best.options.escape)measure(state,u,'dash','escapeActivations');
 }
 measure(state,u,best.key,'activations');
 measure(state,u,best.key,'distance',Math.hypot(u.x-ox,u.y-oy));
 if(recognition){measure(state,u,'opportunity','utility:'+best.key);if(beforeAttack)measure(state,u,'opportunity','preAttackFlank');if(best.options.opportunity)measure(state,u,'opportunity','alternateDash');}
 if(best.options.route)measure(state,u,best.key,'obstacleRouteActivations');
 if(best.timing){if(best.timing.routed)measure(state,u,best.key,'routeEvaluatedActivations');measure(state,u,best.key,'estimatedSecondsSaved',best.timing.saved);measure(state,u,best.key,'estimatedPressureRelief',best.timing.relief);if(best.timing.newAccess)measure(state,u,best.key,'gainedAccess');if(best.timing.lostAccess)measure(state,u,best.key,'lostAccess');}
 cds[best.key]=now+utilityRechargeSeconds(timingCooldown(best.key,best.cooldown,timingMode(state,u,best.key)),u,best.key);
 if(best.options.evade)u.evadingUntil=now+best.options.evade;
 state.visualEvents.push({kind:'mobility',x:ox,y:oy,toX:u.x,toY:u.y,owner:u.owner,type:u.type,ability:best.key,id:u.id,...(best.key==='intercept'?{allyId:best.options.allyId}: {})});
 return true;
}
// The after-attack Disengage module temporarily replaces ordinary movement
// preferences with maximum separation from nearby enemies. It remains subject
// to arena walls/obstacles and cannot initiate another attack until the window ends.
export function disengageDirection(state,u,enemies){
 if(!enemies.length)return {x:0,y:0};
 if((u.chassis.utilityExperiment?.disengage??!u.chassis.utilityExperiment)&&u.disengagePlan){
  const dir=u.disengagePlan,r=radiusOf(u)+3;
  const step=stats(u).speed*STEP*(1+Math.min(.35,Math.max(0,u.chassis.mods.disengage-1)*.1));
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  if(p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&movementLine(u,p,state.arena,r)&&!terrainLayer(state.arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o)))return dir;
  if(!routeAppraisalEnabled(state)){u.disengageUntil=state.time;u.disengagePlan=null;return {x:0,y:0};}
  // The committed direction is blocked; find a legal alternate for the
  // remaining retreat window instead of giving up or walking into the wall.
  u.disengagePlan=null;
 }
 const candidates=[];
 const nearby=enemies.slice().sort((a,b)=>distance(u,a)-distance(u,b));
 const most=nearby[0],away=Math.atan2(u.y-most.y,u.x-most.x);
 for(const offset of [0,.35,-.35,.7,-.7,1.1,-1.1,1.5,-1.5,Math.PI]){
  const dir={x:Math.cos(away+offset),y:Math.sin(away+offset)};
  const step=stats(u).speed*STEP*(1+Math.min(.35,Math.max(0,u.chassis.mods.disengage-1)*.1));
  const end={x:u.x+dir.x*step,y:u.y+dir.y*step};
  const r=radiusOf(u)+3;
  if(end.x<20+r||end.x>700-r||end.y<20+r||end.y>500-r)continue;
  if(!movementLine(u,end,state.arena,r))continue;
  if(terrainLayer(state.arena,'voluntary').some(o=>rectHit(end.x,end.y,r,o)))continue;
  const pressure=nearby.reduce((value,e)=>{
   const d=distance(u,e),next=distance(end,e);
   return value+(next-d)/(Math.max(35,d)*Math.max(1,Math.sqrt(d/65)));
  },0);
  const collision=state.units.filter(v=>v!==u&&v.hp>0).reduce((p,v)=>{
   const distanceTo=distance(end,v),buffer=radiusOf(u)+radiusOf(v)+8;
   return p+Math.max(0,buffer-distanceTo)*.04;
  },0);
  const hazard=routeAppraisalEnabled(state)?groundDanger(state,u,end,.5)/Math.max(5,u.hp):0;
  candidates.push({dir,score:pressure-collision-hazard+Math.cos(offset)*.001});
 }
 return candidates.sort((a,b)=>b.score-a.score)[0]?.dir||{x:0,y:0};
}
