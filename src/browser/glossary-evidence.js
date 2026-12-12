import {KNOCKBACK_PER_STACK,STEADFAST_PER_STACK,ANCHOR_TRAVERSAL_STABILITY,MAX_TRAVERSAL_STABILITY} from '../engine/config.js?v=engine-360-r16';
// Observed teaching outcomes only. Never synthesize an effect for the presentation.
import {stats,attackWindup,targetScoreDetails,ATTACK_TIMING,PROJECTILE_SPEED,PROJECTILE_RADIUS} from '../simulation.js?v=engine-360-r16';
import {utilityRechargeSeconds,utilityRechargeCopies} from '../engine/tactical-appraisal.js?v=engine-360-r16';
import {timingCooldown} from '../engine/utility-timing.js?v=engine-360-r16';
import {interceptCooldown,interceptRange} from '../engine/intercept.js?v=engine-360-r16';
import {TACTIC_DEFINITIONS} from '../engine/module-registry.js?v=engine-360-r16';
import {CAST_UTILITIES} from '../engine/cast-definitions.js?v=engine-360-r16';
const fmt=n=>String(Number(n.toFixed(2)));
const units=b=>b.units.filter(u=>u.owner!==0);
export function initialRule(card,b,control){
 const u=b.units[0],v=control.units[0],s=stats(u),z=stats(v),k=card.key;
 const labels={hp:'Max HP',damage:'Base attack damage',speed:'Movement speed',range:'Reach',defense:'Defense',radius:'Body radius',rate:'Attack interval'};
 const changes=Object.entries(labels).filter(([key])=>Math.abs(s[key]-z[key])>1e-7).map(([key,label])=>label+': '+fmt(z[key])+' → '+fmt(s[key])+(key==='rate'?'s':''));
 if(k==='anchor'||k==='steadfast')changes.push('Active traversal budget increase: +'+fmt((k==='anchor'?ANCHOR_TRAVERSAL_STABILITY:Math.min(MAX_TRAVERSAL_STABILITY,STEADFAST_PER_STACK*u.chassis.mods.steadfast))*100)+'%');
 if(k==='intercept')changes.push('Movement budget: '+fmt(interceptRange(u))+' units · recharge: '+fmt(interceptCooldown(u))+'s · push costs 2× distance before resistance');
 if(k==='followthrough')changes.push('Active Anchor / Steadfast can increase required traversal budget by up to '+fmt(MAX_TRAVERSAL_STABILITY*100)+'%');
 if(k==='knockback')changes.push('Nominal push per hit: '+fmt(z.knockback*KNOCKBACK_PER_STACK)+' → '+fmt(s.knockback*KNOCKBACK_PER_STACK)+' units');
 if(k==='velocity')changes.push(u.type==='ranged'?'Projectile speed: '+PROJECTILE_SPEED+' → '+fmt(PROJECTILE_SPEED*(1+.25*u.chassis.mods.velocity)):'Windup: '+fmt(attackWindup(v))+'s → '+fmt(attackWindup(u))+'s');
 if(k==='projectiles')changes.push('Attack lanes: '+z.projectiles+' → '+s.projectiles);
 if(k==='piercing')changes.push('Additional possible contacts per lane: '+z.piercing+' → '+s.piercing);
 if(k==='area')changes.push(u.type==='ranged'?'Projectile radius: '+PROJECTILE_RADIUS+' → '+fmt(PROJECTILE_RADIUS+3*s.area):'Melee arc: '+ATTACK_TIMING[u.type].arc+'° → '+fmt(ATTACK_TIMING[u.type].arc+12*s.area)+'°; extra reach: '+fmt(9*s.area));
 if(card.kind==='unit')changes.unshift('Squad size: '+control.players[0].squad.length+' → '+b.players[0].squad.length);
 if(k==='pathfinder'){
  const base=timingCooldown('dash',5,'balanced');
  changes.push('Dash recharge: '+fmt(utilityRechargeSeconds(base,v,'dash'))+'s → '+fmt(utilityRechargeSeconds(base,u,'dash'))+'s');
 }
 if(card.kind==='target'){
  const tactic=TACTIC_DEFINITIONS[k];
  if(tactic&&Object.keys(tactic.weights).length)changes.push('AI weight adjustments: '+Object.entries(tactic.weights).map(([name,val])=>name.replace(/([A-Z])/g,' $1').toLowerCase()+' +'+val).join(' · '));
  if(tactic&&Object.keys(tactic.maneuver).length)changes.push('Enabled maneuvers: '+Object.entries(tactic.maneuver).filter(([,v])=>v).map(([name])=>name).join(', '));
 }
 return changes;
}
export function observeBenefit(card,b,previous=null){
 const u=b.units[0],k=card.key,s=stats(u),tele=b.moduleTelemetry?.[u.id]?.[k]||{},damage=u.combatStats?.moduleDamage?.[k]||0,delivered=u.combatStats?.moduleHits?.[k]||0;
 const ev=(kind,pred=()=>true)=>b.visualEvents.find(e=>e.kind===kind&&pred(e));
 const enemies=units(b),allies=b.units.filter(a=>a.owner===0&&a!==u);
 const result=(label,value=1)=>({label,value,tick:b.tick});
 
 if(CAST_UTILITIES[k]){
  if(k==='summon')return tele.raised?result('Fallen fighter raised as a permanent Withered',tele.raised):null;
  if(k==='echo')return tele.echoAttackReleased?result('Echo attack released',tele.echoAttackReleased):null;
  if(k==='hook')return tele.stunSeconds?result('Opponent pulled and stunned for 0.4s',tele.stunSeconds):null;
  if(k==='hex')return tele.nominalAmplifiedDamage?result(fmt(tele.nominalAmplifiedDamage)+' potential bonus damage from Hex',tele.nominalAmplifiedDamage):null;
  return tele.castReleased?result(card.title+' successfully resolved · '+tele.castReleased+' cast(s)',tele.castReleased):null;
 }
 if(card.kind==='unit')return result('Additional recruit deployed: '+card.title,b.players[0].squad.length-1);
 if(card.kind==='morphology')return result('Body radius '+fmt(s.radius)+' · max HP '+fmt(s.hp)+' · speed '+fmt(s.speed));
 if(k==='pathfinder'){
  const remaining=Math.max(0,(u.mobilityCd.dash||0)-b.time),activated=b.moduleTelemetry?.[u.id]?.dash?.activations||0;
  const base=timingCooldown('dash',5,'balanced'),normal=base/Math.max(1,u.chassis.mods.dash||0);
  if(activated&&utilityRechargeCopies(u,'dash')>u.chassis.mods.dash&&remaining>0&&remaining<=utilityRechargeSeconds(base,u,'dash')+1e-7)return result('Dash activated · '+fmt(remaining)+'s remaining (normal recharge '+fmt(normal)+'s)',normal-utilityRechargeSeconds(base,u,'dash'));
  return null;
 }
 if(k==='recuperation'){
  const recovered= b.visualEvents.filter(e=>e.ability==='regen'&&e.targetId===u.id).reduce((n,e)=>n+e.value,0);
  if(u.objectivePlan?.kind==='recuperate'&&recovered>0)return result('Chose safe withdrawal · '+fmt((previous?.value||0)+recovered)+' HP restored by Regeneration',(previous?.value||0)+recovered);
  return null;
 }
 if(k==='opportunist'){
  if(u.objectivePlan?.kind==='observe')return result('Deliberately observing a separate rival engagement');
  if(previous&&u.objectivePlan?.kind==='engage')return result('Observation ended · re-engaging');
  return null;
 }
 if(card.kind==='target'){
  const e=enemies.find(a=>a.id===u.focus);
  if(!e)return null;
  // Compare the same live engagement with only this module's draft changes removed.
  const t=TACTIC_DEFINITIONS[k],chassis={...u.chassis,weights:{...u.chassis.weights},mods:{...u.chassis.mods},tactics:{...u.chassis.tactics}};
  for(const [name,val] of Object.entries(t.weights))chassis.weights[name]-=val;
  for(const [name,val] of Object.entries(t.stats))chassis.mods[name]-=val;
  delete chassis.tactics[k];
  const plain={...u,chassis},a=targetScoreDetails(b,u,e),z=targetScoreDetails(b,plain,e),diff=a.total-z.total;
  if(Math.abs(diff)>1e-5)return result('Chosen '+e.type+' · actual engagement score '+fmt(z.total)+' → '+fmt(a.total)+(u.holdingPosition?' · holding position':''),Math.abs(diff));
  return null;
 }
 if(k==='regen'||k==='siphon'){const heal=ev('heal',e=>e.ability===k&&e.targetId===u.id);if(heal){const value=(previous?.value||0)+heal.value;return result(fmt(value)+' HP actually restored',value);}return null;}
 if(k==='chain'){const hit=ev('chain',e=>e.owner===0);if(hit)return result('Chain transferred to an additional opponent');}
 if(['precision','momentum','resonance','retaliation'].includes(k)&&damage>0)return result(fmt(damage)+' bonus damage credited',damage);
 if(k==='expose'){
  const allyDamage=allies.reduce((n,a)=>n+(a.combatStats?.moduleDamage?.expose||0),0);
  if(allyDamage>0)return result(fmt(allyDamage)+' bonus damage credited to the consuming ally',allyDamage);
 }
 if(k==='sunder'&&enemies.some(e=>e.effects?.sunderUntil>b.time))return result('Target defense reduced by '+Math.max(...enemies.map(e=>e.effects?.sunder||0)));
 if(k==='disruption'&&enemies.some(e=>e.effects?.slowUntil>b.time))return result('Target movement slow: '+fmt(100*Math.max(...enemies.map(e=>e.effects?.slowStrength||0)))+'%');
 if(k==='burning'&&enemies.some(e=>e.effects?.burn?.source===u))return result('Burn applied: '+fmt(enemies.find(e=>e.effects?.burn?.source===u).effects.burn.dps)+' HP/s');
 if(k==='hazardous'&&b.zones.some(z=>z.source===u&&z.dps>0))return result('Damaging ground created: '+fmt(b.zones.find(z=>z.source===u&&z.dps>0).dps)+' HP/s');
 if(k==='taunt'&&enemies.some(e=>e.tauntedBy===u.id&&e.tauntedUntil>b.time))return result('Target temporarily forced to focus the blue fighter');
 if(k==='rally'&&tele.allyApplications>0)return result('Nearby ally received +8% movement speed',tele.allyApplications);
 if(k==='aegis'&&tele.shieldApplications>0)return result('12 HP shield granted'+(tele.damageAbsorbed?' · '+fmt(tele.damageAbsorbed)+' damage absorbed':''),tele.shieldApplications+(tele.damageAbsorbed||0));
 if(k==='inspiration'&&tele.cooldownSecondsSaved>0)return result(fmt(tele.cooldownSecondsSaved)+' seconds of ally cooldown saved',tele.cooldownSecondsSaved);
 if(k==='coordinated'&&u.livingAllies>0)return result('Ally alive: HP, damage, speed, attack frequency and reach boosted');
 if(k==='resolve'&&tele.slowFractionSecondsAvoided>0)return result('Active slow reduced by 80% · defense '+s.defense,tele.slowFractionSecondsAvoided);
 if(k==='steadfast'&&tele.traversalsPrevented)return result('Steadfast blocked traversal · '+fmt(tele.extraTraversalBudget)+' extra budget required',tele.traversalsPrevented);
 if(k==='fortify'&&u.fortifyUntil>b.time)return result('Defense rose to '+s.defense);
 if(k==='anchor'&&tele.traversalsPrevented)return result('Anchor blocked traversal · '+fmt(tele.extraTraversalBudget)+' extra budget required',tele.traversalsPrevented);
 if(k==='bulwark'&&u.bulwarkUntil>b.time)return result('Reactive defense rose to '+s.defense);
 if(k==='haste'&&u.hasteUntil>b.time)return result('Pursuit speed rose to '+fmt(s.speed));
 if(k==='focus'&&u.focusUntil>b.time)return result('Attack interval fell to '+fmt(s.rate)+'s');
 if(k==='wake'&&tele.patchesCreated>0)return result('Slowing trail created'+(tele.enemyPatchSeconds?' · opponent entered patch':''),tele.patchesCreated);
 if(k==='repulsion'&&tele.actualDisplacement>0)return result(fmt(tele.actualDisplacement)+' units of enemy displacement',tele.actualDisplacement);
 if(k==='intercept'&&tele.blocks>0)return result('Intercept blocked '+tele.blocks+' hit'+(tele.blocks===1?'':'s')+' · '+fmt(tele.damagePrevented||0)+' direct damage negated'+(tele.pushDistance?' · '+fmt(tele.pushDistance)+' units displaced':''),tele.blocks);
 if(['dash','dodge','backstep','flank'].includes(k)&&tele.activations>0)return result(card.title+' activated · '+fmt(tele.distance||0)+' units moved'+(tele.bonusAttacks?' · '+tele.bonusAttacks+' bonus attack':''),tele.activations+(tele.bonusAttacks||0));
 if(k==='followthrough'&&u.combatStats.followthroughBonus>0)return result('Full traversal completed · bonus attack released',u.combatStats.followthroughBonus);
 if(k==='disengage'&&u.disengageUntil>b.time)return result('Post-attack retreat triggered');
 if(k==='ricochet'&&(tele.bounces||tele.meleeSlides))return result(u.type==='ranged'?tele.bounces+' terrain rebound · renewed projectile range':fmt(tele.slideDistance||0)+' units of sideways displacement',tele.bounces||tele.meleeSlides);
 if(k==='patience'&&(tele.holdWithAttackAccessSeconds||tele.holdAwaitingApproachSeconds))return result('Holding preference active · '+fmt((tele.holdWithAttackAccessSeconds||0)+(tele.holdAwaitingApproachSeconds||0))+'s holding', (tele.holdWithAttackAccessSeconds||0)+(tele.holdAwaitingApproachSeconds||0));
 if(k==='restless'&&u.lastAttacked!=null&&b.time-u.lastAttackAt<3){
  const penalty=Math.min(2.4,.9*u.chassis.mods.restless)*Math.max(0,1-(b.time-u.lastAttackAt)/3);
  if(penalty>0)return result('Previously struck opponent targeting score reduced by '+fmt(penalty),penalty);
 }
 if(k==='knockback'&&tele.actualDisplacement>0)return result(fmt(tele.actualDisplacement)+' total units of actual knockback · '+fmt(KNOCKBACK_PER_STACK*u.chassis.mods.knockback)+' nominal per hit',tele.actualDisplacement);
 if(['area','range','piercing','projectiles'].includes(k)){
  if(delivered>0)return result(fmt(delivered)+' damage delivered by the expanded attack geometry',delivered+1);
  const shots=b.projectiles.filter(p=>p.source===u);
  if(k==='projectiles'&&shots.some(p=>p.lane>0))return result(shots.length+' projectiles launched across multiple lanes');
  if(k==='projectiles'&&u.type!=='ranged'&&ev('attackRelease',e=>e.sourceId===u.id))return result(s.projectiles+' melee lanes released');
  if(k==='area'&&shots.some(p=>p.radius>PROJECTILE_RADIUS))return result('Projectile collision radius '+fmt(shots[0].radius));
  if(k==='range'&&shots.some(p=>p.originalRange>160))return result('Projectile travel allowance '+fmt(shots[0].originalRange));
 }
 if(k==='velocity'&&(tele.releases||tele.projectilesLaunched))return result(u.type==='ranged'?'Projectile speed '+fmt(PROJECTILE_SPEED*(1+.25*u.chassis.mods.velocity)):'Attack released with shorter windup');
 return null;
}
