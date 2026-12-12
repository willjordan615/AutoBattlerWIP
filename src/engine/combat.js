// Engine subsystem: combat. See AGENTS.md for ownership and test routes.
import {interceptMeleeRelease} from './intercept.js?v=engine-360-r16';
import {ATTACK_TIMING,CHASSIS,radiusOf,attackTimeScale,morphologyTier,PROJECTILE_RADIUS} from './config.js?v=engine-360-r16';
import {attackLine,distance,inRearSector,projectileLine} from './geometry.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {spawnProjectileVolley} from './projectiles.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {conditionalDisengage} from './movement-opportunity.js?v=engine-360-r16';

// Each firing cycle fans out into independent lanes. A lane can pierce deeper,
// but an enemy can only be hit once across all lanes in that cycle.
// Melee shape is locked during windup, then evaluated at the actual release.
import {meleeAttackTargets} from './attack-geometry.js?v=engine-360-r16';
export {meleeAttackTargets} from './attack-geometry.js?v=engine-360-r16';

export function attackWindup(u){const base=ATTACK_TIMING[u.type].windup*attackTimeScale(u);return u.type==='ranged'?base:base/ (1+.176470588*(u.chassis.mods.velocity||0));}
export function startAttack(state,u,target){
 if(u.attack||u.cd>0||!target||target.hp<=0)return false;
 const angle=Math.atan2(target.y-u.y,target.x-u.x);
 const profile=ATTACK_TIMING[u.type];
 u.facing=angle;
 u.attack={phase:'windup',elapsed:0,direction:angle,locked:false,targetId:target.id};
 return true;
}
// A voluntary ground cast is a normal committed attack, not a bonus release.
export function startGroundAttack(state,u,point,st,plan=null){
 if(u.attack||u.cd>0||st.delivery!=='projectile'||!u.chassis.mods.hazardous||!point||distance(u,point)>st.range||!attackLine(u,point,state.arena,st)||!projectileLine(u,point,state.arena,PROJECTILE_RADIUS+Math.max(0,st.area)*3))return false;
 u.facing=Math.atan2(point.y-u.y,point.x-u.x);
 u.attack={phase:'windup',elapsed:0,direction:u.facing,locked:false,targetId:null,groundPoint:{x:point.x,y:point.y}};
 measure(state,u,'hazardous','groundCastStarted');
 if(plan?.finishing){(u.groundFinishAttempts||={})[plan.targetId]=true;measure(state,u,'hazardous','finishingCastStarted');}
 return true;
}
export function advanceAttack(state,u,target,st,dt,attacks){
 const attack=u.attack;
 if(!attack)return;
 const profile=ATTACK_TIMING[u.type],timing=attackTimeScale(u);
 attack.elapsed+=dt;
 if(attack.phase==='windup'){
  if(!attack.locked){
   if(attack.groundPoint)attack.direction=Math.atan2(attack.groundPoint.y-u.y,attack.groundPoint.x-u.x);
   else if(target?.hp>0)attack.direction=Math.atan2(target.y-u.y,target.x-u.x);
   u.facing=attack.direction;
   if(attack.elapsed>=attackWindup(u)*profile.lock){
    attack.locked=true;
    state.visualEvents.push({kind:'attackCommit',x:u.x,y:u.y,owner:u.owner,
     type:u.type,sourceId:u.id,angle:attack.direction,reach:st.range,arc:profile.arc,area:st.area});
   }
  }
  // A melee interception must establish its position during the locked
  // windup, not retroactively replace the victim at release. Instant bonus
  // attacks have no observable windup and cannot trigger this reaction.
  if(attack.locked&&!attack.groundPoint&&st.delivery==='melee'&&!attack.flankBonus&&
     attack.interceptorId==null&&attack.elapsed+1e-8<attackWindup(u)){
   const {blocker}=interceptMeleeRelease(state,u,attack.direction,st,meleeAttackTargets(state,u,attack.direction,st));
   if(blocker){
    attack.interceptorId=blocker.id;
    blocker.interceptHold={sourceId:u.id};
    measure(state,blocker,'intercept','windupActivations');
    measure(state,blocker,'intercept','windupLeadSeconds',attackWindup(u)-attack.elapsed);
   }
  }
  if(attack.elapsed+1e-8<attackWindup(u))return;
  attack.phase='recovery';attack.elapsed=0;
  if(u.chassis.mods.velocity){measure(state,u,'velocity','releases');measure(state,u,'velocity','nominalWindupSecondsSaved',profile.windup*timing-attackWindup(u));}
  u.combatStats&&(u.combatStats.attacks++);
  // Semantic presentation event only; no change to simulation timing or RNG.
  // Only enemies inside the locked attack shape at release can be hit.
  const attackId=state.nextAttackId++;
  if(u.echoUntil>state.time&&!attack.groundPoint&&!attack.flankBonus&&!attack.followthroughBonus){u.echoPending={at:state.time+.30,targetId:target?.id??attack.targetId,direction:attack.direction};u.echoUntil=0;}
  state.visualEvents.push({kind:'attackRelease',attackId,delivery:st.delivery,sourceId:u.id,type:u.type,x:u.x,y:u.y,owner:u.owner,modifiers:{hazardous:!!u.chassis.mods.hazardous}});
  if(st.delivery==='projectile'){
   const dx=Math.cos(attack.direction),dy=Math.sin(attack.direction);
   if(attack.groundPoint){
    const p=attack.groundPoint,d=distance(u,p);
    if(d>1e-6&&d<=st.range&&attackLine(u,p,state.arena,st)&&projectileLine(u,p,state.arena,PROJECTILE_RADIUS+Math.max(0,st.area)*3)){
     spawnProjectileVolley(state,u,{id:null,x:p.x,y:p.y},st,Math.atan2(p.y-u.y,p.x-u.x),attackId,false,false,p);measure(state,u,'hazardous','groundCastReleased');
    }else measure(state,u,'hazardous','groundCastInvalidAtRelease');
   }else spawnProjectileVolley(state,u,{id:attack.targetId,x:u.x+dx*st.range,y:u.y+dy*st.range},st,attack.direction,attackId,!!attack.followthroughBonus,!!attack.flankBonus);
  }else{
   const victims=meleeAttackTargets(state,u,attack.direction,st);
   for(let i=0;i<victims.length;i++){
    const victim=victims[i];
    const bearing=Math.atan2(victim.y-u.y,victim.x-u.x);
    const diff=Math.abs(Math.atan2(Math.sin(bearing-attack.direction),Math.cos(bearing-attack.direction)));
    const radius=radiusOf(victim),dist=Math.max(1,distance(u,victim));
    const baseArc=ATTACK_TIMING[u.type].arc*Math.PI/360+
     Math.asin(Math.min(.98,radius/dist));
    const deliveredBy=[];
    if(i>0&&st.piercing>0)deliveredBy.push('piercing');
    // A spread lane can reach outside the original, unmodified attack cone.
    if(st.projectiles>1&&diff>baseArc&&st.area===0)deliveredBy.push('projectiles');
    if(st.area>0&&(diff>baseArc||dist>st.range+radius))deliveredBy.push('area');
    const naturalRange=CHASSIS[u.type].range*(1+.12*morphologyTier(u));
    if(st.range>naturalRange&&dist>naturalRange+st.area*9+radius)deliveredBy.push('range');
    attacks.push({source:u,target:victim,interceptBlocked:victim.id===attack.interceptorId,attackId,followthroughBonus:!!attack.followthroughBonus,...(attack.flankBonus?{flankBonus:true}:{}),attackOrigin:{x:u.x,y:u.y},attackDirection:attack.direction,rawDamage:st.damage,
     rearHit:inRearSector(victim,u.x-victim.x,u.y-victim.y),
     damage:Math.max(1,st.damage-stats(victim).defense),
     knockback:st.knockback,taunt:st.taunt,deliveredBy});
   }
  }
  if(u.chassis.mods.rally)for(const ally of state.units){if(ally!==u&&ally.hp>0&&ally.owner===u.owner&&distance(u,ally)<=110){ally.rallyUntil=state.time+1.2;ally.rallyStrength=Math.min(.3,.08*u.chassis.mods.rally);ally.rallySource=u.id;measure(state,u,'rally','allyApplications');if(state.opportunityCalibration==='refined'&&ally.objectivePlan?.kind==='benefit-position'&&ally.objectivePlan.allyId===u.id&&ally.objectivePlan.benefit==='rally')measure(state,ally,'opportunity','benefitRallyApplications');}}
  u.cd+=st.rate+profile.windup*timing-attackWindup(u);
  const conditional=u.chassis.utilityExperiment?.disengage??!u.chassis.utilityExperiment;
  const retreat=u.chassis.mods.disengage&&conditional&&!attack.followthroughBonus&&!attack.flankBonus&&!u.followthroughCommit?conditionalDisengage(state,u,target,st):0;
  if(u.chassis.mods.disengage&&!attack.flankBonus&&(!conditional||retreat)){
   u.disengageUntil=state.time+(conditional?retreat.time:.5);
   u.disengagePlan=conditional?retreat.dir:null;
   u.navigation=null;u.navProgress=null;
   state.visualEvents.push({kind:'reaction',ability:'disengage',sourceId:u.id,type:u.type,x:u.x,y:u.y,owner:u.owner});
  }
  return;
 }
 if(attack.phase==='recovery'&&attack.elapsed+1e-8>=profile.recovery*timing+profile.windup*timing-attackWindup(u))u.attack=null;
}
export function attackMovementMultiplier(u){
 if(!u.attack)return 1;
 const profile=ATTACK_TIMING[u.type];
 return u.attack.phase==='windup'?profile.windupMove:profile.recoveryMove;
}

