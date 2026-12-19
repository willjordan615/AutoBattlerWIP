// Presentation-only budgets. Fixed engine STEP and authoritative time are never changed.
import {createPerformanceAdvisor} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
export const MIB=1048576;
export const RESOURCE_BUDGETS=Object.freeze({
 frames:16*MIB,teams:10*MIB,skin:4*MIB,face:4*MIB,terrain:12*MIB,obstacles:8*MIB,vfx:8*MIB
});
export function sceneFps(scene,fps){return scene==='menu'||scene==='armory'?Math.min(fps, fps<=30?20:30):fps;}
export function createResourceGovernor(){
 const advisor=createPerformanceAdvisor();let level=0,lastDraw=null,goodWindows=0,goodFrames=0,lastChange=-Infinity,draws=0;
 function profile(base,scene,{safeScale=false}={}){
  const fps=sceneFps(scene,base.fps),quality=Math.min(base.qualityFps??base.fps,level>=2?20:level===1?30:60);
  return {...base,fps,qualityFps:quality,scale:safeScale?Math.min(base.scale,level>=2?.75:level===1?1:1.5):base.scale,
   effectLimit:Math.min(base.effectLimit,level>=2?60:level===1?120:Infinity),
   afterimages:base.afterimages&&level===0,lightLimit:level>=2?6:level===1?12:undefined,adaptiveLevel:level};
 }
 function observe({now,work,fps,preset}){
  draws++;const elapsed=lastDraw===null?1000/fps:now-lastDraw;lastDraw=now;
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>1000||!Number.isFinite(work)||work<0){advisor.reset();goodWindows=goodFrames=0;return false;}
  // Two bad 60-frame windows to shed work, six good windows to recover.
  const target=1000/fps,good=work<target*.32&&elapsed<target*1.35;
  if(good)goodFrames++;else{goodFrames=0;goodWindows=0;}
  if(goodFrames>=60){goodFrames=0;goodWindows++;}
  const down=advisor.observe({elapsed,work,fps,preset:level===0?(preset==='high'?'high':'balanced'):level===1?'balanced':'saver'});
  if(down&&level<2&&now-lastChange>=5000){level++;lastChange=now;advisor.reset();goodFrames=goodWindows=0;return true;}
  if(level>0&&goodWindows>=6&&now-lastChange>=15000){level--;lastChange=now;advisor.reset();goodFrames=goodWindows=0;return true;}
  return false;
 }
 function suspend(){lastDraw=null;advisor.reset();goodFrames=goodWindows=0;}
 return {profile,observe,suspend,reset(){level=0;lastChange=-Infinity;suspend();},stats:()=>({level,draws})};
}
// One scheduled callback. Throttled scenes may sleep between frames; cinematic
// geometry and active combat can still use display-synchronized RAF.
export function createSceneClock({raf=fn=>requestAnimationFrame(fn),caf=id=>cancelAnimationFrame(id),delay=(fn,ms)=>setTimeout(fn,ms),undelay=id=>clearTimeout(id),now=()=>performance.now()}={}){
 let frame=null,timer=null,last=null,generation=0;
 function cancel(){generation++;if(frame!==null)caf(frame);if(timer!==null)undelay(timer);frame=timer=null;last=null;}
 function schedule(fn,{fps=60,visible=true,active=true,sleep=false}={}){
  if(!visible||!active||frame!==null||timer!==null)return false;
  const token=generation;const run=t=>{if(token!==generation)return;frame=timer=null;last=t;fn(t);};
  const wait=last===null?0:Math.max(0,1000/fps-(now()-last));
  if(sleep&&wait>1)timer=delay(()=>{if(token===generation)run(now());},wait);else frame=raf(run);
  return true;
 }
 return {schedule,cancel,get pending(){return frame!==null||timer!==null;}};
}
