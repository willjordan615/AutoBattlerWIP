// Modular whole-character blocking, based on the illustrated miniature pose atlas.
// The same semantic cell clock drives the original illustrations, the Armory,
// and any fighter wearing a modular outfit. No gameplay RNG or timing changes.
import {ARMORY} from './armory-data.js?v=2026-12-04-shared-5339';
import {miniaturePose} from './miniature-frames.js?v=2026-12-04-shared-5339';
const poses=ARMORY.base.poseExamples,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
const key=(name,near=0,far=0,bodyAngle=0,extra={})=>Object.freeze({name,near,far,bodyAngle,...extra});
export const ARMORY_LEG_STANCES=Object.freeze({1:[69,170,112,55],3:[58,169,128,55],4:[57,168,129,55],5:[57,170,132,55],6:[64,170,119,55],7:[62,170,117,55]});
// Eight source-cell equivalents: ready, three gait cells, windup,
// contact, follow-through, settle. Body tilt is anchored to the coin;
// both the equipment and its effect sockets inherit that same transform.
export const ARMORY_ACTION_POSES=Object.freeze({
 bruiser:Object.freeze([
  key('idle',0,0,0,{weaponAngle:2.38}),
  key('step',-.20,.10,.035,{legs:5,weaponAngle:2.1}),
  key('idle',.13,-.05,-.025,{legs:1,weaponAngle:2.5}),
  key('wide',-.12,-.10,.045,{legs:7,weaponAngle:2.2}),
  key('reach',-1.12,-.20,-.14,{legs:3,nearReach:1.2,weaponAngle:-2.35,front:true}),
  key('reach',.12,-.12,.16,{legs:4,nearReach:1.6,weaponAngle:-.16,front:true}),
  key('wide',-.30,.04,.08,{legs:6,nearReach:1.2,weaponAngle:.48,front:true}),
  key('step',.08,0,.02,{legs:1,weaponAngle:2.05})]),
 rogue:Object.freeze([
  key('step',-.12,-.04,.035,{legs:5,weaponAngle:-.28}),
  key('wide',-.14,.12,.04,{legs:6,weaponAngle:-.32}),
  key('step',-.20,0,.015,{weaponAngle:-.45}),
  key('wide',.03,-.14,.055,{legs:7,weaponAngle:-.15}),
  key('reach',-1.15,-.20,-.10,{legs:3,weaponAngle:-2.45,front:true}),
  key('reach',.13,-.20,.16,{legs:5,nearReach:1.65,weaponAngle:-.08,front:true}),
  key('reach',.28,-.05,.09,{legs:6,nearReach:1.28,weaponAngle:.28,front:true}),
  key('step',-.20,0,.015,{weaponAngle:-.45})]),
 ranged:Object.freeze([
  key('idle',0,-.35,0,{weaponAngle:-1.15}),
  key('step',-.08,-.40,.03,{legs:5,weaponAngle:-1.12}),
  key('idle',.08,-.32,-.025,{legs:1,weaponAngle:-1.18}),
  key('wide',.10,-.40,.03,{legs:7,weaponAngle:-1.1}),
  key('reach',-.55,-.68,-.08,{legs:3,weaponAngle:-1.55,bowDraw:true}),
  key('reach',-.22,-1.05,.12,{legs:4,weaponAngle:-.85,farReach:1.15}),
  key('wide',.05,-.70,.06,{legs:6,weaponAngle:-1.02}),
  key('step',-.06,-.38,.02,{legs:1,weaponAngle:-1.12})])
});
const types=['bruiser','rogue','ranged'];
const role=t=>types.includes(t)?t:'bruiser';
export const ARMORY_CLIPS=Object.freeze(Object.fromEntries([
 ['idle',[key('idle')]],['walk',ARMORY_ACTION_POSES.bruiser.slice(0,4)],
 ...types.flatMap(type=>[
  [type+'Idle',[ARMORY_ACTION_POSES[type][type==='rogue'?2:0]]],
  [type+'Walk',ARMORY_ACTION_POSES[type].slice(0,4)],
  [type+'Windup',[ARMORY_ACTION_POSES[type][0],ARMORY_ACTION_POSES[type][4]]],
  [type+'Recovery',[...ARMORY_ACTION_POSES[type].slice(5),ARMORY_ACTION_POSES[type][0]]]
 ])
]));
export function normalizeArmoryPose(value){
 const name=typeof value==='string'?value:value?.name;
 const angle=x=>Number.isFinite(x)?Math.round(clamp(x,-1.2,1.2)*32)/32:0;
 const bodyAngle=angle(clamp(Number.isFinite(value?.bodyAngle)?value.bodyAngle:0,-.16,.16));
 const extra={};
 for(const side of ['near','far']){const n=value?.[side+'Reach'];if(Number.isFinite(n)&&n!==1)extra[side+'Reach']=Math.round(clamp(n,1,1.7)*32)/32;}
 if(Object.hasOwn(ARMORY_LEG_STANCES,value?.legs))extra.legs=Number(value.legs);
 if(Number.isFinite(value?.weaponAngle))extra.weaponAngle=Math.round(clamp(value.weaponAngle,-Math.PI,Math.PI)*32)/32;
 if(value?.front===true)extra.front=true;if(value?.bowDraw===true)extra.bowDraw=true;
 return {name:Object.hasOwn(poses,name)?name:'idle',near:angle(value?.near),far:angle(value?.far),...(bodyAngle?{bodyAngle}:{}),...extra};
}
export function armoryMotionPose(piece,time,animate=true){
 const type=role(piece.type);
 if(!animate)return normalizeArmoryPose(ARMORY_ACTION_POSES[type][type==='rogue'?2:0]);
 // The source atlas's semantic holds remain authoritative; no extra limb
 // oscillation and no interpolation through incompatible drawn silhouettes.
 const gait=Number.isFinite(piece.gaitPhase)?piece.gaitPhase:0;
 const walking=!['windup','recovery'].includes(piece.attackPhase)&&(piece.motionBlend??(piece.moving?1:0))>=.25;
 const index=walking?Math.floor(((gait/TAU%1+1)%1)*4):miniaturePose({...piece,type,gaitPhase:gait},time,animate);
 return normalizeArmoryPose(ARMORY_ACTION_POSES[type][index]);
}
export function sampleArmoryClip(name,progress){
 const t=clamp(Number.isFinite(progress)?progress:0,0,1);
 if(name==='idle'||!Object.hasOwn(ARMORY_CLIPS,name))return normalizeArmoryPose('idle');
 const type=role(types.find(x=>name.startsWith(x)));
 if(name.endsWith('Idle'))return armoryMotionPose({type},0,false);
 if(name==='walk'||name.endsWith('Walk'))return armoryMotionPose({type,motionBlend:1,gaitPhase:t*TAU},0);
 const attackPhase=name.endsWith('Windup')?'windup':'recovery';
 return armoryMotionPose({type,attackPhase,attackDuration:1,poseElapsed:t},0);
}
// Local coordinates are retained for limb and prop drawing. Apply this
// additional whole-character transform once for world-space effect sockets.
export function armoryBodyPoint(point,value){
 const a=normalizeArmoryPose(value).bodyAngle||0,[px,py]=ARMORY.base.anchor,dx=point.x-px,dy=point.y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a)};
}
export function armoryGrip(value,side='near'){
 const pose=normalizeArmoryPose(value),far=side==='far',q=poses[pose.name][far?'far':'near'];
 const [px,py]=ARMORY.base.slots[far?'farArm':'nearArm'].pivot,[x,y]=q.grip;
 const a=pose[far?'far':'near'],dx=(x-px)*(pose[side+'Reach']||1),dy=y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a),angle:a};
}
