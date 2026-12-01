// Art-only animation curves. Intermediate frames are finite, reusable joint poses,
// not crossfaded silhouettes or per-frame dynamic atlases.
import {ATTACK_TIMING,attackTimeScale,attackWindup,CHASSIS} from '../simulation.js?v=engine-360-r11';
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const MOTION_STYLE=Object.freeze({
 bruiser:{stride:8.6,bob:1.5,lean:.075,settle:.15,anticipation:.045,release:.085},
 rogue:{stride:15,bob:2.5,lean:.115,settle:.085,anticipation:.055,release:.095},
 ranged:{stride:10.5,bob:1.45,lean:.055,settle:.12,anticipation:.035,release:.055}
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
 const gait=(Math.sin(clock*st.stride+(piece.id||0)*.7)+1)/2;
 const idle=(Math.sin(clock*2.8+(piece.id||0)*.7)+1)/2;
 if(w<.25)return track([1,2,3],idle);
 if(w<.75){const i=Math.round(gait*2);return midpoint(1+i,4+i);}
 return track([4,5,6],gait);
}
export function warmAnimationFrames(type){
 const keys=new Set(Array.from({length:25},(_,i)=>i));
 for(const [a,b] of [[1,2],[2,3],[4,5],[5,6],[1,4],[2,5],[3,6]])keys.add(midpoint(a,b));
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
 const idle=Math.sin(clock*2.8+id)*.42;
 const step=Math.abs(Math.sin(clock*st.stride+id*.7))*st.bob;
 const gaitWeight=phase? w*(phase==='windup'?1-smooth(t):smooth(t))*.4:w;
 const bob=piece.jump>0?piece.jump:mix(idle,step,gaitWeight);
 const lean=phase==='windup'?-st.anticipation*smooth(t):phase==='recovery'?st.release*(1-smooth(t)):0;
 return {bob,lean:lean+st.lean*gaitWeight};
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
   actors.set(u.id,{x:u.x,y:u.y,weight:w});
   const timing=CHASSIS[u.type]&&u.chassis&&u.attack?ATTACK_TIMING[u.type]:null;
   const duration=timing?(u.attack.phase==='windup'?attackWindup(u):timing.recovery*attackTimeScale(u)+timing.windup*attackTimeScale(u)-attackWindup(u)):undefined;
   return {...u,motionBlend:w,attackDuration:duration};
  });
  lastTime=battle.time;
  return {...battle,units};
 }
 return {reset,decorate};
}
export function animationFields(u){return {motionBlend:u.motionBlend,poseTime:u.poseTime,poseElapsed:u.poseElapsed,attackDuration:u.attackDuration};}
