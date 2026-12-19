import {readyPoseKey as readyPose} from '../action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {TAU} from '../math.js?v=2026-12-18-movement-efficiency-6114';
import {segment,blendPoses} from '../interpolation.js?v=2026-12-18-movement-efficiency-6114';
// Eight authored contact/down/passing/up keys. Keep the same paired
// leg drawing throughout a cycle so changing source cells cannot teleport
// a planted boot. Each foot travels back under load and lifts on return.
const GAIT=Object.freeze([
 {nearLegX:10,farLegX:-10,upperX:2,upperY:0,near:-.17,far:.13,clothAngle:-.07},
 {nearLegX:5,farLegX:-12,farLegLift:5,farLegAngle:.12,upperX:3,upperY:8,near:-.10,far:.08,clothAngle:-.15},
 {nearLegX:0,farLegX:0,farLegLift:15,farLegAngle:.25,upperX:0,upperY:0,near:.03,far:-.02,clothAngle:-.06},
 {nearLegX:-6,farLegX:7,farLegLift:8,farLegAngle:.13,upperX:2,upperY:-5,near:.15,far:-.12,clothAngle:.06},
 {nearLegX:-10,farLegX:10,upperX:2,upperY:0,near:.17,far:-.13,clothAngle:.07},
 {nearLegX:-12,farLegX:5,nearLegLift:5,nearLegAngle:-.12,upperX:3,upperY:8,near:.10,far:-.08,clothAngle:.15},
 {nearLegX:0,farLegX:0,nearLegLift:15,nearLegAngle:-.25,upperX:0,upperY:0,near:-.03,far:.02,clothAngle:.06},
 {nearLegX:7,farLegX:-6,nearLegLift:8,nearLegAngle:-.13,upperX:2,upperY:-5,near:-.15,far:.12,clothAngle:-.06}
]);
function gaitKey(type,i){
 const ready=readyPose(type),k=GAIT[i],factor=type==='rogue'?1.22:type==='bruiser'?1.10:.95;
 return {...ready,...k,legs:3,upperX:(k.upperX||0)*factor,upperY:(k.upperY-5)*factor,
  nearLegX:k.nearLegX*factor,farLegX:k.farLegX*factor,
  nearLegLift:(k.nearLegLift||0)*factor,farLegLift:(k.farLegLift||0)*factor,
  near:ready.near+k.near*factor*1.7,far:ready.far+k.far*factor*1.4,
  bodyAngle:(type==='rogue'?.025:.055)+(i%4===1?.035:i%4===3?-.035:0),
  headAngle:i%4===1?.085:i%4===3?-.085:0,
  bodyScaleY:i%4===1?.96:i%4===3?1.03:1,bodyScaleX:i%4===1?1.03:1,
  weaponAngle:ready.weaponAngle+(type==='ranged'?.06:.16)*k.near/.17};
}
export function gaitPose(type,phase,weight){
 const q=(((phase/TAU+.5)%1+1)%1)*GAIT.length,i=Math.floor(q);
 const u=q-i; // Contact and passing silhouettes read on twos; brief single breakdown.
 const pose=segment(gaitKey(type,i),gaitKey(type,(i+1)%GAIT.length),u<.42?0:u<.76?.5:1,2);
 const w=weight<.12?0:weight<.37?.25:weight<.62?.5:weight<.85?.75:1;
 return w===1?pose:blendPoses(readyPose(type),pose,w);
}
