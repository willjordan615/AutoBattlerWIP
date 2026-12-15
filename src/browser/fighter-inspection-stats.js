import {stats} from '../simulation.js?v=engine-360-r16';

const fmt=n=>Number(n).toFixed(2).replace(/\.00$/,'');
export function fighterInspectionStats(match,inspected,battle){
 const player=match?.players[inspected?.owner],ch=player?.squad[inspected?.slot];if(!ch)return null;
 const live=battle?.units.find(u=>u.summonedBy==null&&u.owner===inspected.owner&&u.id%100===inspected.slot);
 const st=live?stats(live):stats({type:ch.type,chassis:ch,squadSize:player.squad.length});
 return {state:live?(live.hp>0?'Active':'Defeated'):'Between rounds / not deployed',hp:live?fmt(Math.max(0,live.hp))+' / '+fmt(live.maxHp):fmt(st.hp)+' maximum',damage:fmt(st.damage)+' / '+st.defense,range:fmt(st.range)+' / '+fmt(st.rate)+'s',speed:fmt(st.speed)};
}
export function refreshInspectorLive({root,match,inspected,battle}){
 const values=fighterInspectionStats(match,inspected,battle);if(!values)return;
 for(const node of root.querySelectorAll?.('[data-live-stat]')||[]){const value=values[node.dataset.liveStat];if(value!==undefined&&node.textContent!==value)node.textContent=value;}
 root.refreshDiagnostics?.();
}
// One bounded, read-only event renderer for the tactical preview and event tray.
export function refreshCombatEvents(root,events=[]){
 if(!root)return;
 const signature=JSON.stringify(events);
 if(root.dataset.events===signature)return;
 root.dataset.events=signature;root.replaceChildren();
 for(const event of events){
  const row=document.createElement('div');row.className='combat-event-row';
  const parts=/^(\d+(?:\.\d+)?s) · (.*)$/.exec(event);
  if(parts){
   const time=document.createElement('span');time.className='combat-event-time';time.textContent=parts[1];
   const message=document.createElement('span');message.className='combat-event-message';message.textContent=parts[2];
   row.append(time,message);
  }else row.textContent=event;
  root.append(row);
 }
 if(!events.length){const row=document.createElement('div');row.className='combat-event-empty';row.textContent='Combat underway · events will appear here.';root.append(row);}
}
// Portrait roster is a normal layout region, independent of the desktop disclosure.
export function draftedModuleEntries(ch){
 const entries=new Map();
 for(const m of ch.modules||[]){
  const key=m.key||(m.passiveSlot?ch.passives[m.passiveSlot-1]:null);
  const name=(m.name||key||'Upgrade').replace(/^(Attack|Targeting|Tactics|Utility|Passive|Morphology): /,'').replace(/ ×\d+$/,'');
  const id=m.kind+':'+(key||name),prior=entries.get(id);
  const count=m.kind==='utility'&&key?Math.max(1,ch.mods[key]||1):(prior?.count||0)+1;
  entries.set(id,{key,kind:m.kind,name,count});
 }
 return [...entries.values()];
}
// Keep the public roster mounted during ticks; only text and HP bars change.
