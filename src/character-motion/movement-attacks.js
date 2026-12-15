import {readyPoseKey,ARMORY_ACTION_POSES} from './action-poses.js?v=2026-12-13-recruit-catchup-614';
import {mobilityKeys,sampleArmoryMobility} from './mobility.js?v=2026-12-13-recruit-catchup-614';
import {segment} from './interpolation.js?v=2026-12-13-recruit-catchup-614';
import {normalizeArmoryPose} from './pose-library.js?v=2026-12-13-recruit-catchup-614';
// Cosmetic paired attacks: only a real attack beginning after the corresponding
// movement event can select one. A release never advances the simulation clock.
export const ARMORY_MOVEMENT_ATTACKS=Object.freeze(['dash','flank','backstep']);
export function movementAttackKeys(type,ability){
 const ready=readyPoseKey(type),burst=mobilityKeys(type,ability)[2],landing=mobilityKeys(type,ability)[3];
 const release=ARMORY_ACTION_POSES[type][5],follow=ARMORY_ACTION_POSES[type][6];
 // Both ranged implements share the canonical release socket. Distinct
 // openers and follow-through surround it, never offset the projectile.
 if(type==='ranged'){
  const aim={...burst,nearShape:'bent',nearHand:5,farShape:'raised',bowDraw:true,weaponAngle:-1.55};
  if(ability==='dash')return [ready,burst,{...aim,bodyAngle:.23,upperX:9,upperY:5},release,{...landing,bodyAngle:.10,upperX:6,nearHand:6,nearShape:'extended',near:-.24,farShape:'raised'},ready];
  if(ability==='flank')return [ready,burst,{...aim,bodyAngle:-.10,bodyLift:10,near:-.42,far:-.52},release,{...landing,bodyAngle:.14,upperX:4,nearHand:2,farShape:'extended',far:-.45,clothAngle:.25},ready];
  return [ready,burst,{...aim,bodyAngle:-.24,bodyLift:6,upperX:-9,far:-.68},release,{...landing,bodyAngle:-.20,nearHand:2,farShape:'raised',far:-.50,clothAngle:.26},ready];
 }
 if(ability==='dash')return [ready,burst,{...burst,bodyAngle:.32,bodyScaleY:.84,nearShape:'backswing',near:1.28,weaponAngle:2.65,front:true},
  {...release,bodyAngle:.28,upperX:14,upperY:8,legs:4,nearShape:'extended',near:-.27,weaponAngle:.24},
  {...landing,nearShape:'bent',near:.26,weaponAngle:1.05,front:true},ready];
 if(ability==='flank')return [ready,burst,{...burst,bodyLift:12,bodyAngle:-.13,nearShape:'backswing',near:1.65,weaponAngle:-1.32,front:true},
  {...release,bodyAngle:.32,upperX:11,upperY:10,legs:4,near:-.42,weaponAngle:-.47},
  {...follow,bodyAngle:.14,upperX:5,weaponAngle:.88,clothAngle:.31},ready];
 return [ready,burst,{...burst,bodyLift:8,bodyAngle:-.23,nearShape:'extended',near:-.48,weaponAngle:-.58,front:true},
  {...release,bodyAngle:-.13,upperX:-5,upperY:5,legs:4,near:-.50,weaponAngle:-.10},
  {...landing,nearShape:'bent',near:.12,weaponAngle:.46,front:true},ready];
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
