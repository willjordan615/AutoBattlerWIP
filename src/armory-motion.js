// Modular whole-character blocking, based on the illustrated miniature pose atlas.
// Authored key silhouettes, finite in-betweens and a shared semantic clock.
// All geometry is cosmetic. No gameplay RNG or timing changes.
import {ARMORY} from './armory-data.js?v=2026-12-04-animation-5342';
const poses=ARMORY.base.poseExamples,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
const key=(name,near=0,far=0,bodyAngle=0,extra={})=>Object.freeze({name,near,far,bodyAngle,...extra});
const mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t),angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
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
// Eight source-cell equivalents: ready, three gait cells, windup,
// contact, follow-through, settle. Body tilt is anchored to the coin;
// both the equipment and its effect sockets inherit that same transform.
export const ARMORY_ACTION_POSES=Object.freeze({
 bruiser:Object.freeze([
  key('idle',0,0,0,{weaponAngle:2.38}),
  key('step',-.20,.10,.035,{upperX:3,upperY:1,headAngle:-.035,clothAngle:-.08,nearLegLift:8,nearLegAngle:-.20,legs:5,nearShape:'step',farShape:'step',weaponAngle:2.1}),
  key('idle',.13,-.05,-.025,{upperX:-1,upperY:3,headAngle:.025,clothAngle:.05,legs:3,nearShape:'backswing',nearHand:0,weaponAngle:2.5}),
  key('wide',-.12,-.10,.045,{upperX:4,upperY:-3,headAngle:-.04,clothAngle:.08,farLegLift:8,farLegAngle:.20,legs:7,weaponAngle:2.2}),
  key('reach',2.05,-.20,-.14,{upperX:-8,upperY:5,headAngle:.10,clothAngle:.09,legs:3,nearShape:'backswing',nearHand:7,farShape:'guard',weaponAngle:-2.35,front:true}),
  key('reach',.12,-.12,.16,{upperX:8,upperY:3,headAngle:-.10,clothAngle:-.14,legs:4,nearShape:'extended',nearHand:7,nearReach:1.12,weaponAngle:-.16,front:true}),
  key('wide',-.30,.04,.08,{upperX:5,upperY:5,headAngle:-.04,clothAngle:-.18,legs:6,nearShape:'bent',nearHand:4,weaponAngle:.48,front:true}),
  key('step',.08,0,.02,{upperX:1,upperY:-2,clothAngle:.04,legs:1,weaponAngle:2.05})]),
 rogue:Object.freeze([
  key('step',-.12,-.04,.035,{upperX:4,upperY:3,headAngle:-.025,clothAngle:-.07,legs:5,weaponAngle:-.28}),
  key('wide',-.14,.12,.04,{upperX:1,upperY:-5,headAngle:-.045,clothAngle:.08,nearLegLift:10,nearLegAngle:-.24,legs:6,nearShape:'bent',farShape:'step',weaponAngle:-.32}),
  key('step',-.20,0,.015,{weaponAngle:-.45}),
  key('wide',.03,-.14,.055,{upperX:3,upperY:-3,headAngle:-.05,clothAngle:-.09,farLegLift:10,farLegAngle:.24,legs:7,weaponAngle:-.15}),
  key('reach',1.9,-.20,-.10,{upperX:-6,upperY:5,headAngle:.075,clothAngle:.10,legs:3,nearShape:'backswing',nearHand:7,farShape:'step',weaponAngle:-2.45,front:true}),
  key('reach',.13,-.20,.16,{upperX:9,upperY:3,headAngle:-.09,clothAngle:-.15,legs:5,nearShape:'extended',nearHand:7,nearReach:1.12,weaponAngle:-.08,front:true}),
  key('reach',.28,-.05,.09,{upperX:6,upperY:2,headAngle:-.06,clothAngle:-.19,legs:6,nearShape:'extended',nearHand:3,weaponAngle:.28,front:true}),
  key('step',-.20,0,.015,{weaponAngle:-.45})]),
 ranged:Object.freeze([
  key('idle',0,-.35,0,{nearHand:2,weaponAngle:-1.15}),
  key('step',-.08,-.40,.03,{upperX:2,upperY:0,headAngle:-.025,clothAngle:-.08,nearLegLift:7,nearLegAngle:-.16,legs:5,nearShape:'step',nearHand:4,farShape:'guard',weaponAngle:-1.12}),
  key('idle',.08,-.32,-.025,{upperX:-1,upperY:3,headAngle:.025,clothAngle:.05,legs:3,weaponAngle:-1.18}),
  key('wide',.10,-.40,.03,{upperX:3,upperY:-3,headAngle:-.035,clothAngle:.09,farLegLift:7,farLegAngle:.16,legs:7,weaponAngle:-1.1}),
  key('reach',-.32,-.40,-.08,{upperX:-5,upperY:3,headAngle:.06,clothAngle:.08,legs:3,nearShape:'bent',nearHand:5,farShape:'raised',farHand:1,weaponAngle:-1.55,bowDraw:true}),
  key('reach',-.15,-.22,.12,{upperX:7,upperY:1,headAngle:-.07,clothAngle:-.11,legs:4,nearShape:'extended',nearHand:6,farShape:'extended',farHand:7,weaponAngle:-.64,front:true}),
  key('wide',.05,-.42,.06,{upperX:3,upperY:3,headAngle:-.04,clothAngle:-.15,legs:6,nearHand:2,farShape:'raised',weaponAngle:-1.02}),
  key('step',-.06,-.38,.02,{upperY:-2,clothAngle:.04,legs:1,weaponAngle:-1.12})])
});
const types=['bruiser','rogue','ranged'];
const role=t=>types.includes(t)?t:'bruiser';
function readyPoseKey(type){return ARMORY_ACTION_POSES[type][type==='rogue'?2:0];}
export const ARMORY_CLIPS=Object.freeze(Object.fromEntries([
 ['idle',[key('idle')]],['walk',ARMORY_ACTION_POSES.bruiser.slice(0,4)],
 ...types.flatMap(type=>[
  [type+'Idle',[ARMORY_ACTION_POSES[type][type==='rogue'?2:0]]],
  [type+'Walk',ARMORY_ACTION_POSES[type].slice(0,4)],
  [type+'Attack',[readyPoseKey(type),...ARMORY_ACTION_POSES[type].slice(4)]],
  [type+'Windup',[ARMORY_ACTION_POSES[type][0],ARMORY_ACTION_POSES[type][4]]],
  [type+'Recovery',[...ARMORY_ACTION_POSES[type].slice(5),ARMORY_ACTION_POSES[type][0]]]
 ])
]));
export function normalizeArmoryPose(value){
 const name=typeof value==='string'?value:value?.name;
 const angle=x=>Number.isFinite(x)?Math.round(clamp(x,-2.2,2.2)*32)/32:0;
 const bodyAngle=angle(clamp(Number.isFinite(value?.bodyAngle)?value.bodyAngle:0,-.16,.16));
 const extra={};
 for(const side of ['near','far']){const n=value?.[side+'Reach'];if(Number.isFinite(n)&&n!==1)extra[side+'Reach']=Math.round(clamp(n,1,1.15)*32)/32;const shape=value?.[side+'Shape'],hand=value?.[side+'Hand'];if(Object.hasOwn(ARMORY_LIMB_SHAPES[side],shape))extra[side+'Shape']=shape;if(Number.isInteger(hand)&&hand>=0&&hand<8)extra[side+'Hand']=hand;}
 if(Object.hasOwn(ARMORY_LEG_STANCES,value?.legs))extra.legs=Number(value.legs);
 if(Number.isFinite(value?.weaponAngle))extra.weaponAngle=Math.round(clamp(value.weaponAngle,-Math.PI,Math.PI)*32)/32;
 for(const field of ['upperX','upperY'])if(Number.isFinite(value?.[field])&&Math.round(value[field])!==0)extra[field]=Math.round(clamp(value[field],-12,12));
 for(const field of ['nearLegLift','farLegLift'])if(Number.isFinite(value?.[field])&&Math.round(value[field])>0)extra[field]=Math.round(clamp(value[field],0,10));
 for(const field of ['headAngle','clothAngle','nearLegAngle','farLegAngle'])if(Number.isFinite(value?.[field])){const v=angle(clamp(value[field],-.24,.24));if(v)extra[field]=v;}
 if(Number.isFinite(value?.bowTension))extra.bowTension=Math.round(clamp(value.bowTension,0,1)*8)/8;
 if(value?.front===true)extra.front=true;if(value?.bowDraw===true)extra.bowDraw=true;
 return {name:Object.hasOwn(poses,name)?name:'idle',near:angle(value?.near),far:angle(value?.far),...(bodyAngle?{bodyAngle}:{}),...extra};
}
// Blend continuous tracks while selecting real drawings at the midpoint.
// Register each drawing's grip direction around its shoulder; this avoids
// treating the numerical rotations of unlike arm drawings as equivalent.
// Limited quantized subframes keep a finite raster cache on phones.
function blendPoses(a,b,t){
 if(t<=0)return normalizeArmoryPose(a);if(t>=1)return normalizeArmoryPose(b);
 a=normalizeArmoryPose(a);b=normalizeArmoryPose(b);
 const p={...(t<.5?a:b)};
 for(const f of ['bodyAngle','upperX','upperY','headAngle','clothAngle','nearLegLift','farLegLift','nearLegAngle','farLegAngle'])p[f]=mix(a[f]||0,b[f]||0,t);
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
function segment(a,b,t,steps,ease=false){
 const q=Math.round(clamp(t,0,1)*steps)/steps;
 return blendPoses(a,b,ease?smooth(q):q);
}
const readyPose=readyPoseKey;
function gaitPose(type,phase,weight){
 const frames=ARMORY_ACTION_POSES[type],q=((phase/TAU%1+1)%1)*4,i=Math.floor(q);
 const pose=segment(frames[i],frames[(i+1)%4],q-i,3);
 // Blend into the planted stance as motion settles. Quantize the blend
 // to avoid producing an unbounded number of unique appearance frames.
 const w=weight<.25?0:weight<.65?.5:1;
 return w===1?pose:blendPoses(readyPose(type),pose,w);
}
export function armoryMotionPose(piece,time,animate=true){
 const type=role(piece.type),p=ARMORY_ACTION_POSES[type],ready=readyPose(type);
 if(!animate)return normalizeArmoryPose(ready);
 const t=clamp((piece.poseElapsed??piece.attackElapsed??0)/Math.max(.001,piece.attackDuration||.2),0,1);
 // Slow anticipation, a short readable hold, then a decisive release at
 // the engine phase change. Recovery spends longer settling than striking.
 if(piece.attackPhase==='windup'){
  if(t<.14)return normalizeArmoryPose(ready);
  if(t<.72)return segment(ready,p[4],(t-.14)/.58,4,true);
  return normalizeArmoryPose(p[4]);
 }
 if(piece.attackPhase==='recovery'){
  if(t<.12)return normalizeArmoryPose(p[5]);
  if(t<.48)return segment(p[5],p[6],(t-.12)/.36,3,true);
  const settle=type==='rogue'?ready:p[7];
  if(t<.80)return segment(p[6],settle,(t-.48)/.32,3,true);
  return segment(settle,ready,(t-.80)/.20,2,true);
 }
 const weight=clamp(piece.motionBlend??(piece.moving?1:0),0,1);
 const gait=Number.isFinite(piece.gaitPhase)?piece.gaitPhase:0;
 return gaitPose(type,gait,weight);
}
// All finite full-speed clips for draft prewarming and visual review.
// The transition-to-idle subframes are assembled only when needed.
export function armoryWarmPoses(type){
 const found=new Map();
 for(const phase of ['Idle','Walk','Windup','Recovery'])for(let i=0;i<=48;i++){
  const pose=sampleArmoryClip(type+phase,i/48);found.set(JSON.stringify(pose),pose);
 }
 return [...found.values()];
}
export function sampleArmoryClip(name,progress){
 const t=clamp(Number.isFinite(progress)?progress:0,0,1);
 if(name==='idle'||!Object.hasOwn(ARMORY_CLIPS,name))return normalizeArmoryPose('idle');
 const type=role(types.find(x=>name.startsWith(x)));
 if(name.endsWith('Idle'))return armoryMotionPose({type},0,false);
 if(name==='walk'||name.endsWith('Walk'))return armoryMotionPose({type,motionBlend:1,gaitPhase:t*TAU},0);
 if(name.endsWith('Attack'))return t<.45?sampleArmoryClip(type+'Windup',t/.45):sampleArmoryClip(type+'Recovery',(t-.45)/.55);
 const attackPhase=name.endsWith('Windup')?'windup':'recovery';
 return armoryMotionPose({type,attackPhase,attackDuration:1,poseElapsed:t},0);
}
// Local coordinates are retained for limb and prop drawing. Apply this
// additional whole-character transform once for world-space effect sockets.
export function armoryBodyPoint(point,value){
 const a=normalizeArmoryPose(value).bodyAngle||0,[px,py]=ARMORY.base.anchor,dx=point.x-px,dy=point.y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a)};
}
// Apply the upper-body track before the foot-anchored body rotation.
export function armoryUpperPoint(point,value){const p=normalizeArmoryPose(value);return armoryBodyPoint({x:point.x+(p.upperX||0),y:point.y+(p.upperY||0)},p);}
export function armoryGrip(value,side='near'){
 const pose=normalizeArmoryPose(value),far=side==='far',q=armoryLimbPose(pose,side);
 const [px,py]=ARMORY.base.slots[far?'farArm':'nearArm'].pivot,[x,y]=q.grip;
 const a=pose[far?'far':'near'],dx=(x-px)*(pose[side+'Reach']||1),dy=y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a),angle:a};
}