// Flank earns one ordinary release without resetting the normal attack clock.
// Bonus releases retain ordinary hit geometry and on-hit effects, including
// Follow Through. That module's own cooldown and bonus guard bound the chain.
export function releaseFlankBonus(state,u,target,attacks,mode='revised'){
 if(u.hp<=0||target?.hp<=0||!target||target.owner===u.owner)return false;
 const st=stats(u);if(distance(u,target)>st.range||!attackLine(u,target,state.arena,st))return false;
 const prior=u.attack,cd=u.cd,facing=u.facing;u.attack=null;u.cd=0;
 if(!startAttack(state,u,target)){u.attack=prior;u.cd=cd;u.facing=facing;return false;}
 u.attack.flankBonus=true;advanceAttack(state,u,target,st,attackWindup(u),attacks);
 u.attack=prior;u.cd=cd;u.facing=facing;
 // Use the real restored attack clock, not the temporary bonus clock.
 if(mode==='balanced'&&u.chassis.mods.disengage&&!prior&&!u.followthroughCommit){
  const retreat=conditionalDisengage(state,u,target,st);
  if(retreat){u.disengageUntil=state.time+retreat.time;u.disengagePlan=retreat.dir;u.navigation=null;u.navProgress=null;state.visualEvents.push({kind:'reaction',ability:'disengage',sourceId:u.id,type:u.type,x:u.x,y:u.y,owner:u.owner});}
 }
 if(u.combatStats)u.combatStats.flankBonus=(u.combatStats.flankBonus||0)+1;
 return true;
}
