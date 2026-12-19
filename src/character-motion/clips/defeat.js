import {topple} from './defeat/topple.js?v=2026-12-18-movement-efficiency-6114';
import {sideways} from './defeat/sideways.js?v=2026-12-18-movement-efficiency-6114';
import {kneel} from './defeat/kneel.js?v=2026-12-18-movement-efficiency-6114';
import {sit} from './defeat/sit.js?v=2026-12-18-movement-efficiency-6114';
import {role,readyPoseKey} from '../action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {clamp} from '../math.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from '../pose-library.js?v=2026-12-18-movement-efficiency-6114';
import {segment} from '../interpolation.js?v=2026-12-18-movement-efficiency-6114';
// Non-graphic miniature exits use the same body/limb rig as the living art.
export function sampleArmoryDefeat(type,variant,t){
 type=role(type);t=clamp(t,0,1);const ready=readyPoseKey(type);
 const crouch={...ready,legs:4,upperY:14,bodyAngle:.12,bodyScaleY:.94,bodyScaleX:1.04,headAngle:-.18,clothAngle:.16};
 const presets={ready,crouch};
 const poses={topple:topple(presets),sideways:sideways(presets),kneel:kneel(presets),sit:sit(presets)};
 const [a,b]=poses[variant]||poses.topple;
 if(t<.25)return segment(ready,a,t/.25,2);
 if(t<.60)return segment(a,b,(t-.25)/.35,2);
 return normalizeArmoryPose(b);
}
