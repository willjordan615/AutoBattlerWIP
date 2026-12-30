// Snapshot-only combat sound. Events are stamped by the stream worker, not
// the simulation, so command-triggered snapshots cannot replay a combat burst.
import {createAudioManager,classifyAudioEvent} from '../audio-manager.js?v=2026-12-20-population-rate-6122';
import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';

export const HEARING_RADIUS=760;
export function localCombatEvents(events,units,lead){
 if(!lead)return [];
 const known=new Map(units.map(u=>[u.id,u])),heard=[];
 for(const e of events){
  if(!classifyAudioEvent(e)||!Number.isFinite(e.x)||!Number.isFinite(e.y))continue;
  // Only an already visible participant can locate a sound. Never pan from
  // a concealed actor's exact event coordinates; distant noise stays coarse.
  const actor=known.get(e.kind==='damage'||e.kind==='attackContact'?e.targetId:e.sourceId)
   ??known.get(e.sourceId)??known.get(e.targetId);
  if(!actor||Math.hypot(e.x-lead.x,e.y-lead.y)>HEARING_RADIUS||
   Math.hypot(actor.x-lead.x,actor.y-lead.y)>HEARING_RADIUS)continue;
  heard.push({...e,x:360+360*(actor.x-lead.x)/HEARING_RADIUS});
 }
 return heard;
}
export function createExtractionCombatAudio({manager=createAudioManager(),settings=loadSettings,hidden=()=>!!globalThis.document?.hidden}={}){
 let run=null,lastSeq=-1,lastTick=-1,configured='';
 function configure(){
  const prefs=settings(),key=[prefs.soundEnabled,prefs.combatVolume,prefs.interfaceVolume].join('/');
  if(key!==configured){
   configured=key;
   // Match Extraction's ambient loudness curve; don't change the arena mixer.
   const volume=v=>100*Math.sqrt(Math.max(0,Math.min(100,v))/100);
   manager.configure({...prefs,combatVolume:volume(prefs.combatVolume),interfaceVolume:volume(prefs.interfaceVolume)});
  }
  return prefs;
 }
 function clear(){run=null;lastSeq=lastTick=-1;manager.stop();}
 function receive({runId,tick,units=[],dead=[],events=[],watch,baseline=false,done=false}){
  configure();
  const changed=run!==runId;
  if(changed){clear();run=runId;}
  const fresh=events.filter(e=>Number.isSafeInteger(e.eventSeq)?e.eventSeq>lastSeq:tick>lastTick);
  for(const e of events)if(Number.isSafeInteger(e.eventSeq))lastSeq=Math.max(lastSeq,e.eventSeq);
  lastTick=Math.max(lastTick,tick);
  if(changed||baseline||done||hidden())return;
  const living=units.filter(u=>u.owner===0&&u.hp>0);
  const lead=living.find(u=>u.id===watch)??living[0];
  const cues=localCombatEvents(fresh,[...units,...dead],lead);
  if(cues.length)manager.events(cues);
 }
 function unlock(){configure();return manager.unlock();}
 function confirm(){configure();return manager.play('confirm');}
 return {receive,unlock,confirm,clear,visibility(value){manager.visibility(value);},stop(){manager.stop();}};
}
