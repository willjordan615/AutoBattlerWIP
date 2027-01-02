// Optional anonymous beta performance telemetry. No identifiers, cookies,
 // raw traces, device specs, battery status or browser memory fingerprinting.
import {telemetryPreference,setTelemetryPreference,isTelemetryKey} from '../telemetry-preferences.js?v=2026-12-20-population-rate-6122';
import {RELEASE as BUILD} from '../release.js?v=extraction-broadcast-637';
const SCENES=['menu','solo','quick','tutorial','codex','armory','dungeon'];
const PRESETS=['saver','balanced','high','legacy'];
export function performancePreference(){return telemetryPreference('performance');}
const buckets=(n,edges)=>{const i=edges.findIndex(x=>n<=x);return i<0?edges.length:i;};
const increment=(a,i)=>a[i]++;
export function createPerformanceTelemetry({now=()=>performance.now(),visible=()=>!document.hidden,send=data=>fetch('./api/playtest/performance',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true}),initial=false}={}){
 let enabled=initial,context={scene:'menu',active:false},lastSend=now(),rows=new Map(),previous=null,generation=0;
 function enable(value){if(enabled===!!value)return;enabled=!!value;generation++;rows.clear();previous=null;lastSend=now();}
 function setScene(scene,active){if(context.scene!==scene||context.active!==!!active)previous=null;context={scene,active:!!active};}
 function begin({scene=context.scene,active=context.active,preset='legacy',fps=60,canvas,estimate}={}){
  if(!enabled||!visible()||!active||!SCENES.includes(scene)||!PRESETS.includes(preset)||![20,30,60].includes(fps)||!canvas)return null;
  return {scene,preset,fps,canvas,estimate,t:now(),generation};
 }
 function finish(s){
  if(!s||!enabled||!visible()||s.generation!==generation)return;
  const t=now(),key=[s.scene,s.preset,s.fps].join(':');
  if(t-lastSend>=60000)flush();
  let row=rows.get(key);
  if(!row){row={schema:1,build:BUILD,scene:s.scene,preset:s.preset,fps:s.fps,frames:0,work:Array(7).fill(0),gaps:Array(6).fill(0),backingChanges:0,peakRasterMiB:0};rows.set(key,row);}
  if(row.frames>=3600)return;
  const width=s.canvas.width,height=s.canvas.height;row.frames++;
  increment(row.work,buckets(Math.max(0,t-s.t),[4,8,16,25,50,100]));
  if(previous?.key===key&&previous.canvas===s.canvas){
   const gap=s.t-previous.t;if(gap>=0&&gap<=1000)increment(row.gaps,buckets(gap,[17,34,50,100,250]));
   if(previous.width!==width||previous.height!==height)row.backingChanges++;
  }
  previous={key,canvas:s.canvas,t:s.t,width,height};
  if(row.frames===1||row.frames%60===0){let derived=0;try{derived=Math.max(0,Number(s.estimate?.())||0);}catch{}row.peakRasterMiB=Math.min(512,Math.max(row.peakRasterMiB,Math.ceil((width*height*4+derived)/1048576)));}
  if(row.frames>=3600)flush();
 }
 function flush(){
  lastSend=now();previous=null;if(!enabled){rows.clear();return;}
  const ready=[...rows.values()].filter(r=>r.frames>=60);rows.clear();
  // Bounded batches (or foreground exit), no retries or durable client queue.
  for(const row of ready)try{Promise.resolve(send(row)).catch(()=>{});}catch{}
 }
 function visibility(){previous=null;if(!visible())flush();}
 return {enable,setScene,begin,finish,flush,visibility,get enabled(){return enabled;}};
}
export const performanceTelemetry=createPerformanceTelemetry({initial:typeof document!=='undefined'&&performancePreference()});
export function setPerformancePreference(value){setTelemetryPreference('performance',value);performanceTelemetry.enable(performancePreference());}
if(typeof document!=='undefined'&&typeof window!=='undefined'){
 window.addEventListener?.('storage',e=>{if(isTelemetryKey(e.key))performanceTelemetry.enable(performancePreference());});
 document.addEventListener?.('visibilitychange',()=>performanceTelemetry.visibility());
 window.addEventListener?.('pagehide',()=>performanceTelemetry.flush());
}
export const presetForScale=scale=>scale===.75?'saver':scale===1?'balanced':scale===1.5?'high':'legacy';
