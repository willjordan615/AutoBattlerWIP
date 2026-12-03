// Experimental authored pose blocking. Pose selections and timing are presentation only.
import {ARMORY} from './armory-data.js?v=2026-12-03-armory-5338';
const poses=ARMORY.base.poseExamples,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
const key=(name,near=0,far=0)=>Object.freeze({name,near,far});
export const ARMORY_CLIPS=Object.freeze({
 idle:[key('idle'),key('idle',-.035,.025),key('idle')],
 walk:[key('step',-.13,.12),key('idle',0,0),key('wide',.08,-.14),key('idle',0,0),key('step',-.13,.12)],
 bruiserWindup:[key('idle'),key('wide',.38,-.12),key('reach',-.9,-.2)],
 bruiserRecovery:[key('reach',.20,-.13),key('wide',-.25,-.15),key('step',-.12,0),key('idle')],
 rogueWindup:[key('idle'),key('wide',.32,-.1),key('step',.48,-.18)],
 rogueRecovery:[key('reach',-.05,-.12),key('reach',.18,-.05),key('wide',-.12,0),key('idle')],
 rangedWindup:[key('idle'),key('step',-.25,-.10),key('reach',-.12,-.26)],
 rangedRecovery:[key('reach',-.02,-.26),key('reach',.16,-.12),key('step',-.1,0),key('idle')]
});
export function normalizeArmoryPose(value){
 const name=typeof value==='string'?value:value?.name;
 const angle=x=>Number.isFinite(x)?Math.round(clamp(x,-1.2,1.2)*32)/32:0;
 return {name:Object.hasOwn(poses,name)?name:'idle',near:angle(value?.near),far:angle(value?.far)};
}
export function sampleArmoryClip(name,progress){
 const clip=Object.hasOwn(ARMORY_CLIPS,name)?ARMORY_CLIPS[name]:ARMORY_CLIPS.idle;
 const t=clamp(Number.isFinite(progress)?progress:0,0,1)*(clip.length-1);
 const i=Math.min(clip.length-2,Math.floor(t)),a=clip[i],b=clip[i+1],f=t-i;
 // Anatomical drawings change at the authored breakdown. Rotations remain
 // continuous and bounded, keeping the hand and its arm in one transform.
 const e=f*f*(3-2*f),mix=(u,v)=>u+(v-u)*e;
 return normalizeArmoryPose({name:f<.5?a.name:b.name,near:mix(a.near,b.near),far:mix(a.far,b.far)});
}
export function armoryMotionPose(piece,time,animate=true){
 if(!animate)return normalizeArmoryPose('idle');
 const phase=piece.attackPhase,type=['bruiser','rogue','ranged'].includes(piece.type)?piece.type:'bruiser';
 if(phase==='windup'||phase==='recovery'){
  const elapsed=piece.poseElapsed??piece.attackElapsed??0,duration=piece.attackDuration||.2;
  return sampleArmoryClip(type+(phase==='windup'?'Windup':'Recovery'),elapsed/Math.max(.001,duration));
 }
 const moving=piece.motionBlend??(piece.moving?1:0);
 if(moving>=.25){
  const gait=Number.isFinite(piece.gaitPhase)?piece.gaitPhase:0;
  return sampleArmoryClip('walk',((gait/TAU)%1+1)%1);
 }
 return sampleArmoryClip('idle',((time/2.8)%1+1)%1);
}
export function armoryGrip(value,side='near'){
 const pose=normalizeArmoryPose(value),far=side==='far',q=poses[pose.name][far?'far':'near'];
 const [px,py]=ARMORY.base.slots[far?'farArm':'nearArm'].pivot,[x,y]=q.grip;
 const a=pose[far?'far':'near'],dx=x-px,dy=y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a),angle:a};
}
