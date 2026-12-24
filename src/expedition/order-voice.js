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
 let active=null,activeSpeaker=null,last=-Infinity,lastContext=-Infinity,lastSpeaker=null;
 function stop(){if(active){active.pause();active=null;}activeSpeaker=null;}
 function clear(){stop();last=lastContext=-Infinity;lastKind.clear();lastSpeaker=null;}
 function play(type,event='rally',automatic=false,speaker=null){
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
   active=clip;activeSpeaker=speaker;last=time;
   if(event==='rally')next[role]=(index+1)%list.length;
   if(automatic){lastContext=time;lastKind.set(event,time);}
   clip.play()?.catch(()=>{if(active===clip){active=null;activeSpeaker=null;}});
   return true;
  }catch{active=null;activeSpeaker=null;return false;}
 }
 // The server snapshot defines the eligible roster. Never retain a departed
 // speaker for the final banked cue; the nonverbal confirmation covers it.
 function survivors(team){
  const live=team.filter(u=>u.hp>0);
  if(activeSpeaker!=null&&!live.some(u=>u.id===activeSpeaker))stop();
  return live;
 }
 function respond(event,live,automatic=false){
  const eligible=live.filter(u=>event==='rally'?rally[roleFor(u.type)]?.length:contextual[roleFor(u.type)]?.[event]);
  if(!eligible.length)return false;
  const index=eligible.findIndex(u=>u.id===lastSpeaker);
  const fighter=eligible[(index+1)%eligible.length];
  if(!play(fighter.type,event,automatic,fighter.id))return false;
  lastSpeaker=fighter.id;return true;
 }
 function command(key,team){const live=survivors(team),event=explicit[key];return !!event&&respond(event,live);}
 function observe({team,context,finds,baseline,done}){
  const live=survivors(team);
  if(baseline||hidden())return false;
  const event=context??(finds.length?'loot':null);
  return !!event&&(!done||event==='banked')&&respond(event,live,true);
 }
 return {play,command,observe,stop,clear};
}
