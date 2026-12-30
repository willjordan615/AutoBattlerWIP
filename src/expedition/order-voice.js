import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {resolveVoiceStyle} from '../armory-voice-style.js?v=voice5';

const contextual={
 heavy:{
  hold:['../../assets/audio/extraction-voice-heavy-hold.ogg'],
  flee:['../../assets/audio/extraction-voice-heavy-flee.ogg'],
  extract:['../../assets/audio/extraction-voice-heavy-extract.ogg','../../assets/audio/extraction-voice-heavy-extract-1.ogg','../../assets/audio/extraction-voice-heavy-extract-2.ogg'],
  discovery:['../../assets/audio/extraction-voice-heavy-discovery.ogg','../../assets/audio/extraction-voice-heavy-discovery-1.ogg','../../assets/audio/extraction-voice-heavy-discovery-2.ogg'],
  danger:['../../assets/audio/extraction-voice-heavy-danger.ogg'],
  loot:['../../assets/audio/extraction-voice-heavy-loot.ogg'],
  channel:['../../assets/audio/extraction-voice-heavy-channel.ogg'],
  blocked:['../../assets/audio/extraction-voice-heavy-blocked.ogg'],
  banked:['../../assets/audio/extraction-voice-heavy-banked.ogg'],
  heard:['../../assets/audio/extraction-voice-heavy-heard-1.ogg','../../assets/audio/extraction-voice-heavy-heard-2.ogg'],
  horde:['../../assets/audio/extraction-voice-heavy-horde-1.ogg','../../assets/audio/extraction-voice-heavy-horde-2.ogg'],
  valuable:['../../assets/audio/extraction-voice-heavy-valuable-1.ogg','../../assets/audio/extraction-voice-heavy-valuable-2.ogg'],
  injured:['../../assets/audio/extraction-voice-heavy-injured-1.ogg','../../assets/audio/extraction-voice-heavy-injured-2.ogg'],
  bell:['../../assets/audio/extraction-voice-heavy-bell-1.ogg','../../assets/audio/extraction-voice-heavy-bell-2.ogg'],
 },
 scout:{
  hold:['../../assets/audio/extraction-voice-scout-hold-1.ogg'],
  flee:['../../assets/audio/extraction-voice-scout-flee-1.ogg'],
  extract:['../../assets/audio/extraction-voice-scout-extract-1.ogg','../../assets/audio/extraction-voice-scout-extract-2.ogg'],
  discovery:['../../assets/audio/extraction-voice-scout-discovery-1.ogg','../../assets/audio/extraction-voice-scout-discovery-2.ogg'],
  danger:['../../assets/audio/extraction-voice-scout-danger-1.ogg'],
  loot:['../../assets/audio/extraction-voice-scout-loot-1.ogg'],
  channel:['../../assets/audio/extraction-voice-scout-channel-1.ogg'],
  blocked:['../../assets/audio/extraction-voice-scout-blocked-1.ogg'],
  banked:['../../assets/audio/extraction-voice-scout-banked-1.ogg'],
  heard:['../../assets/audio/extraction-voice-scout-heard-1.ogg','../../assets/audio/extraction-voice-scout-heard-2.ogg'],
  horde:['../../assets/audio/extraction-voice-scout-horde-1.ogg','../../assets/audio/extraction-voice-scout-horde-2.ogg'],
  valuable:['../../assets/audio/extraction-voice-scout-valuable-1.ogg','../../assets/audio/extraction-voice-scout-valuable-2.ogg'],
  injured:['../../assets/audio/extraction-voice-scout-injured-1.ogg','../../assets/audio/extraction-voice-scout-injured-2.ogg'],
  bell:['../../assets/audio/extraction-voice-scout-bell-1.ogg','../../assets/audio/extraction-voice-scout-bell-2.ogg'],
 },
 female:{
  hold:['../../assets/audio/extraction-voice-female-hold.ogg'],
  flee:['../../assets/audio/extraction-voice-female-flee.ogg'],
  extract:['../../assets/audio/extraction-voice-female-extract.ogg','../../assets/audio/extraction-voice-female-extract-1.ogg','../../assets/audio/extraction-voice-female-extract-2.ogg'],
  discovery:['../../assets/audio/extraction-voice-female-discovery.ogg','../../assets/audio/extraction-voice-female-discovery-1.ogg','../../assets/audio/extraction-voice-female-discovery-2.ogg'],
  danger:['../../assets/audio/extraction-voice-female-danger.ogg'],
  loot:['../../assets/audio/extraction-voice-female-loot.ogg'],
  channel:['../../assets/audio/extraction-voice-female-channel.ogg'],
  blocked:['../../assets/audio/extraction-voice-female-blocked.ogg'],
  banked:['../../assets/audio/extraction-voice-female-banked.ogg'],
  heard:['../../assets/audio/extraction-voice-female-heard-1.ogg','../../assets/audio/extraction-voice-female-heard-2.ogg'],
  horde:['../../assets/audio/extraction-voice-female-horde-1.ogg','../../assets/audio/extraction-voice-female-horde-2.ogg'],
  valuable:['../../assets/audio/extraction-voice-female-valuable-1.ogg','../../assets/audio/extraction-voice-female-valuable-2.ogg'],
  injured:['../../assets/audio/extraction-voice-female-injured-1.ogg','../../assets/audio/extraction-voice-female-injured-2.ogg'],
  bell:['../../assets/audio/extraction-voice-female-bell-1.ogg','../../assets/audio/extraction-voice-female-bell-2.ogg'],
 },
 grim:{
  hold:["../../assets/audio/extraction-voice-grim-hold-1.ogg","../../assets/audio/extraction-voice-grim-hold-2.ogg"],
  flee:["../../assets/audio/extraction-voice-grim-flee-1.ogg","../../assets/audio/extraction-voice-grim-flee-2.ogg"],
  extract:["../../assets/audio/extraction-voice-grim-extract-1.ogg","../../assets/audio/extraction-voice-grim-extract-2.ogg"],
  discovery:["../../assets/audio/extraction-voice-grim-discovery-1.ogg","../../assets/audio/extraction-voice-grim-discovery-2.ogg"],
  danger:["../../assets/audio/extraction-voice-grim-danger-1.ogg","../../assets/audio/extraction-voice-grim-danger-2.ogg"],
  loot:["../../assets/audio/extraction-voice-grim-loot-1.ogg"],
  channel:["../../assets/audio/extraction-voice-grim-channel-1.ogg"],
  blocked:["../../assets/audio/extraction-voice-grim-blocked-1.ogg"],
  banked:["../../assets/audio/extraction-voice-grim-banked-1.ogg"],
  heard:["../../assets/audio/extraction-voice-grim-heard-1.ogg"],
  horde:["../../assets/audio/extraction-voice-grim-horde-1.ogg"],
  valuable:["../../assets/audio/extraction-voice-grim-valuable-1.ogg"],
  injured:["../../assets/audio/extraction-voice-grim-injured-1.ogg"],
  bell:["../../assets/audio/extraction-voice-grim-bell-1.ogg"],
 },
 warden:{
  hold:["../../assets/audio/extraction-voice-warden-hold-1.ogg","../../assets/audio/extraction-voice-warden-hold-2.ogg"],
  flee:["../../assets/audio/extraction-voice-warden-flee-1.ogg","../../assets/audio/extraction-voice-warden-flee-2.ogg"],
  extract:["../../assets/audio/extraction-voice-warden-extract-1.ogg","../../assets/audio/extraction-voice-warden-extract-2.ogg"],
  discovery:["../../assets/audio/extraction-voice-warden-discovery-1.ogg","../../assets/audio/extraction-voice-warden-discovery-2.ogg"],
  danger:["../../assets/audio/extraction-voice-warden-danger-1.ogg","../../assets/audio/extraction-voice-warden-danger-2.ogg"],
  loot:["../../assets/audio/extraction-voice-warden-loot-1.ogg"],
  channel:["../../assets/audio/extraction-voice-warden-channel-1.ogg"],
  blocked:["../../assets/audio/extraction-voice-warden-blocked-1.ogg"],
  banked:["../../assets/audio/extraction-voice-warden-banked-1.ogg"],
  heard:["../../assets/audio/extraction-voice-warden-heard-1.ogg"],
  horde:["../../assets/audio/extraction-voice-warden-horde-1.ogg"],
  valuable:["../../assets/audio/extraction-voice-warden-valuable-1.ogg"],
  injured:["../../assets/audio/extraction-voice-warden-injured-1.ogg"],
  bell:["../../assets/audio/extraction-voice-warden-bell-1.ogg"],
 },
};
const rally={
 heavy:['../../assets/audio/rally-heavy-1.ogg','../../assets/audio/rally-heavy-2.ogg','../../assets/audio/rally-heavy-3.ogg','../../assets/audio/rally-heavy-4.ogg'],
 scout:['../../assets/audio/rally-scout-1.ogg','../../assets/audio/rally-scout-2.ogg','../../assets/audio/rally-scout-3.ogg','../../assets/audio/rally-scout-4.ogg'],
 female:['../../assets/audio/extraction-voice-female-rally-1.ogg','../../assets/audio/extraction-voice-female-rally-2.ogg','../../assets/audio/extraction-voice-female-rally-3.ogg'],
 grim:["../../assets/audio/extraction-voice-grim-rally-1.ogg","../../assets/audio/extraction-voice-grim-rally-2.ogg","../../assets/audio/extraction-voice-grim-rally-3.ogg","../../assets/audio/extraction-voice-grim-rally-4.ogg"],
 warden:["../../assets/audio/extraction-voice-warden-rally-1.ogg","../../assets/audio/extraction-voice-warden-rally-2.ogg","../../assets/audio/extraction-voice-warden-rally-3.ogg","../../assets/audio/extraction-voice-warden-rally-4.ogg"],
};
export const ORDER_VOICE_GAP_MS=5500;
const explicit={Rally:'rally',Regroup:'rally',Investigate:'rally',Queue:'rally',Loot:'rally',Recover:'rally',Hold:'hold',Flee:'flee',Avoid:'flee',Extract:'extract'};
export function createOrderVoice({settings=loadSettings,now=()=>performance.now(),hidden=()=>!!globalThis.document?.hidden,
 roleFor=resolveVoiceStyle,onCommandFailure=()=>{},makeMedia=url=>typeof Audio==='function'?new Audio(url):null}={}){
 const next=new Map(),lastKind=new Map();
 let priorSignals=null;
 let active=null,activeSpeaker=null,last=-Infinity,lastContext=-Infinity,lastSpeaker=null;
 function stop(){if(active){active.pause();active=null;}activeSpeaker=null;}
 function clear(){stop();last=lastContext=-Infinity;lastKind.clear();lastSpeaker=null;priorSignals=null;}
 function play(type,event='rally',automatic=false,speaker=null,command=false){
  const prefs=settings(),time=now();
  if(hidden()||!prefs.soundEnabled||!prefs.interfaceVolume){stop();return false;}
  if(!type)return false;
  // One shared speech window across the squad. Rapid commands use the UI
  // cue instead; ambient speech never interrupts a preceding acknowledgement.
  if(time-last<(command||automatic?ORDER_VOICE_GAP_MS:1450)||active&&!active.paused&&!active.ended)return false;
  if(automatic&&(time-lastContext<12000||time-(lastKind.get(event)??-Infinity)<30000))return false;
  const role=roleFor(type),list=event==='rally'?rally[role]:contextual[role]?.[event];
  const key=role+':'+event,index=next.get(key)??0,path=list?.[index];
  if(!path)return false;
  try{
   const clip=makeMedia(new URL(path+'?v=voice5',import.meta.url).href);
   if(!clip)return false;
   clip.volume=Math.min(1,Math.sqrt(prefs.interfaceVolume/100)*(role==='scout'?.73:.85));clip.preload='auto';
   if(role==='scout'){
    // Lower playback pitch roughly two semitones and soften the level.
    if('preservesPitch' in clip)clip.preservesPitch=false;
    if('webkitPreservesPitch' in clip)clip.webkitPreservesPitch=false;
    clip.playbackRate=.90;
   }
   active=clip;activeSpeaker=speaker;last=time;
   next.set(key,(index+1)%list.length);
   if(automatic){lastContext=time;lastKind.set(event,time);}
   clip.play()?.catch(()=>{if(active===clip){active=null;activeSpeaker=null;if(command)onCommandFailure();}});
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
 function respond(event,live,automatic=false,command=false){
  const eligible=live.filter(u=>event==='rally'?rally[roleFor(u.type)]?.length:contextual[roleFor(u.type)]?.[event]?.length);
  if(!eligible.length)return false;
  const index=eligible.findIndex(u=>u.id===lastSpeaker);
  const fighter=eligible[(index+1)%eligible.length];
  if(!play(fighter.type,event,automatic,fighter.id,command))return false;
  lastSpeaker=fighter.id;return true;
 }
 function command(key,team){const live=survivors(team),event=explicit[key];return !!event&&respond(event,live,false,true);}
 function observe({team,context,finds=[],baseline,done,signals={}}){
  const live=survivors(team);
  const prefs=settings();if(hidden()||!prefs.soundEnabled||!prefs.interfaceVolume){stop();priorSignals=null;return false;}
  const injured=live.filter(u=>u.maxHp>0&&u.hp/u.maxHp<=.4);
  const current={heard:!!signals.heard,horde:!!signals.horde,bell:!!signals.bell,injured:live.length>1&&injured.length>0};
  const prior=priorSignals;priorSignals=current;
  if(baseline||hidden())return false;
  const rises=kind=>!!prior&&current[kind]&&!prior[kind];
  const urgent=['blocked','channel','banked'].includes(context);
  const value=finds.some(item=>item.value>=50);
  const event=urgent?context:rises('bell')?'bell':rises('horde')?'horde':
   rises('injured')?'injured':context==='danger'?'danger':value?'valuable':
   context??(finds.length?'loot':rises('heard')?'heard':null);
  const healthy=event==='injured'?live.filter(u=>!injured.includes(u)):live;
  return !!event&&(!done||event==='banked')&&respond(event,healthy.length?healthy:live,true);
 }
 return {play,command,observe,stop,clear};
}

