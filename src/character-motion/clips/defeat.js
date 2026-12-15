import {role,readyPoseKey} from '../action-poses.js?v=2026-12-13-recruit-catchup-614';
import {clamp} from '../math.js?v=2026-12-13-recruit-catchup-614';
import {normalizeArmoryPose} from '../pose-library.js?v=2026-12-13-recruit-catchup-614';
import {segment} from '../interpolation.js?v=2026-12-13-recruit-catchup-614';
// Non-graphic miniature exits use the same body/limb rig as the living art.
export function sampleArmoryDefeat(type,variant,t){
 type=role(type);t=clamp(t,0,1);const ready=readyPoseKey(type);
 const crouch={...ready,legs:4,upperY:14,bodyAngle:.12,bodyScaleY:.94,bodyScaleX:1.04,headAngle:-.18,clothAngle:.16};
 const poses={
  topple:[{...ready,bodyAngle:-.12,headAngle:.16}, {...ready,legs:3,nearLegLift:10,farLegLift:7,headAngle:.18,clothAngle:.25}],
  sideways:[{...ready,bodyAngle:.16,upperX:7,nearLegLift:10,headAngle:-.15}, {...ready,legs:4,nearLegLift:15,farLegLift:7,upperX:-5,clothAngle:-.24}],
  kneel:[crouch,{...crouch,nearLegLift:15,nearLegAngle:-.32,upperY:18,headAngle:-.32,nearShape:'bent',near:.42}],
  sit:[{...ready,legs:4,bodyAngle:-.14,upperY:9,headAngle:.15},{...crouch,legs:4,bodyAngle:-.18,nearLegX:17,farLegX:12,nearLegLift:12,farLegLift:10,upperY:18,headAngle:-.23}]
 };
 const [a,b]=poses[variant]||poses.topple;
 if(t<.25)return segment(ready,a,t/.25,2);
 if(t<.60)return segment(a,b,(t-.25)/.35,2);
 return normalizeArmoryPose(b);
}
