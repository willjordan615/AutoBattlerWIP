// Art-only animation curves. Intermediate frames are finite, reusable joint poses,
// not crossfaded silhouettes or per-frame dynamic atlases.
import {ATTACK_TIMING,attackTimeScale,attackWindup,CHASSIS} from '../simulation.js?v=engine-360-r11';
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const MOTION_STYLE=Object.freeze({
 bruiser:{stride:8.6,stepLength:32,bob:1.25,lean:.065,settle:.17,anticipation:.065,release:.105,weightShift:.045,recoil:.035,idle:.24},
 rogue:{stride:12,stepLength:30,bob:0,lean:0,settle:.085,anticipation:0,release:0,weightShift:0,recoil:0,idle:.15},
 ranged:{stride:10.5,stepLength:28,bob:1.05,lean:.06,settle:.13,anticipation:.045,release:.065,weightShift:.03,recoil:.045,idle:.27}
});
const style=type=>MOTION_STYLE[type]||MOTION_STYLE.ranged;
export function midpoint(a,b){return a===b?a:25+Math.min(a,b)*25+Math.max(a,b);}
export function frameParts(index){
 if(Number.isInteger(index)&&index>=25){const v=index-25,a=Math.floor(v/25),b=v%25;if(a>=0&&b<25&&a<b)return [a,b];}
 const i=Number.isInteger(index)&&index>=0&&index<25?index:0;return [i,i];
}
export function blendedPose(poses,index,angleIndices=[]){
 const [a,b]=frameParts(index),p=poses[a]||poses[0],q=poses[b]||p;
 if(a===b)return p;
 return p.map((v,i)=>angleIndices.includes(i)?v+Math.atan2(Math.sin(q[i]-v),Math.cos(q[i]-v))*.5:mix(v,q[i],.5));
}
const phaseOf=i=>i>=7?(i-7)%6:-1;
export function rangedFrameState(index){
 const [a,b]=frameParts(index),pa=phaseOf(a),pb=phaseOf(b);
 const charge=p=>p>=0&&p<3?(p+1)/3:p===3?1:p===4?.4:0;
 const aim=p=>p>=0&&p<3;
 return {charge:(charge(pa)+charge(pb))/2,aim:aim(pa)||aim(pb)};
}
function sequence(type,phase,variant){
 const o=(variant===1||variant===2?variant:0)*6;
 if(type==='bruiser')return phase==='windup'?[2,11+o,12+o,7+o]:[8+o,9+o,10+o,2];
 return phase==='windup'?[2,7+o,8+o,9+o]:[10+o,11+o,12+o,2];
}
function between(a,b,t){return t<.25?a:t<.75?midpoint(a,b):b;}
function track(keys,t){
 const q=clamp(t)*(keys.length-1),i=Math.min(keys.length-2,Math.floor(q));
 return between(keys[i],keys[i+1],q-i);
}
// Rogue walking uses a cyclic contact/passing sequence, not a mirrored sine track.
// Reuse base movement IDs 4–6; nine extra IDs cover the remaining full and half steps.
const ROGUE_WALK_FULL=[4,700,701,702,6,703,704,5],ROGUE_WALK_HALF=[705,706,707,708];
export function rogueGaitState(index){
 const full=ROGUE_WALK_FULL.indexOf(index);if(full>=0)return {phase:full/8,weight:1};
 const half=ROGUE_WALK_HALF.indexOf(index);return half>=0?{phase:half/4,weight:.5}:null;
}
export function rogueGaitFrame(phase,weight=1){
 const frames=weight>=.75?ROGUE_WALK_FULL:ROGUE_WALK_HALF;
 const cycles=((phase/(2*Math.PI))%1+1)%1;
 return frames[Math.round(cycles*frames.length)%frames.length];
}
const gaitPhase=(piece,time,st)=>Number.isFinite(piece.gaitPhase)?piece.gaitPhase:time*st.stride+(piece.id||0)*.7;
export function animationFrame(piece,time,variant=0){
 const clock=piece.poseTime??time,phase=piece.attackPhase,elapsed=piece.poseElapsed??piece.attackElapsed??0;
 if(phase==='windup'||phase==='recovery'){
  const duration=piece.attackDuration||ATTACK_TIMING[piece.type]?.[phase]||.2;
  const t=clamp(elapsed/Math.max(.001,duration));
  // Heavy windup builds slowly; recovery begins with the real release pose.
  const progress=phase==='windup'?smooth(t):t;
  return track(sequence(piece.type,phase,variant),progress);
 }
 const w=clamp(piece.motionBlend??(piece.moving?1:0)),st=style(piece.type);
 const gait=(Math.sin(gaitPhase(piece,clock,st))+1)/2;
 const idle=(Math.sin(clock*2.8+(piece.id||0)*.7)+1)/2;
 if(w<.25)return track([1,2,3],idle);
 if(piece.type==='rogue')return rogueGaitFrame(gaitPhase(piece,clock,st),w);
 if(w<.75){const i=Math.round(gait*2);return midpoint(1+i,4+i);}
 return track([4,5,6],gait);
}
export function warmAnimationFrames(type){
 const keys=new Set(Array.from({length:25},(_,i)=>i));
 for(const [a,b] of (type==='rogue'?[[1,2],[2,3]]:[[1,2],[2,3],[4,5],[5,6],[1,4],[2,5],[3,6]]))keys.add(midpoint(a,b));
 if(type==='rogue')for(const id of [...ROGUE_WALK_FULL,...ROGUE_WALK_HALF])keys.add(id);
 for(let variant=0;variant<3;variant++)for(const phase of ['windup','recovery']){
  const frames=sequence(type,phase,variant);
  for(let i=1;i<frames.length;i++)keys.add(midpoint(frames[i-1],frames[i]));
 }
 return [...keys];
}
export function weightedPose(piece,time){
 const clock=piece.poseTime??time,st=style(piece.type),id=piece.id||0,w=clamp(piece.motionBlend??(piece.moving?1:0));
 const phase=piece.attackPhase,duration=piece.attackDuration||ATTACK_TIMING[piece.type]?.[phase]||.2;
 const t=clamp((piece.poseElapsed??piece.attackElapsed??0)/Math.max(.001,duration));
 const idle=Math.sin(clock*2.8+id)*st.idle;
 const stride=gaitPhase(piece,clock,st),step=Math.pow(Math.abs(Math.cos(stride)),1.6)*st.bob;
 const gaitWeight=phase? w*(phase==='windup'?1-smooth(t):smooth(t))*.4:w;
 const bob=piece.jump>0?piece.jump:mix(idle,step,gaitWeight);
 const lean=phase==='windup'?-st.anticipation*smooth(t):phase==='recovery'?st.release*(1-smooth(t)):0;
 const inertia=Number.isFinite(piece.motionInertia)?piece.motionInertia:0;
 const recoil=clamp(piece.visualRecoil||0);
 return {bob,lean:lean+st.lean*gaitWeight+st.weightShift*inertia*(phase ? .5 : 1)-st.recoil*recoil};
}
export function createAnimationMotion(){
 const actors=new Map();let lastTime=null;
 function reset(){actors.clear();lastTime=null;}
 function decorate(battle){
  if(!battle)return battle;
  const dt=lastTime===null?0:Math.max(0,Math.min(.1,battle.time-lastTime));
  const units=(battle.units||[]).map(u=>{
   const previous=actors.get(u.id),st=style(u.type);
   const distance=previous?Math.hypot(u.x-previous.x,u.y-previous.y):0;
   const target=u.hp>0&&dt>0?clamp(distance/(dt*35)):0;
   const w=previous?mix(previous.weight,target,1-Math.exp(-dt/st.settle)):0;
   // Distance-driven stride freezes at rest and never races through a teleport.
   const gait=(previous?.gait??(u.id||0)*.7)+(dt>0&&distance<=24&&u.hp>0?distance/st.stepLength*Math.PI*2:0);
   const inertia=previous?mix(previous.inertia,Math.max(-1,Math.min(1,(target-w)*1.6)),1-Math.exp(-dt/.07)):0;
   const loss=previous&&dt>0&&u.hp>0?Math.max(0,previous.hp-u.hp):0;
   const impulse=loss>=Math.max(4,(u.maxHp||previous?.hp||100)*.045)?Math.min(1,loss/Math.max(8,(u.maxHp||100)*.14)):0;
   const recoil=Math.max(impulse,(previous?.recoil||0)*Math.exp(-dt/.085));
   actors.set(u.id,{x:u.x,y:u.y,hp:u.hp,weight:w,gait,inertia,recoil});
   const timing=CHASSIS[u.type]&&u.chassis&&u.attack?ATTACK_TIMING[u.type]:null;
   const duration=timing?(u.attack.phase==='windup'?attackWindup(u):timing.recovery*attackTimeScale(u)+timing.windup*attackTimeScale(u)-attackWindup(u)):undefined;
   return {...u,motionBlend:w,gaitPhase:gait,motionInertia:inertia,visualRecoil:recoil,attackDuration:duration};
  });
  lastTime=battle.time;
  return {...battle,units};
 }
 return {reset,decorate};
}
export function animationFields(u){return {motionBlend:u.motionBlend,gaitPhase:u.gaitPhase,motionInertia:u.motionInertia,visualRecoil:u.visualRecoil,poseTime:u.poseTime,poseElapsed:u.poseElapsed,attackDuration:u.attackDuration};}
