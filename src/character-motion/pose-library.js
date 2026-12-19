import {ARMORY} from '../armory-data.js?v=2026-12-18-movement-efficiency-6114';
import {clamp,TAU} from './math.js?v=2026-12-18-movement-efficiency-6114';
const poses=ARMORY.base.poseExamples;
// Independent side-specific arm drawings from the original production atlas.
// Existing measured examples are the starting points; the spare bent arm
// and horizontal arm get their own shoulder/wrist registration.
const limb=(arm,armDest,hand,handDest,wrist,grip)=>({arm,armDest,hand,handDest,wrist,grip});
export const ARMORY_LIMB_SHAPES=Object.freeze({
 near:Object.freeze({
  relaxed:poses.idle.near,step:poses.step.near,bent:poses.wide.near,
  backswing:limb('arm-1',[59,130,43,55],'hand-7',[63,166,30,26],[78,173],[78,182]),
  extended:limb('arm-6',[76,126,67,42],'hand-7',[117,137,31,27],[132,144],[132,153])
 }),
 far:Object.freeze({
  relaxed:poses.idle.far,step:poses.step.far,guard:poses.wide.far,
  raised:limb('arm-3',[143,128,43,41],'hand-3',[163,153,27,24],[176,159],[176,167]),
  extended:limb('arm-6',[145,127,59,37],'hand-1',[176,139,27,24],[190,145],[190,153])
 })
});
// Relative landmarks on each extracted hand drawing. The wrist is the
// attachment; grip is used for props or the end of a gesture. Hand 2 is
// an open palm, 5 a pinch, 6 a pointing gesture, 7 a closed grip.
const HAND_LANDMARKS=Object.freeze([
 [.51,.25,.51,.58],[.50,.25,.50,.59],[.52,.83,.53,.42],[.51,.25,.51,.58],
 [.50,.24,.50,.58],[.50,.25,.55,.52],[.19,.55,.83,.45],[.50,.25,.50,.58]
]);
export function armoryLimbPose(value,side){
 const p=normalizeArmoryPose(value),shape=p[side+'Shape'],q=ARMORY_LIMB_SHAPES[side]?.[shape]||poses[p.name][side];
 const index=p[side+'Hand'];if(index===undefined)return q;
 const id='hand-'+index,src=ARMORY.base.parts[id],base=q.handDest,scale=base[3]/ARMORY.base.parts[q.hand][3],w=src[2]*scale,h=src[3]*scale;
 const [wx,wy,gx,gy]=HAND_LANDMARKS[index],x=q.wrist[0]-w*wx,y=q.wrist[1]-h*wy;
 return {...q,hand:id,handDest:[x,y,w,h],grip:[x+w*gx,y+h*gy]};
}
export const ARMORY_LEG_STANCES=Object.freeze({1:[69,170,112,55],3:[58,169,128,55],4:[57,168,129,55],5:[57,170,132,55],6:[64,170,119,55],7:[62,170,117,55]});
export function normalizeArmoryPose(value){
 const name=typeof value==='string'?value:value?.name;
 const angle=x=>Number.isFinite(x)?Math.round(clamp(x,-2.2,2.2)*32)/32:0;
 const bodyAngle=angle(clamp(Number.isFinite(value?.bodyAngle)?value.bodyAngle:0,-.52,.52));
 const extra={};
 for(const side of ['near','far']){const n=value?.[side+'Reach'];if(Number.isFinite(n)&&n!==1)extra[side+'Reach']=Math.round(clamp(n,1,1.15)*32)/32;const shape=value?.[side+'Shape'],hand=value?.[side+'Hand'];if(Object.hasOwn(ARMORY_LIMB_SHAPES[side],shape))extra[side+'Shape']=shape;if(Number.isInteger(hand)&&hand>=0&&hand<8)extra[side+'Hand']=hand;}
 if(Object.hasOwn(ARMORY_LEG_STANCES,value?.legs))extra.legs=Number(value.legs);
 if(Number.isFinite(value?.weaponAngle))extra.weaponAngle=Math.round(clamp(value.weaponAngle,-Math.PI,Math.PI)*32)/32;
 for(const field of ['upperX','upperY','nearLegX','farLegX'])if(Number.isFinite(value?.[field])&&Math.round(value[field])!==0)extra[field]=Math.round(clamp(value[field],-18,18));
 for(const field of ['nearLegLift','farLegLift'])if(Number.isFinite(value?.[field])&&Math.round(value[field])>0)extra[field]=Math.round(clamp(value[field],0,18));
 for(const field of ['headAngle','clothAngle','nearLegAngle','farLegAngle'])if(Number.isFinite(value?.[field])){const v=angle(clamp(value[field],-.40,.40));if(v)extra[field]=v;}
 if(Number.isFinite(value?.bodyLift)&&Math.round(value.bodyLift)>0)extra.bodyLift=Math.round(clamp(value.bodyLift,0,35));
 for(const field of ['bodyScaleX','bodyScaleY'])if(Number.isFinite(value?.[field])){
  const v=Math.round(clamp(value[field],.75,1.12)*32)/32;if(v!==1)extra[field]=v;
 }
 if(Number.isFinite(value?.bowTension))extra.bowTension=Math.round(clamp(value.bowTension,0,1)*8)/8;
 if(Number.isFinite(value?.rollAngle)){const v=Math.round(clamp(value.rollAngle,-TAU,TAU)/TAU*16);if(v%16)extra.rollAngle=v*TAU/16;}
 if(Number.isFinite(value?.rollTuck)){const v=Math.round(clamp(value.rollTuck,0,1)*8)/8;if(v)extra.rollTuck=v;}
 if(value?.freeFarHand===true)extra.freeFarHand=true;
 if(value?.interceptShield===true)extra.interceptShield=true;
 if(value?.front===true)extra.front=true;if(value?.bowDraw===true)extra.bowDraw=true;
 return {name:Object.hasOwn(poses,name)?name:'idle',near:angle(value?.near),far:angle(value?.far),...(bodyAngle?{bodyAngle}:{}),...extra};
}
