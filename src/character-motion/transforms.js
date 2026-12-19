import {ARMORY} from '../armory-data.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose,armoryLimbPose} from './pose-library.js?v=2026-12-18-movement-efficiency-6114';
// Local coordinates are retained for limb and prop drawing. Apply this
// additional whole-character transform once for world-space effect sockets.
// Shared roll transform, applied outside all modular layers and their sockets.
export function armoryRollTransform(value){const p=normalizeArmoryPose(value),t=p.rollTuck||0;return {angle:p.rollAngle||0,scale:1-.06*t,x:120,y:125,drop:8*t};}
export function armoryRollPoint(point,value){const r=armoryRollTransform(value),dx=(point.x-r.x)*r.scale,dy=(point.y-r.y)*r.scale,c=Math.cos(r.angle),s=Math.sin(r.angle);return {x:r.x+dx*c-dy*s,y:r.y+r.drop+dx*s+dy*c};}
export function armoryBodyPoint(point,value){
 const p=normalizeArmoryPose(value),a=p.bodyAngle||0,[px,py]=ARMORY.base.anchor,dx=(point.x-px)*(p.bodyScaleX||1),dy=(point.y-py)*(p.bodyScaleY||1);
 return armoryRollPoint({x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py-(p.bodyLift||0)+dx*Math.sin(a)+dy*Math.cos(a)},p);
}
// Apply the upper-body track before the foot-anchored body rotation.
export function armoryUpperPoint(point,value){const p=normalizeArmoryPose(value);return armoryBodyPoint({x:point.x+(p.upperX||0),y:point.y+(p.upperY||0)},p);}
export function armoryGrip(value,side='near'){
 const pose=normalizeArmoryPose(value),far=side==='far',q=armoryLimbPose(pose,side);
 const [px,py]=ARMORY.base.slots[far?'farArm':'nearArm'].pivot,[x,y]=q.grip;
 const a=pose[far?'far':'near'],dx=(x-px)*(pose[side+'Reach']||1),dy=y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a),angle:a};
}
