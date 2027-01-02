// Anonymous deltas, not per-profile or per-session histories.
import {telemetryPreference} from './telemetry-preferences.js?v=2026-12-20-population-rate-6122';
import {RELEASE as BUILD} from './release.js?v=extraction-broadcast-637';
export const analyticsPreference=()=>telemetryPreference('playtime');
export function createPlayAnalytics({now=()=>performance.now(),visible=()=>!document.hidden,send=data=>fetch('./api/playtest/activity',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true})}={}){
 let enabled=false,last=now(),active=false,shown=visible(),mode=null,matchActive=false,soloSeconds=0,quickSeconds=0,starts=0,finishes=0,exits=0;
 const accrue=()=>{const t=now();if(enabled&&active&&shown){const dt=Math.min(600,Math.max(0,t-last)/1000);if(mode==='solo')soloSeconds+=dt;else if(mode==='quick')quickSeconds+=dt;}last=t;};
 const clear=()=>{active=false;matchActive=false;mode=null;soloSeconds=quickSeconds=starts=finishes=exits=0;last=now();shown=visible();};
 function flush(){accrue();if(!enabled)return;const data={schema:1,build:BUILD,soloSeconds:Math.min(86400,Math.floor(soloSeconds)),quickSeconds:Math.min(86400,Math.floor(quickSeconds)),starts:Math.min(1000,starts),finishes:Math.min(1000,finishes),exits:Math.min(1000,exits)};
  if(!data.soloSeconds&&!data.quickSeconds&&!data.starts&&!data.finishes&&!data.exits)return;
  soloSeconds%=1;quickSeconds%=1;starts=finishes=exits=0;
  // Best effort; no retries or persistent client queue.
  try{Promise.resolve(send(data)).catch(()=>{});}catch{}
 }
 return {
  enable(value){accrue();if(enabled===!!value)return;enabled=!!value;clear();},
  update({playing=false,phase,mode:nextMode}={}){
   accrue();if(!enabled)return;
   const inMatch=['solo','quick'].includes(nextMode)&&['draft','fight','results','over'].includes(phase);
   if(inMatch&&phase!=='over'&&!matchActive){matchActive=true;starts++;}
   if(matchActive&&phase==='over'){matchActive=false;finishes++;}
   else if(matchActive&&!inMatch){matchActive=false;exits++;}
   mode=nextMode;active=!!playing&&matchActive;shown=visible();
  },
  resetIdentity(){flush();clear();},
  visibility(){accrue();shown=visible();if(!shown)flush();},
  flush
 };
}
