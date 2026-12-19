import {role,ARMORY_ACTION_POSES,readyPoseKey as readyPose,ARMORY_ATTACK_VARIANTS,armoryAttackVariant} from './action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {clamp} from './math.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from './pose-library.js?v=2026-12-18-movement-efficiency-6114';
import {blendPoses,segment} from './interpolation.js?v=2026-12-18-movement-efficiency-6114';
import {gaitPose} from './clips/walk.js?v=2026-12-18-movement-efficiency-6114';
import {sampleArmoryMobility,ARMORY_MOBILITY_DURATION,ARMORY_MOBILITY_LABELS} from './mobility.js?v=2026-12-18-movement-efficiency-6114';
import {movementAttackPose,ARMORY_MOVEMENT_ATTACKS} from './movement-attacks.js?v=2026-12-18-movement-efficiency-6114';
import {sampleArmoryEmote} from './emotes.js?v=2026-12-18-movement-efficiency-6114';
export function armoryMotionPose(piece,time,animate=true){
 const type=role(piece.type),p=ARMORY_ACTION_POSES[type],ready=readyPose(type);
 if(!animate)return normalizeArmoryPose(ready);
 // Reuse accepted chassis anticipation/recovery clips; never alter an actual attack socket.
 const cast=piece.visualCast,clock=piece.poseTime??time;
 if(!piece.attackPhase&&cast&&clock<cast.until&&clock>=cast.born){
  const duration=Math.max(.001,cast.until-cast.born);
  return armoryMotionPose({...piece,visualCast:undefined,visualAttackMobility:undefined,visualMobility:undefined,attackPhase:cast.phase,attackDuration:duration,poseElapsed:clock-cast.born},time,true);
 }
 const t=clamp((piece.poseElapsed??piece.attackElapsed??0)/Math.max(.001,piece.attackDuration||.2),0,1);
 const dodge=piece.visualMobility?.ability==='dodge'&&(piece.poseTime??time)-piece.visualMobility.born<(piece.visualMobility.duration||ARMORY_MOBILITY_DURATION.dodge);
 if(ARMORY_MOVEMENT_ATTACKS.includes(piece.visualAttackMobility)&&(piece.attackPhase==='windup'||piece.attackPhase==='recovery')&&!(dodge&&piece.attackPhase==='recovery'&&t>=.12))return movementAttackPose(type,piece.visualAttackMobility,piece.attackPhase,t,piece.visualAttackMobilityProgress??.22);
 const [anticipation,release,follow]=ARMORY_ATTACK_VARIANTS[type][armoryAttackVariant(type,piece.visualAttackVariant)];
 // Slow anticipation, a short readable hold, then a decisive release at
 // the engine phase change. Recovery spends longer settling than striking.
 if(piece.attackPhase==='windup'){
  // First load the feet and shoulders, then move into the held key.
  const load={...ready,upperX:(anticipation.upperX||0)*.5,upperY:5,bodyAngle:(anticipation.bodyAngle||0)*.5,legs:3,clothAngle:.06};
  if(t<.20)return segment(ready,load,t/.20,2);
  // Hold a readable silhouette but let the head and cloth finish settling
  // into the authored anticipation instead of freezing the entire figure.
  const poised={...anticipation,headAngle:(anticipation.headAngle||0)*.55,clothAngle:(anticipation.clothAngle||0)*.7,upperY:(anticipation.upperY||0)+2};
  // The full preparation is readable early, then the accessory settles.
  if(t<.43)return segment(load,poised,(t-.20)/.23,2);
  if(t<.68)return normalizeArmoryPose(poised);
  return segment(poised,anticipation,(t-.68)/.32,1);
 }
 const event=piece.visualMobility,emphatic=event&&['dash','backstep','flank'].includes(event.ability);
 const eventFresh=event&&(piece.poseTime??time)-event.born<(event.duration||ARMORY_MOBILITY_DURATION[event.ability]);
 // Never replace the actual contact pose. A discrete move that occurs
 // during the subsequent recovery must not be swallowed by that recovery.
 if(piece.attackPhase==='recovery'&&!(t>=.12&&eventFresh&&(event.ability==='dodge'||emphatic))){
  // Hold the authoritative action silhouette, then cut quickly to follow-through.
  if(t<.24)return normalizeArmoryPose(release);
  if(t<.36)return segment(release,follow,(t-.24)/.12,2);
  if(t<.54)return normalizeArmoryPose(follow);
  const rest=type==='rogue'?ready:p[7],settle={...rest,headAngle:(follow.headAngle||0)*-.35,clothAngle:(follow.clothAngle||0)*-.35,upperY:2};
  if(t<.80)return segment(follow,settle,(t-.54)/.26,2);
  return segment(settle,ready,(t-.80)/.20,2,true);
 }
 const weight=clamp(piece.motionBlend??(piece.moving?1:0),0,1);
 const gait=Number.isFinite(piece.gaitPhase)?piece.gaitPhase:0,base=gaitPose(type,gait,weight);
 const mobility=piece.visualMobility;
 if(piece.visualEmote&&!mobility){
  const em=piece.visualEmote,elapsed=em.progress??((piece.poseTime??time)-em.born)/em.duration;
  if(elapsed>=0&&elapsed<1){
   const pose=sampleArmoryEmote(type,em.id,elapsed);
   if(weight>.12){for(const field of ['legs','nearLegLift','farLegLift','nearLegAngle','farLegAngle','nearLegX','farLegX'])pose[field]=base[field];delete pose.bodyLift;}
   return normalizeArmoryPose(pose);
  }
 }
 if(mobility&&Object.hasOwn(ARMORY_MOBILITY_LABELS,mobility.ability)){
  const clock=piece.poseTime??time,elapsed=Math.max(0,clock-mobility.born),duration=mobility.duration||ARMORY_MOBILITY_DURATION[mobility.ability];
  // Discrete skills already moved the actor. Begin on the action pose;
  // the launch silhouette is rendered separately by the existing ghost.
  if(mobility.active){
   const stride=gaitPose(type,gait,1);
   // Sustained movement keeps its upper-body silhouette but cycles both
   // feet by distance. Never loop a single lifted boot.
   const upper=sampleArmoryMobility(type,mobility.ability,.22);
   for(const field of ['legs','nearLegLift','farLegLift','nearLegAngle','farLegAngle','nearLegX','farLegX'])upper[field]=stride[field];
   upper.upperY=(upper.upperY||0)*.65+(stride.upperY||0)*.5;
   for(const f of ['bodyLift','bodyScaleX','bodyScaleY'])upper[f]=stride[f];
   return blendPoses(base,normalizeArmoryPose(upper),weight<.12?0:weight<.37?.5:1);
  }
  const progress=(mobility.settling?.55:.22)+(mobility.settling?.45:.78)*elapsed/duration;
  if(progress<1){
   const pose=sampleArmoryMobility(type,mobility.ability,progress,base);
   if(mobility.ability==='dodge'&&pose.rollAngle&&Number.isFinite(mobility.dx)&&Math.abs(mobility.dx)>.1){
    const facing=Math.cos(piece.facing||0)<-.1?-1:1;
    if(mobility.dx*facing<0)pose.rollAngle=-pose.rollAngle;
   }
   return pose;
  }
 }
 return base;
}
