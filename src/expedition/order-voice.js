import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';

// Presentation only: a squad speaks once on a locally dispatched rally.
// No server events, per-fighter audio instances, or simulation RNG.
export function createOrderVoice({settings=loadSettings,now=()=>performance.now(),hidden=()=>!!globalThis.document?.hidden,
 makeMedia=url=>typeof Audio==='function'?new Audio(url):null}={}){
 const next={heavy:1,scout:1};let active=null,last=-Infinity;
 function stop(){if(active){active.pause();active=null;}}
 function play(type){
  const prefs=settings(),time=now();
  if(hidden()||!prefs.soundEnabled||!prefs.interfaceVolume){stop();return false;}
  if(time-last<1450||active&&!active.paused&&!active.ended)return false;
  const role=type==='bruiser'?'heavy':'scout',index=next[role];
  try{
   const clip=makeMedia(new URL('../../assets/audio/rally-'+role+'-'+index+'.ogg?v=rally1',import.meta.url).href);
   if(!clip)return false;
   clip.volume=Math.min(1,prefs.interfaceVolume/100*.85);
   clip.preload='auto';
   active=clip;last=time;next[role]=index%4+1;
   clip.play()?.catch(()=>{if(active===clip)active=null;});
   return true;
  }catch{active=null;return false;}
 }
 return {play,stop};
}
