import {role,readyPoseKey} from '../action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {clamp} from '../math.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from '../pose-library.js?v=2026-12-18-movement-efficiency-6114';
import {segment} from '../interpolation.js?v=2026-12-18-movement-efficiency-6114';
// Shared airborne high five: wind up, launch, touch palms at the apex,
// then land before the presentation-only shuffle returns to the original spot.
export function sampleHighFive(type,t){
 type=role(type);t=clamp(t,0,1);const ready=readyPoseKey(type),lift=type==='ranged'?12:20;
 const base={...ready,legs:4,freeFarHand:true,farShape:'extended',farHand:2,headAngle:-.08};
 const prep={...base,far:-1.05,bodyAngle:-.08,upperY:12,bodyScaleY:.94,bodyScaleX:1.05,clothAngle:.12};
 const launch={...base,far:-.82,bodyAngle:.04,upperY:2,bodyLift:lift*.55,nearLegLift:7,farLegLift:5,clothAngle:.18};
 const contact={...base,far:-.38,bodyAngle:.06,upperX:4,upperY:3,bodyLift:lift,nearLegLift:12,farLegLift:9,nearLegX:7,farLegX:-5,clothAngle:-.18};
 const fall={...base,far:-1.0,bodyAngle:-.10,upperY:3,bodyLift:lift*.5,nearLegLift:6,farLegLift:4,clothAngle:.19};
 const land={...base,far:-.8,bodyAngle:.04,upperY:12,bodyScaleY:.94,bodyScaleX:1.05,clothAngle:-.14};
 if(t===0||t===1)return normalizeArmoryPose(ready);
 if(t<.19)return {...segment(ready,prep,t/.19,3),freeFarHand:true};
 if(t<.31)return segment(prep,launch,(t-.19)/.12,3);
 if(t<.42)return segment(launch,contact,(t-.31)/.11,3);
 if(t<.54)return normalizeArmoryPose(contact);
 if(t<.66)return segment(contact,fall,(t-.54)/.12,3);
 if(t<.79)return segment(fall,land,(t-.66)/.13,3);
 return {...segment(land,ready,(t-.79)/.21,3),...(t<.92?{freeFarHand:true}:{})};
}
