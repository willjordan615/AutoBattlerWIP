import {ARMORY} from '../armory-data.js?v=2026-12-18-movement-efficiency-6114';
import {clamp,mix,smooth,angleDelta} from './math.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose,armoryLimbPose} from './pose-library.js?v=2026-12-18-movement-efficiency-6114';
// Blend continuous tracks while selecting real drawings at the midpoint.
// Register each drawing's grip direction around its shoulder; this avoids
// treating the numerical rotations of unlike arm drawings as equivalent.
// Limited quantized subframes keep a finite raster cache on phones.
export function blendPoses(a,b,t){
 if(t<=0)return normalizeArmoryPose(a);if(t>=1)return normalizeArmoryPose(b);
 a=normalizeArmoryPose(a);b=normalizeArmoryPose(b);
 const p={...(t<.5?a:b)};
 for(const f of ['bodyAngle','upperX','upperY','headAngle','clothAngle','nearLegLift','farLegLift','nearLegAngle','farLegAngle','nearLegX','farLegX','bodyLift'])p[f]=mix(a[f]||0,b[f]||0,t);
 for(const f of ['bodyScaleX','bodyScaleY'])p[f]=mix(a[f]??1,b[f]??1,t);
 if(Number.isFinite(a.weaponAngle)&&Number.isFinite(b.weaponAngle)){
  let angle=a.weaponAngle+angleDelta(a.weaponAngle,b.weaponAngle)*t;
  p.weaponAngle=Math.atan2(Math.sin(angle),Math.cos(angle));
 }
 if(a.bowDraw||b.bowDraw||a.bowTension!==undefined||b.bowTension!==undefined){
  p.bowTension=mix(a.bowTension??(a.bowDraw?1:0),b.bowTension??(b.bowDraw?1:0),t);
  p.bowDraw=p.bowTension>=.5;
 }
 for(const side of ['near','far']){
  const [x,y]=ARMORY.base.slots[side+'Arm'].pivot;
  const direction=q=>{const g=armoryLimbPose(q,side).grip;return Math.atan2(g[1]-y,(g[0]-x)*(q[side+'Reach']||1));};
  const da=direction(a)+a[side],db=direction(b)+b[side];
  p[side+'Reach']=mix(a[side+'Reach']||1,b[side+'Reach']||1,t);
  const target=da+angleDelta(da,db)*t;
  p[side]=angleDelta(direction(p),target);
 }
 return normalizeArmoryPose(p);
}
export function segment(a,b,t,steps,ease=false){
 const q=Math.round(clamp(t,0,1)*steps)/steps;
 return blendPoses(a,b,ease?smooth(q):q);
}
