import {poses as dash} from './clips/dash.js?v=2026-12-18-movement-efficiency-6114';
import {poses as dodge,sampleDodge} from './clips/dodge.js?v=2026-12-18-movement-efficiency-6114';
import {poses as backstep} from './clips/backstep.js?v=2026-12-18-movement-efficiency-6114';
import {poses as flank} from './clips/flank.js?v=2026-12-18-movement-efficiency-6114';
import {poses as intercept} from './clips/intercept.js?v=2026-12-18-movement-efficiency-6114';
import {poses as followthrough} from './clips/follow-through.js?v=2026-12-18-movement-efficiency-6114';
import {poses as disengage} from './clips/disengage.js?v=2026-12-18-movement-efficiency-6114';
import {role,readyPoseKey} from './action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {clamp} from './math.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from './pose-library.js?v=2026-12-18-movement-efficiency-6114';
import {segment} from './interpolation.js?v=2026-12-18-movement-efficiency-6114';
// Authored fantasy miniature movement accents, independent of apparel.
// Each clip has a burst silhouette and a landing/settle silhouette.
// The actual world position is always supplied by the engine.
export const ARMORY_MOBILITY_LABELS=Object.freeze({dash:'Dash',dodge:'Dodge roll',backstep:'Backstep',flank:'Flank',intercept:'Intercept',followthrough:'Follow-through',disengage:'Disengage'});
export const ARMORY_MOBILITY_DURATION=Object.freeze({dash:.40,dodge:.38,backstep:.44,flank:.46,intercept:.40,followthrough:.30,disengage:.30});
// Each action has its own silhouette and timing, not just a lean offset.
// Positive body tilt leads forward; boot translations are local to the coin.
const MOBILITY_POSES=Object.freeze({dash,dodge,backstep,flank,intercept,followthrough,disengage});
export function mobilityKeys(type,ability){
 const ready=readyPoseKey(type),spec=MOBILITY_POSES[ability];if(!spec)return [ready,ready,ready,ready];
 const keys=spec.map(v=>({...ready,...v,near:ready.near+(v.near||0),far:ready.far+(v.far||0)}));
 // Distinguish a tucked dash from sustained forward strides without changing held equipment.
 if(ability==='dash'&&type!=='ranged')keys[1]={...keys[1],weaponAngle:type==='bruiser'?2.82:2.35};
 if(ability==='backstep'&&type!=='ranged')keys[1]={...keys[1],weaponAngle:-.32,front:true};
 if(ability==='flank'&&type!=='ranged')keys[1]={...keys[1],weaponAngle:-1.05,front:true};
 return [ready,...keys,ready];
}
export function sampleArmoryMobility(type,ability,progress,base=null){
 if(ability==='intercept'){
  const p=sampleArmoryMobility(type,'dash',progress,base);
  return progress>=.18&&progress<.83?normalizeArmoryPose({...p,interceptShield:true,farShape:'raised',far:-.55,farHand:7}):p;
 }
 type=role(type);const keys=mobilityKeys(type,ability),[ready,burst,land]=keys,end=base||ready,t=clamp(progress,0,1);
 if(ability==='dodge'){
  return sampleDodge(ready,burst,land,end,t);
 }
 // Contact occurs early, then a longer recovery with secondary overshoot.
 const emphatic=ability==='dash'||ability==='backstep'||ability==='flank';
 // Discrete movement has already happened when its event arrives.
 // Hold the recognizable burst rather than spending its entire visible
 // lifetime blending immediately back into ordinary movement.
 if(emphatic&&t>=.22&&t<=.43)return normalizeArmoryPose(keys[2]);
 const times=emphatic?[0,.10,.43,.65,.82,1]:[0,.10,.22,.48,.70,1];
 if(emphatic&&t<.22)times[2]=.22;
 if(keys.length!==times.length)return normalizeArmoryPose(end);
 keys[keys.length-1]=end;
 const i=Math.min(times.length-2,times.findIndex((v,j)=>j>0&&t<=v)-1);
 const index=Math.max(0,i);
 if(emphatic){
  if(t<.10)return segment(ready,keys[1],t/.10,2);
  if(t<.22)return segment(keys[1],keys[2],(t-.10)/.12,2);
  if(t<.53)return segment(keys[2],keys[3],(t-.43)/.10,2);
  if(t<.68)return normalizeArmoryPose(keys[3]);
  if(t<.83)return segment(keys[3],keys[4],(t-.68)/.15,2);
  return segment(keys[4],end,(t-.83)/.17,2);
 }
 return segment(keys[index],keys[index+1],(t-times[index])/(times[index+1]-times[index]),index===1?2:3,index!==1);
}
