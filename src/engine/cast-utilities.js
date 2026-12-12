// Shared deterministic cast-time utility actions. No new targeting policy.
import {CAST_UTILITIES,CAST_KEYS,castCooldown,castSuppressed,inStasis} from './cast-definitions.js?v=engine-360-r16';
import {radiusOf,CHASSIS,morphologyTier} from './config.js?v=engine-360-r16';
import {stats,makeChassis} from './stats.js?v=engine-360-r16';
import {initializeUnit} from './round.js?v=engine-360-r16';
import {distance,clearLine,attackLine,bound,rectHit,clamp} from './geometry.js?v=engine-360-r16';
import {physicalLineClear} from './navigation.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {meleeAttackTargets} from './attack-geometry.js?v=engine-360-r16';
import {spawnProjectileVolley} from './projectiles.js?v=engine-360-r16';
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
 return p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&
 !terrainLayer(state.arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o))&&
 !state.units.some(v=>v!==u&&v!==ignore&&v.hp>0&&distance(p,v)<radiusOf(u)+radiusOf(v)+5-1e-7);
}
function legalMove(state,u,p,ignore=null){
 return legalPoint(state,u,p,ignore)&&physicalLineClear(u,p,state.arena,radiusOf(u)+3,true);
}
function morph(state,u,tier,duration){
 const ratio=u.hp/u.maxHp;u.spellMorphTier=tier;u.spellMorphUntil=state.time+duration;
 u.maxHp=stats(u).hp;u.hp=ratio*u.maxHp;bound(u,state.arena);resetNav(u);
}
export function expireSummons(state){
 for(const u of state.units)if(u.hp>0&&u.summonedBy!=null&&
 (u.summonUntil<=state.time||!state.units.some(v=>v.id===u.summonedBy&&v.hp>0))){
  u.hp=0;u.reported=true;
  cue(state,u,'summon','expire');
 }
}
export function advanceCastEffects(state){
 expireSummons(state);
 for(const u of state.units){
  if(u.spellMorphTier!=null&&u.spellMorphUntil<=state.time){
   const ratio=u.hp/u.maxHp;delete u.spellMorphTier;delete u.spellMorphUntil;
   if(u.hp>0){u.maxHp=stats(u).hp;u.hp=ratio*u.maxHp;bound(u,state.arena);resetNav(u);}
  }
 }
}
function summonPoint(state,u,target){
 const angle=Math.atan2((target?.y??u.y)-u.y,(target?.x??u.x+1)-u.x);
 // Probe ordinary chassis clearance; never insert inside actors or walls.
 const probe={type:'bruiser',chassis:makeChassis('bruiser'),x:u.x,y:u.y};
 const gap=radiusOf(probe)+radiusOf(u)+10;
 for(const off of [0,.65,-.65,1.3,-1.3,2.2,-2.2,Math.PI]){
  const p={x:u.x+Math.cos(angle+off)*gap,y:u.y+Math.sin(angle+off)*gap};
  if(legalPoint(state,probe,p,u)&&physicalLineClear(u,p,state.arena,radiusOf(probe)+3,true))return p;
 }
 return null;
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
function hasActivated(v){
 return v.chassis.passives.some(k=>CAST_KEYS.includes(k)||['dash','dodge','backstep','flank','intercept','bulwark','haste','focus','aegis','anchor','repulsion'].includes(k));
}
function castTarget(state,u,key,target,st,enemies,awareness){
 const def=CAST_UTILITIES[key],now=state.time;
 const near=enemies.filter(v=>visible(state,u,v,def.range||st.range));
 const pick=near.includes(target)?target:near[0];
 switch(key){
 case 'hook':{
  // Bring an opponent into effective melee reach, not onto an exposed archer.
  const melee=[u,...allies(state,u)].filter(v=>v.type!=='ranged');
  return near.find(v=>{const p=hookDestination(state,u,v);return p&&melee.some(a=>distance(a,v)>stats(a).range+5&&distance(a,p)<=stats(a).range+8);});
 }
 case 'whirlwind':return near.length>=2||near.length&&u.cd>.25?near[0]:null;
 case 'phantom':return pick;
 case 'quake':return near.find(v=>distance(v,u)<=st.range+35||near.some(a=>a!==v&&distance(a,v)<54))||null;
 case 'suppress':return near.find(v=>hasActivated(v)&&!(v.suppressedUntil>now))||null;
 case 'exchange':return near.find(v=>exchangeLegal(state,u,v)&&
  ((v.type==='ranged'&&allies(state,u).some(a=>a.type!=='ranged'&&distance(a,u)<stats(a).range+12&&distance(a,v)>stats(a).range))||
  (u.type==='ranged'&&enemies.some(e=>e!==v&&distance(e,u)<65)&&enemies.filter(e=>e!==v&&distance(e,v)<65).length===0)))||null;
 case 'tether':return !u.tether&&pick;
 case 'echo':return !u.echoPending&&!(u.echoUntil>now)&&target&&distance(u,target)<=st.range+25&&clearLine(u,target,state.arena)?target:null;
 case 'ricochetstep':return near.length>=2?near[0]:null;
 case 'hex':return near.find(v=>morphologyTier(v)>=0&&!(v.spellMorphUntil>now))||null;
 case 'stasis':return (awareness.incoming>=Math.max(8,u.hp*.24)||u.hp/u.maxHp<.25&&awareness.close.length>=2)?u:null;
 case 'mirror':return allies(state,u).find(a=>a.type!==u.type&&distance(u,a)<=160&&near.some(v=>attackLine(u,v,state.arena,{...st,delivery:stats(a).delivery})&&distance(u,v)<=stats(a).range))||null;
 case 'summon':return target&&!state.units.some(v=>v.hp>0&&v.summonedBy===u.id)&&summonPoint(state,u,target)?u:null;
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
  if(['phantom','tether','echo','mirror'].includes(key)&&u.cd<=0&&target&&distance(u,target)<=st.range&&attackLine(u,target,state.arena,st))continue;
  u.cast={key,targetId:selected.id,enemyId:target?.id,until:state.time+def.cast};
  u.mobilityCd[key]=state.time+castCooldown(key,u.chassis.mods[key]);
  stop(u);cue(state,u,key,'windup',selected,{castSeconds:def.cast});measure(state,u,key,'castStarted');return true;
 }
 return false;
}
function strike(state,u,t,damage,attacks,attackId,st=stats(u)){
 attacks.push({source:u,target:t,rawDamage:damage,damage:Math.max(1,damage-stats(t).defense),knockback:st.knockback,taunt:st.taunt,attackId,attackOrigin:{x:u.x,y:u.y},attackDirection:Math.atan2(t.y-u.y,t.x-u.x)});
}
function patternedAttack(state,u,target,st,type,factor,attacks,angle=null){
 if(!target||!alive(state,target)||distance(u,target)>st.range||!attackLine(u,target,state.arena,st))return false;
 const direction=angle??Math.atan2(target.y-u.y,target.x-u.x),id=state.nextAttackId++,scaled={...st,damage:st.damage*factor};
 if(st.delivery==='projectile')spawnProjectileVolley(state,u,target,scaled,direction,id);
 else for(const t of meleeAttackTargets(state,{...u,type},direction,scaled))strike(state,u,t,scaled.damage,attacks,id,scaled);
 return true;
}
function pushTo(state,u,p,key,source){
 const before={x:u.x,y:u.y};u.x=p.x;u.y=p.y;resetNav(u);
 state.visualEvents.push({kind:'mobility',ability:key,sourceId:source.id,owner:u.owner,type:u.type,x:before.x,y:before.y,toX:u.x,toY:u.y});
}
function release(state,u,cast,attacks){
 const {key}=cast,def=CAST_UTILITIES[key],st=stats(u),target=state.units.find(v=>v.id===cast.targetId),enemy=state.units.find(v=>v.id===cast.enemyId);
 const valid=visible(state,u,target,def.range||st.range),now=state.time;
 let done=false;
 switch(key){
 case 'hook':{const p=valid&&hookDestination(state,u,target);if(p){pushTo(state,target,p,key,u);done=true;}break;}
 case 'whirlwind':{
  const id=state.nextAttackId++;
  for(const t of opponents(state,u))if(visible(state,u,t,def.range+radiusOf(t))){strike(state,u,t,st.damage*.65,attacks,id);done=true;}
  break;
 }
 case 'phantom':if(valid&&target.owner!==u.owner){strike(state,u,target,st.damage*.55,attacks,state.nextAttackId++);done=true;}break;
 case 'quake':if(valid&&target.owner!==u.owner){
  state.zones.push({x:target.x,y:target.y,owner:u.owner,source:u,radius:54,dps:4,spellSlow:.20,spellKey:'quake',until:now+2.5});done=true;
 }break;
 case 'suppress':if(valid&&target.owner!==u.owner){target.suppressedUntil=now+1.8;target.cast=null;done=true;}break;
 case 'exchange':if(target&&exchangeLegal(state,u,target)){
  const p={x:u.x,y:u.y},q={x:target.x,y:target.y};
  pushTo(state,u,q,key,u);pushTo(state,target,p,key,u);done=true;
 }break;
 case 'tether':if(valid&&target.owner!==u.owner){u.tether={targetId:target.id,until:now+2.4};done=true;}break;
 case 'echo':u.echoUntil=now+3;done=true;break;
 case 'ricochetstep':{
  const candidates=opponents(state,u).filter(v=>visible(state,u,v,def.range)).sort((a,b)=>distance(u,a)-distance(u,b)||a.id-b.id).slice(0,3);
  const id=state.nextAttackId++;
  for(const t of candidates){
   if(distance(u,t)>def.range)continue;
   const angle=Math.atan2(u.y-t.y,u.x-t.x),gap=radiusOf(u)+radiusOf(t)+6;
   const p={x:t.x+Math.cos(angle)*gap,y:t.y+Math.sin(angle)*gap};
   if(distance(u,p)>45||!legalMove(state,u,p))continue;
   pushTo(state,u,p,key,u);strike(state,u,t,st.damage*.45,attacks,id);done=true;
  }break;
 }
 case 'hex':if(valid&&target.owner!==u.owner){morph(state,target,-1,3);done=true;}break;
 case 'stasis':u.stasisUntil=now+1.15;u.attack=null;stop(u);done=true;break;
 case 'mirror':if(valid&&target.owner===u.owner&&enemy){
  const copy=stats(target);
  done=patternedAttack(state,u,enemy,{...st,range:copy.range,delivery:copy.delivery},target.type,.70,attacks);
 }break;
 case 'summon':{
  const p=summonPoint(state,u,enemy);
  if(p&&!state.units.some(v=>v.hp>0&&v.summonedBy===u.id)){
   const c=makeChassis('bruiser');c.aiPolicy='shambler';c.mods.hp=(28-CHASSIS.bruiser.hp)/20;c.mods.damage=(5-CHASSIS.bruiser.damage)/2;c.mods.speed=(45-CHASSIS.bruiser.speed)/18;
   const id=state.nextSummonId??10000;state.nextSummonId=id+1;
   const v=initializeUnit(c,u.owner,id,1,p,state.arena,state.random);
   v.summonedBy=u.id;v.summonUntil=now+7;v.bodyModOverride='withered';v.stateTime=now;
   state.units.push(v);cue(state,u,key,'summoned',v);done=true;
  }break;
 }
 case 'enlarge':if(valid&&target.owner===u.owner&&target!==u){morph(state,target,1,3);done=true;}break;
 }
 if(done){cue(state,u,key,'release',target||u);measure(state,u,key,'castReleased');}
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
  if(u.hp<=0){u.tether=null;u.echoPending=null;continue;}
  if(castSuppressed(state,u)){
   for(const cds of [u.mobilityCd,u.reactionCd])for(const key of Object.keys(cds||{}))if(cds[key]>state.time-dt)cds[key]+=dt;
  }
  if(u.tether){
   const t=state.units.find(v=>v.id===u.tether.targetId);
   if(u.tether.until<=state.time||!visible(state,u,t,145)||inStasis(state,u))u.tether=null;
   else {const damage=4*dt;attacks.push({source:u,target:t,damage,rawDamage:damage,indirect:true,moduleDamage:{tether:damage}});}
  }
  if(u.echoPending?.at<=state.time){
   const pending=u.echoPending;u.echoPending=null;
   const target=state.units.find(v=>v.id===pending.targetId);
   if(!inStasis(state,u)&&patternedAttack(state,u,target,stats(u),u.type,.55,attacks,pending.direction))cue(state,u,'echo','release',target);
  }
 }
}
