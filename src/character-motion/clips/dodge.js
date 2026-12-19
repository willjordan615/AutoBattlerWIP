import {TAU,smooth,clamp} from '../math.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from '../pose-library.js?v=2026-12-18-movement-efficiency-6114';
import {segment} from '../interpolation.js?v=2026-12-18-movement-efficiency-6114';
// Authored dodge movement silhouettes.
export const poses=[{legs:1,bodyAngle:.04,upperX:0,upperY:13,nearLegLift:18,farLegLift:18,nearLegX:5,farLegX:-5,nearLegAngle:-.28,farLegAngle:.28,headAngle:-.10,clothAngle:.18,near:.25,far:-.25},{legs:4,bodyAngle:-.08,upperX:0,upperY:10,clothAngle:-.10,headAngle:.04}];
export function sampleDodge(ready,burst,land,end,t){
  // A full intentional turn, rather than shortest-angle interpolation.
  // Tuck the limbs, not the entire figure. Keep the head and equipment nearly full size; the coin stays fixed.
  if(t===0)return normalizeArmoryPose(ready);if(t===1)return normalizeArmoryPose(end);
  const tuck=t<.22?smooth(t/.22):t<.79?1:1-smooth((t-.79)/.21);
  const q=clamp((t-.22)/.57,0,1),spin=(q*.72+smooth(q)*.28)*TAU;
  const pose=t<.22?segment(ready,burst,t/.22,2):t<.79?normalizeArmoryPose(burst):t<.88?segment(burst,land,(t-.79)/.09,2):segment(land,end,(t-.88)/.12,2,true);
  return normalizeArmoryPose({...pose,rollAngle:spin,rollTuck:tuck});
}
