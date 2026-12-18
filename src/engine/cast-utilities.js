import {markActionPosition} from './action-position-tracking.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Shared deterministic cast-time utility actions. No new targeting policy.
import {CAST_UTILITIES,CAST_KEYS,castCooldown,castSuppressed,inStasis,supportsModifier,abilityProc} from './cast-definitions.js?v=engine-360-r16';
import {radiusOf,CHASSIS,morphologyTier} from './config.js?v=engine-360-r16';
import {stats,makeChassis,invalidateActionStats} from './stats.js?v=engine-360-r16';
import {recordCombatEvent} from './combat-log.js?v=combat-log-1';
import {initializeUnit} from './round.js?v=engine-360-r16';
import {distance,clearLine,attackLine,bound,rectHit} from './geometry.js?v=engine-360-r16';
import {physicalLineClear} from './navigation.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {meleeAttackTargets,volleyHeadings} from './attack-geometry.js?v=engine-360-r16';
import {spawnProjectileVolley} from './projectiles.js?v=engine-360-r16';
import {attackAccess,routeReachTime} from './engagement-route.js?v=engine-360-r16';
import {positionScore} from './positioning.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {balancedThreat} from './utility-timing.js?v=engine-360-r16';
import {applyAttackRally} from './effects.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
const alive=(state,u)=>u?.hp>0&&!inStasis(state,u);
const visible=(state,u,v,range)=>alive(state,v)&&distance(u,v)<=range&&clearLine(u,v,state.arena);
const opponents=(state,u)=>state.units.filter(v=>v.owner!==u.owner&&alive(state,v));
const allies=(state,u)=>state.units.filter(v=>v!==u&&v.owner===u.owner&&alive(state,v)&&v.summonedBy==null);
function cue(state,u,key,phase,target=u,extra={}){
 state.visualEvents.push({kind:'moduleCue',cue:'castUtility',ability:key,phase,owner:u.owner,sourceId:u.id,targetId:target.id,x:u.x,y:u.y,toX:target.x,toY:target.y,...extra});
}
function stop(u){u.moveDecision=u.move=u.intent={x:0,y:0};u.holdingPosition=true;}
function resetNav(u){u.navigation=null;u.navProgress=null;u.localEscape=null;u.objectivePlan=null;}
function legalPoint(state,u,p,ignore=null){
 const r=radiusOf(u)+3;
 return p.x>=20+r&&p.x<=arenaRight(state.arena)-r&&p.y>=20+r&&p.y<=arenaBottom(state.arena)-r&&
 !terrainLayer(state.arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o))&&
 !state.units.some(v=>v!==u&&v!==ignore&&v.hp>0&&distance(p,v)<radiusOf(u)+radiusOf(v)+5-1e-7);
}
function legalMove(state,u,p,ignore=null){
 return legalPoint(state,u,p,ignore)&&physicalLineClear(u,p,state.arena,radiusOf(u)+3,true);
}
function morph(state,u,tier,duration){
 const ratio=u.hp/u.maxHp;u.spellMorphTier=tier;u.spellMorphUntil=state.time+duration;invalidateActionStats(u);
 u.maxHp=stats(u).hp;u.hp=ratio*u.maxHp;bound(u,state.arena);markActionPosition(state,u);resetNav(u);
}
// Withered survive for the round. Losing their caster frees them from team allegiance.
export function releaseOrphanedWithered(state){
 for(const u of state.units)if(u.hp>0&&u.summonedBy!=null&&u.owner!==-1&&!state.units.some(v=>v.id===u.summonedBy&&v.hp>0)){
  u.owner=-1;u.focus=null;u.attack=null;u.tauntedBy=null;u.tauntedUntil=0;u.shamblerRoute=null;resetNav(u);
  // Remove pre-conversion shots instead of assigning them to the wrong team.
  state.projectiles=(state.projectiles||[]).filter(s=>s.source?.id!==u.id);
  cue(state,u,'summon','unbound');
 }
}
export function advanceCastEffects(state){
 releaseOrphanedWithered(state);
 for(const u of state.units){
  if(u.spellMorphTier!=null&&u.spellMorphUntil<=state.time){
   const ratio=u.hp/u.maxHp;delete u.spellMorphTier;delete u.spellMorphUntil;
   if(u.hp>0){u.maxHp=stats(u).hp;u.hp=ratio*u.maxHp;bound(u,state.arena);resetNav(u);}
  }
 }
}
// Each fallen drafted fighter can supply one Withered.
function raisePoint(state,fallen){
 const probe={type:fallen.type,chassis:makeChassis(fallen.type)};
 if(legalPoint(state,probe,fallen))return {x:fallen.x,y:fallen.y};
 for(const r of [18,30,42])for(let i=0;i<8;i++){
  const a=i*Math.PI/4,p={x:fallen.x+Math.cos(a)*r,y:fallen.y+Math.sin(a)*r};
  if(legalPoint(state,probe,p)&&physicalLineClear(fallen,p,state.arena,radiusOf(probe)+3,true))return p;
 }
 return null;
}
function eligibleFallen(state,u,v){
 return v!==u&&v.hp<=0&&v.summonedBy==null&&!v.raisedWithered&&distance(u,v)<=CAST_UTILITIES.summon.range&&clearLine(u,v,state.arena)&&!!raisePoint(state,v);
}
function summonCapacityAvailable(state,u){
 const cap=2*Math.min(2,Math.max(0,u.chassis.mods.summon||0));
 return state.units.filter(v=>v.hp>0&&v.summonedBy===u.id).length<cap;
}
function summonTarget(state,u){
 if(!summonCapacityAvailable(state,u))return null;
 return state.units.filter(v=>eligibleFallen(state,u,v)).sort((a,b)=>distance(u,a)-distance(u,b)||a.id-b.id)[0]||null;
}
function exchangeLegal(state,u,t){
 return visible(state,u,t,CAST_UTILITIES.exchange.range)&&legalMove(state,u,t,t)&&legalMove(state,t,u,u);
}
function hookDestination(state,u,t){
 const d=distance(u,t),gap=radiusOf(u)+radiusOf(t)+6;
 const resistance=1+(t.steadfastUntil>state.time?t.steadfastStrength||0:0)+(t.anchorUntil>state.time?.5:0);
 const length=Math.min(72/resistance,d-gap);
 if(length<10)return null;
 for(let n=length;n>=10;n-=6){
  const p={x:t.x+(u.x-t.x)*n/d,y:t.y+(u.y-t.y)*n/d};
  if(legalMove(state,t,p))return p;
 }
 return null;
}
// Reuse the same attack-access, route-time and safety appraisal as existing
// pursuit utilities. Evaluate a relocated opponent rather than pretending
// the caster is moving when Hook is used. No change to ordinary AI.
function pursuitGain(state,a,target,from,to,afterTarget,castTime){
 const st=stats(a),cooldown=Math.max(0,a.cd||0);
 const before=routeReachTime(state,a,from,target,st);
 const after=routeReachTime(state,a,to,afterTarget,st);
 if(!Number.isFinite(after))return -Infinity;
 const saved=Math.min(3,Math.max(cooldown,Number.isFinite(before)?before:4)-Math.max(cooldown,after)-castTime);
 const newAccess=!attackAccess(state,from,target,st)&&attackAccess(state,to,afterTarget,st);
 return saved+(newAccess?.35:0);
}
function backing(state,u,t){
 const d=distance(u,t),v=t.intent||t.move||{x:0,y:0};
 return t.disengageUntil>state.time||((t.x-u.x)*v.x+(t.y-u.y)*v.y)/Math.max(1,d)>.35||
 t.type==='ranged'||state.units.some(a=>a!==t&&a.owner===t.owner&&alive(state,a)&&distance(u,a)+24<d);
}
function displacementScore(state,u,t,key,p,enemies,cast=CAST_UTILITIES[key].cast){
 const team=allies(state,u);
 if(key==='exchange'&&(!team.length||!backing(state,u,t)||!exchangeLegal(state,u,t)))return -Infinity;
 const relocated={...t,x:p.x,y:p.y},destination=key==='exchange'?{x:t.x,y:t.y}:u;
 const own=key==='hook'?pursuitGain(state,u,t,u,u,relocated,cast):0;
 const support=Math.max(0,...team.map(a=>pursuitGain(state,a,t,a,a,relocated,cast)));
 if(key==='exchange'&&support<.18)return -Infinity;
 if(key==='hook'&&Math.max(own,support)<.18)return -Infinity;
 const afterEnemies=enemies.map(e=>e===t?relocated:e);
 const gain=positionScore(state,u,relocated,destination,stats(u),afterEnemies)-positionScore(state,u,t,u,stats(u),enemies);
 const risk=balancedThreat(state,u,stats(u),destination,.35)-balancedThreat(state,u,stats(u),u,.35);
 if(groundDanger(state,u,destination,.8)>Math.max(1,u.hp*.06,groundDanger(state,u,u,.8)))return -Infinity;
 // Preserve existing positioning preferences and reject major new exposure.
 if(risk>Math.max(6,u.hp*.15))return -Infinity;
 // Hook on an already accessible target must actually help an ally or pursuit.
 return Math.max(own,support)+support*.35+Math.max(-.65,Math.min(.65,gain))*.3-Math.max(0,risk)/Math.max(15,u.hp)+(key==='hook'&&backing(state,u,t)?.15:0);
}
function displacementTarget(state,u,key,near,enemies){
 return near.map(t=>{const p=key==='hook'?hookDestination(state,u,t):u;
  return {t,score:p?displacementScore(state,u,t,key,p,enemies):-Infinity};})
 .filter(v=>v.score>.12).sort((a,b)=>b.score-a.score||a.t.id-b.t.id)[0]?.t||null;
}
function hasActivated(v){
 return v.chassis.passives.some(k=>CAST_KEYS.includes(k)||['dash','dodge','backstep','flank','intercept','bulwark','haste','focus','aegis','anchor','repulsion'].includes(k));
}
const castArea=(u,key,base)=>base+(supportsModifier(key,'area')?9*(u.chassis.mods.area||0):0);
function castReach(u,key,st){const base=CAST_UTILITIES[key].range;if(!base)return st.range;return base+(supportsModifier(key,'range')?8*(u.chassis.mods.range||0):0)+(key==='whirlwind'?9*(u.chassis.mods.area||0):0);}
function castTarget(state,u,key,target,st,enemies,awareness){
 const def=CAST_UTILITIES[key],now=state.time;
 const near=enemies.filter(v=>visible(state,u,v,castReach(u,key,st)));
 const pick=near.includes(target)?target:near[0];
 switch(key){
 case 'hook':return displacementTarget(state,u,key,near,enemies);
 case 'whirlwind':return near.length>=2||near.length&&u.cd>.25?near[0]:null;
 case 'phantom':return pick;
 case 'quake':return near.find(v=>distance(v,u)<=st.range+35||near.some(a=>a!==v&&distance(a,v)<castArea(u,'quake',54)))||null;
 case 'suppress':return near.find(v=>hasActivated(v)&&!(v.suppressedUntil>now))||null;
 case 'exchange':return displacementTarget(state,u,key,near,enemies);
 case 'tether':return !u.tether&&pick;
 case 'echo':return !u.echoPending&&!(u.echoUntil>now)&&target&&distance(u,target)<=st.range+25&&clearLine(u,target,state.arena)?target:null;
 case 'hex':return near.find(v=>!(v.hexUntil>now))||null;
 case 'stasis':return (awareness.incoming>=Math.max(8,u.hp*.24)||u.hp/u.maxHp<.25&&awareness.close.length>=2)?u:null;
 case 'summon':return summonTarget(state,u);
 case 'enlarge':return allies(state,u).filter(a=>visible(state,u,a,def.range)&&morphologyTier(a)<=0&&!(a.spellMorphUntil>now)).sort((a,b)=>stats(b).damage-stats(a).damage||a.id-b.id)[0]||null;
 default:return null;
 }
}
// A normal utility choice. A committed basic attack finishes first, and a
// cast occupies the fighter's action/position for its entire short windup.
export function considerCast(state,u,target,st,enemies,awareness){
 if(u.attack||u.cast||u.flankBonusPending||u.followthroughCommit?.until>state.time||
 u.disengageUntil>state.time||u.revisedMobilityAt===state.time||castSuppressed(state,u)||inStasis(state,u))return false;
 const slots=u.chassis.passives;
 for(const key of slots){
  const def=CAST_UTILITIES[key];
  if(!def||(u.mobilityCd?.[key]||0)>state.time)continue;
  const selected=castTarget(state,u,key,target,st,enemies,awareness);
  if(!selected)continue;
  // Prefer completing a ready ordinary attack to optional single-target
  // damage spells. Defensive, control and area spells remain independent.
  if(['phantom','tether','echo'].includes(key)&&u.cd<=0&&target&&distance(u,target)<=st.range&&attackLine(u,target,state.arena,st))continue;
  u.cast={key,targetId:selected.id,enemyId:target?.id,until:state.time+def.cast};
  u.mobilityCd[key]=state.time+castCooldown(key,u.chassis.mods[key]);
  stop(u);cue(state,u,key,'windup',selected,{castSeconds:def.cast});measure(state,u,key,'castStarted');return true;
 }
 return false;
}
function strike(state,u,t,damage,attacks,attackId,abilityKey,st=stats(u)){
 attacks.push({source:u,target:t,rawDamage:damage,damage:Math.max(1,damage-stats(t).defense),abilityKey,knockback:st.knockback*abilityProc(abilityKey),taunt:st.taunt*abilityProc(abilityKey),attackId,attackOrigin:{x:u.x,y:u.y},attackDirection:Math.atan2(t.y-u.y,t.x-u.x)});
}
function patternedAttack(state,u,target,st,type,factor,attacks,angle=null){
 if(!target||!alive(state,target)||distance(u,target)>st.range||!attackLine(u,target,state.arena,st))return false;
 const direction=angle??Math.atan2(target.y-u.y,target.x-u.x),id=state.nextAttackId++,scaled={...st,damage:st.damage*factor};
 if(st.delivery==='projectile')spawnProjectileVolley(state,u,target,scaled,direction,id,false,false,null,'echo');
 else for(const t of meleeAttackTargets(state,{...u,type},direction,scaled))strike(state,u,t,scaled.damage,attacks,id,'echo',scaled);
 return true;
}
function pushTo(state,u,p,key,source){
 const before={x:u.x,y:u.y};u.x=p.x;u.y=p.y;markActionPosition(state,u);resetNav(u);
 state.visualEvents.push({kind:'mobility',ability:key,sourceId:source.id,owner:u.owner,type:u.type,x:before.x,y:before.y,toX:u.x,toY:u.y});
}
// Hook uses the ordinary swept projectile lane, but resolves control rather than damage.
function launchHook(state,u,target){
 const angle=Math.atan2(target.y-u.y,target.x-u.x),def=CAST_UTILITIES.hook,st=stats(u),range=castReach(u,'hook',st);
 const volley={hitIds:new Set(),attackId:state.nextAttackId++,origin:{x:u.x,y:u.y},direction:angle,utility:'hook'};
 const headings=volleyHeadings(angle,st.projectiles);
 for(const [lane,heading] of headings.entries())(state.projectiles||=[]).push({id:state.nextProjectileId++,utility:'hook',owner:u.owner,source:u,aimedAtId:target.id,lane,landedCount:0,x:u.x,y:u.y,vx:Math.cos(heading),vy:Math.sin(heading),speed:def.speed*(1+.25*(u.chassis.mods.velocity||0)),remaining:range,originalRange:range,segmentDistance:0,distanceTraveled:0,radius:4+3*Math.max(0,st.area),damage:0,penetration:0,bounces:Math.min(2,u.chassis.mods.ricochet||0),hookCorners:[],hitIds:new Set(),volley});
}
export function resolveHookContact(state,shot,target){
 const u=shot.source;
 if(!alive(state,u)||!alive(state,target)||target.hookPull||shot.volley.hitIds.has(target.id))return false;
 if(target.evadingUntil>state.time){if(state.combatLog)recordCombatEvent(state,'evade',u.id,target.id,'hook');measure(state,u,'hook','evaded');if(target.combatStats)target.combatStats.evaded++;state.visualEvents.push({kind:'moduleCue',cue:'evade',x:target.x,y:target.y,targetId:target.id,owner:target.owner});return false;}
 const p=hookDestination(state,u,target);if(!p)return false;
 shot.volley.hitIds.add(target.id);
 target.hookPull={sourceId:u.id,remaining:distance(target,p),until:state.time+.24,speed:distance(target,p)/.20};
 target.ricochetStunUntil=Math.max(target.ricochetStunUntil||0,state.time+.4);
 target.attack=null;target.cast=null;target.followthroughCommit=null;delete target.followthroughStepStart;target.flankBonusPending=null;delete target.interceptHold;target.disengageUntil=0;resetNav(target);stop(target);
 cue(state,u,'hook','latch',target);measure(state,u,'hook','stunSeconds',.4);measure(state,u,'hook','contacts');return true;
}
function advanceHookPull(state,target,dt){
 const pull=target.hookPull;if(!pull)return;
 const u=state.units.find(v=>v.id===pull.sourceId),end=()=>{delete target.hookPull;};
 if(!alive(state,u)||!alive(state,target)||state.time>pull.until+1e-8){end();return;}
 const d=distance(u,target),gap=radiusOf(u)+radiusOf(target)+6;
 let length=Math.min(pull.remaining,pull.speed*dt,d-gap);
 if(length<=.01){end();return;}
 // Revalidate every step against live blockers; never move through a solid or another fighter.
 let p=null;
 for(let n=length;n>.01;n*=.5){const q={x:target.x+(u.x-target.x)*n/d,y:target.y+(u.y-target.y)*n/d};if(legalMove(state,target,q)){p=q;length=n;break;}}
 if(!p){end();return;}
 target.x=p.x;target.y=p.y;pull.remaining-=length;resetNav(target);stop(target);measure(state,u,'hook','pullDistance',length);
 if(pull.remaining<=.01)end();
}
function release(state,u,cast,attacks){
 const {key}=cast,def=CAST_UTILITIES[key],st=stats(u),target=state.units.find(v=>v.id===cast.targetId),enemy=state.units.find(v=>v.id===cast.enemyId);
 const valid=visible(state,u,target,castReach(u,key,st)),now=state.time;
 const origin={fromX:u.x,fromY:u.y,targetFromX:target?.x??u.x,targetFromY:target?.y??u.y};
 let done=false;
 switch(key){
 case 'hook':if(valid&&target.owner!==u.owner){launchHook(state,u,target);done=true;}break;
 case 'whirlwind':{
  const id=state.nextAttackId++;
  for(const t of opponents(state,u))if(visible(state,u,t,castReach(u,key,st)+radiusOf(t))){strike(state,u,t,st.damage*.65,attacks,id,key);done=true;}
  break;
 }
 case 'phantom':if(valid&&target.owner!==u.owner){strike(state,u,target,st.damage*.55,attacks,state.nextAttackId++,key);done=true;}break;
 case 'quake':if(valid&&target.owner!==u.owner){
  state.zones.push({x:target.x,y:target.y,owner:u.owner,source:u,radius:castArea(u,key,54),dps:4,spellSlow:.20,spellKey:'quake',until:now+2.5});done=true;
 }break;
 case 'suppress':if(valid&&target.owner!==u.owner){target.suppressedUntil=now+1.8;target.cast=null;done=true;}break;
 case 'exchange':if(target&&displacementScore(state,u,target,key,u,opponents(state,u),0)>.12){
  const p={x:u.x,y:u.y},q={x:target.x,y:target.y};
  pushTo(state,u,q,key,u);pushTo(state,target,p,key,u);done=true;
 }break;
 case 'tether':if(valid&&target.owner!==u.owner){u.tether={targetId:target.id,until:now+2.4,range:castReach(u,key,st)+15};done=true;}break;
 case 'echo':u.echoUntil=now+3;done=true;break;
 case 'hex':if(valid&&target.owner!==u.owner){morph(state,target,-1,3);target.hexUntil=now+3;target.hexSourceId=u.id;done=true;}break;
 case 'stasis':u.stasisUntil=now+1.15;u.attack=null;stop(u);done=true;break;
 case 'summon':{
  const p=target&&eligibleFallen(state,u,target)&&raisePoint(state,target);
  if(p&&summonCapacityAvailable(state,u)){
   const c=makeChassis(target.type);c.aiPolicy='shambler';
   c.mods.hp=(target.maxHp*.5-CHASSIS[target.type].hp)/20;
   c.mods.damage=(stats(target).damage*.25-CHASSIS[target.type].damage)/2;
   const id=state.nextSummonId??10000;state.nextSummonId=id+1;
   const v=initializeUnit(c,u.owner,id,1,p,state.arena,state.random);
   v.summonedBy=u.id;v.spawnedAt=now;v.bodyModOverride='withered';v.stateTime=now;
   v.raisedFromId=target.id;v.appearanceOwner=target.appearanceOwner??target.owner;
   if(target.menuOutfitOverride)v.menuOutfitOverride=target.menuOutfitOverride;
   target.raisedWithered=true;v.facing=target.facing;
   state.units.push(v);cue(state,u,key,'summoned',v,{fallenId:target.id});measure(state,u,key,'raised');done=true;
  }break;
 }
 case 'enlarge':if(valid&&target.owner===u.owner&&target!==u){morph(state,target,1,3);done=true;}break;
 }
 if(done){cue(state,u,key,'release',target||u,origin);measure(state,u,key,'castReleased');}
 else{cue(state,u,key,'fizzle',target||u);measure(state,u,key,'castFizzled');}
}
export function advanceCast(state,u,attacks){
 if(!u.cast)return false;
 if(castSuppressed(state,u)||u.ricochetStunUntil>state.time){u.cast=null;return false;}
 stop(u);
 if(state.time+1e-8>=u.cast.until){const cast=u.cast;u.cast=null;release(state,u,cast,attacks);}
 return true;
}
// Delayed actions and persistent spell damage enter the same hit pipeline.
// This function never starts another cast or duplicates an echo.
export function castAftermath(state,dt,attacks){
 for(const u of state.units){
  if(u.hp<=0){u.tether=null;u.echoPending=null;delete u.hookPull;continue;}
  advanceHookPull(state,u,dt);
  if(castSuppressed(state,u)){
   for(const cds of [u.mobilityCd,u.reactionCd])for(const key of Object.keys(cds||{}))if(cds[key]>state.time-dt)cds[key]+=dt;
  }
  if(u.tether){
   const t=state.units.find(v=>v.id===u.tether.targetId);
   if(u.tether.until<=state.time||!visible(state,u,t,u.tether.range??145)||inStasis(state,u))u.tether=null;
   else {const damage=4*dt;attacks.push({source:u,target:t,damage,rawDamage:damage,indirect:true,moduleDamage:{tether:damage}});}
  }
  if(u.echoPending?.at<=state.time){
   const pending=u.echoPending;u.echoPending=null;
   const target=state.units.find(v=>v.id===pending.targetId);
   if(!inStasis(state,u)&&patternedAttack(state,u,target,stats(u),u.type,.55,attacks,pending.direction)){applyAttackRally(state,u,abilityProc('echo'));cue(state,u,'echo','release',target,{echoAttack:true});measure(state,u,'echo','echoAttackReleased');}
  }
 }
}
