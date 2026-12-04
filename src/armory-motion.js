// Modular whole-character blocking, based on the illustrated miniature pose atlas.
// The same semantic cell clock drives the original illustrations, the Armory,
// and any fighter wearing a modular outfit. No gameplay RNG or timing changes.
import {ARMORY} from './armory-data.js?v=2026-12-04-shared-5339';
import {miniaturePose} from './miniature-frames.js?v=2026-12-04-shared-5339';
const poses=ARMORY.base.poseExamples,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
const key=(name,near=0,far=0,bodyAngle=0)=>Object.freeze({name,near,far,bodyAngle});
// Eight source-cell equivalents: ready, three gait cells, windup,
// contact, follow-through, settle. Body tilt is anchored to the coin;
// both the equipment and its effect sockets inherit that same transform.
export const ARMORY_ACTION_POSES=Object.freeze({
 bruiser:Object.freeze([key('idle'),key('step',-.15,.08,.025),key('wide',.07,-.08,-.025),key('step',.12,-.06,.035),key('reach',-1.04,-.16,-.10),key('reach',.03,-.12,.12),key('wide',-.22,.08,.05),key('step',-.1,0,.025)]),
 rogue:Object.freeze([key('idle'),key('step',-.14,.12,.04),key('idle'),key('wide',.08,-.14,.055),key('wide',.45,-.20,-.075),key('reach',-.03,-.12,.13),key('reach',.18,-.05,.065),key('idle')]),
 ranged:Object.freeze([key('idle'),key('step',-.10,-.10,.025),key('wide',.08,.09,-.025),key('step',.12,-.06,.035),key('reach',-.18,-.40,-.075),key('reach',-.04,-.25,.08),key('wide',.05,-.15,.04),key('step',-.06,0,.02)])
});
const types=['bruiser','rogue','ranged'];
const role=t=>types.includes(t)?t:'bruiser';
export const ARMORY_CLIPS=Object.freeze(Object.fromEntries([
 ['idle',[key('idle')]],['walk',ARMORY_ACTION_POSES.bruiser.slice(0,4)],
 ...types.flatMap(type=>[
  [type+'Walk',ARMORY_ACTION_POSES[type].slice(0,4)],
  [type+'Windup',[ARMORY_ACTION_POSES[type][0],ARMORY_ACTION_POSES[type][4]]],
  [type+'Recovery',[...ARMORY_ACTION_POSES[type].slice(5),ARMORY_ACTION_POSES[type][0]]]
 ])
]));
export function normalizeArmoryPose(value){
 const name=typeof value==='string'?value:value?.name;
 const angle=x=>Number.isFinite(x)?Math.round(clamp(x,-1.2,1.2)*32)/32:0;
 const bodyAngle=angle(clamp(Number.isFinite(value?.bodyAngle)?value.bodyAngle:0,-.16,.16));
 return {name:Object.hasOwn(poses,name)?name:'idle',near:angle(value?.near),far:angle(value?.far),...(bodyAngle?{bodyAngle}:{})};
}
export function armoryMotionPose(piece,time,animate=true){
 if(!animate)return normalizeArmoryPose('idle');
 const type=role(piece.type);
 // The source atlas's semantic holds remain authoritative; no extra limb
 // oscillation and no interpolation through incompatible drawn silhouettes.
 const index=miniaturePose({...piece,type,gaitPhase:Number.isFinite(piece.gaitPhase)?piece.gaitPhase:0},time,animate);
 return normalizeArmoryPose(ARMORY_ACTION_POSES[type][index]);
}
export function sampleArmoryClip(name,progress){
 const t=clamp(Number.isFinite(progress)?progress:0,0,1);
 if(name==='idle'||!Object.hasOwn(ARMORY_CLIPS,name))return normalizeArmoryPose('idle');
 const type=role(types.find(x=>name.startsWith(x)));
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
 const a=pose[far?'far':'near'],dx=x-px,dy=y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a),angle:a};
}
