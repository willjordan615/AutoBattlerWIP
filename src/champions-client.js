// Server-authoritative stable, staged in the existing arena viewport.
import {moduleChip} from './browser/module-glyphs.js?v=2026-12-12-champions-rewards-611';
export function createChampionsUI({prepare,onOpen=()=>{},onClose=()=>{},onPreview=()=>{},onRequestClose=null}){
 const body=document.getElementById('championsEntries'),status=document.getElementById('championsStatus');
 let revision=0,busy=false,active=false,data=null,selected=null,fighter=0;
 const el=(tag,label,cls)=>{const n=document.createElement(tag);n.textContent=label;if(cls)n.className=cls;return n;};
 const entry=()=>data?.entries.find(e=>e.id===selected)||(data?.candidate?.id===selected?data.candidate:null);
 async function request(payload){const res=await fetch('./api/champions',{method:payload?'POST':'GET',...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});const value=await res.json();if(!res.ok)throw Error(value.error||'Champions stable unavailable');return value;}
 function selectFighter(slot){if(!entry()?.squad[slot])return;fighter=slot;show(data,revision);}
 function show(value,seq){
  if(!active||seq!==revision)return;data=value;
  if(!entry())selected=value.entries.find(e=>e.id===value.nomination)?.id||value.entries[0]?.id||value.candidate?.id||null;
  const current=entry();fighter=Math.max(0,Math.min(fighter,(current?.squad.length||1)-1));onPreview(current,fighter);
  body.replaceChildren();status.textContent=value.entries.length+'/'+value.limit+' saved squads'+(value.candidate?' · New winner waiting':'');
  const action=(root,label,payload,confirmation=null,primary=false)=>{const b=el('button',label,primary?'champion-nominate':'secondary');b.type='button';b.onclick=async()=>{if(busy||!active||seq!==revision||(confirmation&&!globalThis.confirm(confirmation)))return;busy=true;b.disabled=true;try{const v=await request(payload);if(payload.candidate)selected=payload.candidate;show(v,seq);}catch(e){if(seq===revision)status.textContent=e.message;}finally{busy=false;b.disabled=false;}};root.append(b);return b;};
  const teams=el('div','','champion-team-tabs');teams.setAttribute('aria-label','Saved teams');
  for(let n=0;n<value.limit;n++){const e=value.entries[n],b=el('button',e?'Team '+(n+1):'Empty '+(n+1),'secondary');b.type='button';b.disabled=!e;b.setAttribute('aria-pressed',String(!!e&&selected===e.id));if(e&&e.id===value.nomination)b.append(el('small','Nominated'));if(e?.state==='entered')b.append(el('small','Entered'));b.onclick=()=>{selected=e.id;fighter=0;show(data,seq);};teams.append(b);}
  if(value.candidate){const e=value.candidate,b=el('button','New winner','secondary');b.type='button';b.setAttribute('aria-pressed',String(selected===e.id));b.onclick=()=>{selected=e.id;fighter=0;show(data,seq);};teams.append(b);}body.append(teams);
  if(!current){body.append(el('p','Win a completed Quick Play match to earn your first eligible squad.','muted'));}
  else{
   const row=el('div','','champion-selected-team');row.dataset.nominated=String(value.nomination===current.id);
   row.append(el('p',(current.id===value.nomination?'Nominated · ':current.state==='entered'?'Entered · ':'')+current.rounds+' rounds · '+new Date(current.earnedAt).toLocaleDateString(),'muted'));
   const fighters=el('div','','champion-fighter-tabs');for(const [slot,c] of current.squad.entries()){const b=el('button',String(slot+1)+'. '+c.type,'secondary');b.type='button';b.dataset.art=c.type;b.setAttribute('aria-pressed',String(slot===fighter));b.onclick=()=>selectFighter(slot);fighters.append(b);}row.append(fighters);
   const chips=el('div','','champion-module-chips'),counts=new Map();for(const mod of current.squad[fighter].modules||[]){const key=mod.key||mod.name,old=counts.get(key);counts.set(key,{mod,n:(old?.n||0)+1});}for(const {mod,n} of counts.values()){const label=(mod.name||mod.key).replace(/^(Attack|Targeting|Tactics|Utility|Morphology|Passive): /,'')+(n>1?' ×'+n:'');chips.append(moduleChip(mod.key||'',label,mod.kind));}if(!counts.size)chips.append(el('span','Starting fighter','muted'));row.append(chips);
   const actions=el('div','','champion-stable-actions');row.append(actions);
   if(current.state==='candidate'){if(value.entries.length<value.limit)action(actions,'Save to empty slot',{candidate:current.id,replace:null},null,true);for(const [n,e] of value.entries.entries())if(e.state!=='entered')action(actions,'Replace Team '+(n+1),{candidate:current.id,replace:e.id},'Permanently replace this saved squad?');}
   else if(current.state==='entered')actions.append(el('p','In Champions Day · slot reserved','muted'));
   else{const reward=(value.rewards||[]).find(r=>r.entryId===current.id);if(reward){const details=el('details','','champion-reward');details.append(el('summary','Tournament bonus · Choose one module'));for(const offer of reward.offers){const option=el('div','','round-stat');option.append(el('strong',offer.name));for(const target of offer.targets)action(option,'Fighter '+(target.slot+1)+' · '+current.squad[target.slot].type+(target.replaces?' · replace '+target.replaces:''),{entryId:current.id,eventId:reward.eventId,module:offer.key,slot:target.slot,passiveSlot:target.passiveSlot},target.replaces?'Replace '+target.replaces+' with '+offer.name+'?':null);details.append(option);}row.append(details);}
    action(actions,value.nomination===current.id?'Withdraw nomination':'Nominate for Arena Day',{nominate:value.nomination===current.id?null:current.id},null,value.nomination!==current.id);action(actions,'Retire squad',{retire:current.id},'Permanently retire this eligible squad?');
   }body.append(row);
  }
  if(value.lastEvent){const e=value.lastEvent,d=el('details','','champion-final-results');d.append(el('summary','Last Champions Day'+(e.placement?' · #'+e.placement:'')));const list=el('div','','champions-live-standings');for(const [n,r] of e.standings.entries())list.append(el('div',(n+1)+'. '+r.name+' · '+r.wins+'–'+(r.played-r.wins)));d.append(list);body.append(d);}
  const info=el('details','','champion-stable-info');info.append(el('summary','How Champions Day works'),el('p','Nominate one saved squad for the next tournament. Selected builds and display names appear in public replays. Every squad returns intact. Human top-three finishers earn one module draft.','muted'));body.append(info);
 }
 async function open({victory=false}={}){if(active)return;active=true;data=null;selected=null;fighter=0;const seq=++revision;body.replaceChildren();status.textContent='Loading saved squads…';onOpen();try{await prepare();const v=await request();if(victory)selected=v.candidate?.id||v.entries[0]?.id;show(v,seq);}catch(e){if(seq===revision)status.textContent=e.message||'Champions stable unavailable';}}
 function dismiss(){active=false;revision++;data=null;selected=null;body.replaceChildren();}
 function close(){if(!active)return;dismiss();onClose();}
 document.getElementById('championsClose').onclick=()=>onRequestClose?onRequestClose():close();
 return {open,close,dismiss,selectFighter};
}
