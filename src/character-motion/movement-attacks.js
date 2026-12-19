import {dashAttack} from './clips/dash-attack.js?v=2026-12-18-movement-efficiency-6114';
import {flankAttack} from './clips/flank-attack.js?v=2026-12-18-movement-efficiency-6114';
import {backstepAttack} from './clips/backstep-attack.js?v=2026-12-18-movement-efficiency-6114';
import {readyPoseKey,ARMORY_ACTION_POSES} from './action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {mobilityKeys,sampleArmoryMobility} from './mobility.js?v=2026-12-18-movement-efficiency-6114';
import {segment} from './interpolation.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from './pose-library.js?v=2026-12-18-movement-efficiency-6114';
// Cosmetic paired attacks: only a real attack beginning after the corresponding
// movement event can select one. A release never advances the simulation clock.
export const ARMORY_MOVEMENT_ATTACKS=Object.freeze(['dash','flank','backstep']);
export function movementAttackKeys(type,ability){
 const ready=readyPoseKey(type),burst=mobilityKeys(type,ability)[2],landing=mobilityKeys(type,ability)[3];
 const release=ARMORY_ACTION_POSES[type][5],follow=ARMORY_ACTION_POSES[type][6];
 // Both ranged implements retain the canonical release socket.
 const clip=ability==='dash'?dashAttack:ability==='flank'?flankAttack:backstepAttack;
 return clip({type,ready,burst,landing,release,follow});
}
export function movementAttackPose(type,ability,phase,t,entry=.22){
 const [ready,burst,load,release,follow,end]=movementAttackKeys(type,ability);
 if(phase==='windup'){
  // Finish the airborne opener early, then carry momentum into a planted
  // anticipation. The strike/release key is reserved for actual recovery.
  const planted={...load,bodyLift:0,bodyScaleY:Math.max(.90,load.bodyScaleY||1),upperY:6,nearLegLift:0,farLegLift:0,nearLegAngle:0,farLegAngle:0,legs:4,bodyAngle:(load.bodyAngle||0)*.65};
  const start=sampleArmoryMobility(type,ability,entry);
  // An attack beginning late in the movement must not restart a jump.
  // Blend from the observed mobility age and skip the airborne load when
  // its landing is already underway.
  const late=entry>.43,transition=late?.34:.24;
  if(t<transition)return segment(start,late?planted:load,t/transition,2);
  if(!late&&t<.58)return segment(load,planted,(t-.24)/.34,2);
  // Subtle shoulder/cloth settling rather than a frozen held cel.
  const poised={...planted,headAngle:(planted.headAngle||0)*.5,clothAngle:(planted.clothAngle||0)*.45,upperY:4};
  return t<.84?normalizeArmoryPose(planted):segment(planted,poised,(t-.84)/.16,1);
 }
 if(t<.22)return normalizeArmoryPose(release);
 // Fast follow-through, then a small counter-settle instead of a single
 // mechanical return. Keep the canonical contact frame untouched.
 const settle={...ready,bodyAngle:(follow.bodyAngle||0)*-.20,upperX:(follow.upperX||0)*.20,upperY:3,clothAngle:(follow.clothAngle||0)*-.40};
 if(t<.34)return segment(release,follow,(t-.22)/.12,2);
 if(t<.56)return normalizeArmoryPose(follow);
 if(t<.80)return segment(follow,settle,(t-.56)/.24,2);
 return segment(settle,end,(t-.80)/.20,2,true);
}
