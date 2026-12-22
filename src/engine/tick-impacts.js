// Resolve contacts, damage, on-hit effects and displacement in tick order.
import {CHASSIS} from './config.js?v=engine-360-r16';
import {inStasis,hexDamageMultiplier,hitProc} from './cast-definitions.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {recordCombatEvent} from './combat-log.js?v=combat-log-1';
import {syncLivingAllies} from './stats.js?v=engine-360-r16';
import {resolveFollowthroughImpacts} from './followthrough.js?v=engine-360-r16';
import {resolveAttackModules,environmentalAttacks,applyRicochetSlide,applyKnockback} from './effects.js?v=engine-360-r16';
import {emitAttackOutcomes} from './attack-outcomes.js?v=engine-360-r16';

export function resolveTickImpacts(state,dt,attacks,projectilesBefore){
 // Evasion blocks impacts and their on-hit effects before any status is applied.
 const landed=attacks.filter(a=>{
  if(state.exploration?.canAttack?.(a.source,a.target)===false)return false;
  state.exploration?.aggression?.(a.source,a.target);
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
}
