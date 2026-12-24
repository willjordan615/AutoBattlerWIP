import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {resolveVoiceStyle} from '../armory-voice-style.js?v=voices1';

const contextual={
 heavy:{
  'hold':'../../assets/audio/extraction-voice-heavy-hold.ogg',
  'flee':'../../assets/audio/extraction-voice-heavy-flee.ogg',
  'extract':'../../assets/audio/extraction-voice-heavy-extract.ogg',
  'discovery':'../../assets/audio/extraction-voice-heavy-discovery.ogg',
  'danger':'../../assets/audio/extraction-voice-heavy-danger.ogg',
  'loot':'../../assets/audio/extraction-voice-heavy-loot.ogg',
  'channel':'../../assets/audio/extraction-voice-heavy-channel.ogg',
  'blocked':'../../assets/audio/extraction-voice-heavy-blocked.ogg',
  'banked':'../../assets/audio/extraction-voice-heavy-banked.ogg',
 },
 female:{
  'hold':'../../assets/audio/extraction-voice-female-hold.ogg',
  'flee':'../../assets/audio/extraction-voice-female-flee.ogg',
  'extract':'../../assets/audio/extraction-voice-female-extract.ogg',
  'discovery':'../../assets/audio/extraction-voice-female-discovery.ogg',
  'danger':'../../assets/audio/extraction-voice-female-danger.ogg',
  'loot':'../../assets/audio/extraction-voice-female-loot.ogg',
  'channel':'../../assets/audio/extraction-voice-female-channel.ogg',
  'blocked':'../../assets/audio/extraction-voice-female-blocked.ogg',
  'banked':'../../assets/audio/extraction-voice-female-banked.ogg',
 },
};
const rally={
 heavy:['../../assets/audio/rally-heavy-1.ogg','../../assets/audio/rally-heavy-2.ogg','../../assets/audio/rally-heavy-3.ogg','../../assets/audio/rally-heavy-4.ogg'],
 scout:['../../assets/audio/rally-scout-1.ogg','../../assets/audio/rally-scout-2.ogg','../../assets/audio/rally-scout-3.ogg','../../assets/audio/rally-scout-4.ogg'],
 female:['../../assets/audio/extraction-voice-female-rally-1.ogg','../../assets/audio/extraction-voice-female-rally-2.ogg','../../assets/audio/extraction-voice-female-rally-3.ogg']
};
const explicit={Rally:'rally',Hold:'hold',Flee:'flee',Extract:'extract'};
export function createOrderVoice({settings=loadSettings,now=()=>performance.now(),hidden=()=>!!globalThis.document?.hidden,
 roleFor=resolveVoiceStyle,makeMedia=url=>typeof Audio==='function'?new Audio(url):null}={}){
 const next={heavy:0,scout:0,female:0},lastKind=new Map();
 let active=null,last=-Infinity,lastContext=-Infinity,lastType=null;
 function stop(){if(active){active.pause();active=null;}}
 function clear(){stop();last=lastContext=-Infinity;lastKind.clear();lastType=null;}
 function play(type,event='rally',automatic=false){
  const prefs=settings(),time=now();
  if(hidden()||!prefs.soundEnabled||!prefs.interfaceVolume){stop();return false;}
  if(!type||time-last<1450||active&&!active.paused&&!active.ended)return false;
  if(automatic&&(time-lastContext<8000||time-(lastKind.get(event)??-Infinity)<25000))return false;
  const role=roleFor(type),list=rally[role],index=next[role],path=event==='rally'?list?.[index]:contextual[role]?.[event];
  if(!path)return false;
  try{
   const clip=makeMedia(new URL(path+'?v=voices1',import.meta.url).href);
   if(!clip)return false;
   clip.volume=Math.min(1,prefs.interfaceVolume/100*.85);clip.preload='auto';
   active=clip;last=time;
   if(event==='rally')next[role]=(index+1)%list.length;
   if(automatic){lastContext=time;lastKind.set(event,time);}
   clip.play()?.catch(()=>{if(active===clip)active=null;});
   return true;
  }catch{active=null;return false;}
 }
 const leader=(team,watch)=>team.find(u=>u.id===watch)??team[0];
 function command(key,team,watch){const event=explicit[key],lead=leader(team,watch);return !!event&&!!lead&&play(lead.type,event);}
 function observe({team,watch,context,finds,baseline,done}){
  const lead=leader(team,watch),type=lead?.type??(context==='banked'?lastType:null);
  if(lead)lastType=lead.type;
  if(baseline||hidden())return false;
  const event=context??(finds.length?'loot':null);
  return !!event&&(!done||event==='banked')&&play(type,event,true);
 }
 return {play,command,observe,stop,clear};
}
