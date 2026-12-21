import {presentPublicNames} from './browser/public-player-names.js?v=public-alias-1';
// Server-authoritative stable, staged in the existing arena viewport.
import {moduleChip,applyModuleGlyph} from './browser/module-glyphs.js?v=2026-12-20-population-rate-6122';
import {catalog} from './headless.js?v=engine-360-r16';
import {cardDetail,cardSummary,SUMMARIES} from './module-info.js?v=engine-360-r16';
import {CHASSIS} from './simulation.js?v=engine-360-r16';
const rewardCards=new Map(catalog.filter(c=>c.kind!=='unit').map(c=>[c.key,c]));
const cleanName=name=>name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology|Passive): /,'');
import {championMedal} from './browser/champion-medal.js?v=champion-medal-1';
const kindLabels={attack:'Attack',target:'Tactics',utility:'Utility',passive:'Passive',morphology:'Morphology'};
export function createChampionsUI({prepare,onOpen=()=>{},onClose=()=>{},onPreview=()=>{},onRequestClose=null}){
 const body=document.getElementById('championsEntries'),status=document.getElementById('championsStatus');
 let revision=0,busy=false,active=false,data=null,selected=null,fighter=0;
 const el=(tag,label,cls)=>{const n=document.createElement(tag);n.textContent=label;if(cls)n.className=cls;return n;};
 const decision=document.getElementById('squadDecision');
 let deciding=false;
 async function confirmSquad(label,message){
  if(!decision?.showModal||deciding)return false;
  deciding=true;
  try{
   document.getElementById('squadDecisionTitle').textContent=label+'?';
   document.getElementById('squadDecisionBody').textContent=message;
   document.getElementById('squadDecisionAccept').textContent=label;
   decision.returnValue='cancel';
   decision.showModal();
   await new Promise(resolve=>decision.addEventListener('close',resolve,{once:true}));
   return decision.returnValue==='accept';
  }finally{deciding=false;}
 }
 const entry=()=>data?.entries.find(e=>e.id===selected)||(data?.candidate?.id===selected?data.candidate:null);
 async function request(payload){const res=await fetch('./api/champions',{method:payload?'POST':'GET',...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});const value=await res.json();if(!res.ok)throw Error(value.error||'Champions stable unavailable');return presentPublicNames(value);}
 function selectFighter(slot){if(!entry()?.squad[slot])return;fighter=slot;show(data,revision);}
 function show(value,seq){
  if(!active||seq!==revision)return;data=value;
  if(!entry())selected=(value.rewards||[]).find(r=>!r.locked&&value.entries.some(e=>e.id===r.entryId))?.entryId||value.entries.find(e=>e.id===value.nomination)?.id||value.entries[0]?.id||value.candidate?.id||null;
  const current=entry();fighter=Math.max(0,Math.min(fighter,(current?.squad.length||1)-1));onPreview(current,fighter);
  body.replaceChildren();status.textContent=value.entries.length+'/'+value.limit+' saved squads'+(value.candidate?' · New winner waiting':'');
  const action=(root,label,payload,confirmation=null,primary=false)=>{const b=el('button',label,primary?'champion-nominate':'secondary');b.type='button';b.onclick=async()=>{if(busy||deciding||!active||seq!==revision)return;
   if(confirmation){
    const original=selected;
    if(!await confirmSquad(label,confirmation))return;
    if(!active||seq!==revision||selected!==original||busy)return;
   }
   busy=true;b.disabled=true;try{const v=await request(payload);if(payload.candidate)selected=payload.candidate;show(v,seq);}catch(e){if(seq===revision)status.textContent=e.message;}finally{busy=false;b.disabled=false;}};root.append(b);return b;};
  const teams=el('div','','champion-team-tabs');teams.setAttribute('aria-label','Saved teams');
  for(let n=0;n<value.limit;n++){const e=value.entries[n],b=el('button',e?'Team '+(n+1):'Empty '+(n+1),'secondary');b.type='button';b.disabled=!e;b.setAttribute('aria-pressed',String(!!e&&selected===e.id));const last=e?.contestBadges?.at(-1);if(last){const heading=el('span','','champion-team-label');heading.append(el('span','Team '+(n+1)),championMedal(document,last.placement,{...last,className:'champion-team-medal'}));b.replaceChildren(heading);}if(e&&e.id===value.nomination)b.append(el('small','Nominated'));if(e?.state==='entered')b.append(el('small','Entered'));b.onclick=()=>{selected=e.id;fighter=0;show(data,seq);};teams.append(b);}
  if(value.candidate){const e=value.candidate,b=el('button','New winner','secondary');b.type='button';b.setAttribute('aria-pressed',String(selected===e.id));b.onclick=()=>{selected=e.id;fighter=0;show(data,seq);};teams.append(b);}body.append(teams);
  if(current){
   const row=el('div','','champion-selected-team');row.dataset.nominated=String(value.nomination===current.id);
   row.append(el('p',(current.id===value.nomination?'Nominated · ':current.state==='entered'?'Entered · ':'')+current.rounds+' rounds · '+new Date(current.earnedAt).toLocaleDateString(),'muted'));
   if(current.contestBadges?.length){const honors=el('div','','champion-contest-badges');honors.setAttribute('role','group');honors.setAttribute('aria-label','Champions Arena contest records');const count=current.contestBadges.length;honors.append(el('span',count+' '+(count===1?'badge':'badges'),'champion-badge-count'));for(const record of current.contestBadges)honors.append(championMedal(document,record.placement,{...record,className:'champion-contest-badge'}));row.append(honors);}
   const fighters=el('div','','champion-fighter-tabs');for(const [slot,c] of current.squad.entries()){const b=el('button',String(slot+1)+'. '+c.type,'secondary');b.type='button';b.dataset.art=c.type;b.setAttribute('aria-pressed',String(slot===fighter));b.onclick=()=>selectFighter(slot);fighters.append(b);}row.append(fighters);
   const chips=el('div','','champion-module-chips'),counts=new Map();for(const mod of current.squad[fighter].modules||[]){const key=mod.key||mod.name,old=counts.get(key);counts.set(key,{mod,n:(old?.n||0)+1});}for(const {mod,n} of counts.values()){const label=(mod.name||mod.key).replace(/^(Attack|Targeting|Tactics|Utility|Morphology|Passive): /,'')+(n>1?' ×'+n:'');chips.append(moduleChip(mod.key||'',label,mod.kind));}if(!counts.size)chips.append(el('span','Starting fighter','muted'));row.append(chips);
   const actions=el('div','','champion-stable-actions');
   if(current.state==='candidate'){if(value.entries.length<value.limit)action(actions,'Save to empty slot',{candidate:current.id,replace:null},null,true);for(const [n,e] of value.entries.entries())if(e.state!=='entered')action(actions,'Replace Team '+(n+1),{candidate:current.id,replace:e.id},'The new winner will take this slot. The current squad will be permanently removed.');}
   else if(current.state==='entered')actions.append(el('p','In Champions Day · slot reserved','muted'));
   else{const reward=(value.rewards||[]).find(r=>r.entryId===current.id&&!r.locked);if(reward){
    const panel=el('section','','champion-reward');panel.setAttribute('aria-label','Tournament bonus');
    panel.append(el('strong','Tournament bonus · Choose one module','champion-reward-title'),el('p','Select an upgrade, attach it to a fighter, then confirm.','muted'));
    const grid=el('div','','champion-reward-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','Reward module choices');
    const selection=el('div','','champion-reward-selection');let chosen=null,target=null;
    function renderSelection(){
     for(const button of grid.children){const selected=button.dataset.art===chosen?.key;button.setAttribute('aria-pressed',String(selected));button.classList.toggle('selected',selected);}
     selection.replaceChildren();if(!chosen){const confirm=el('button','Confirm pick','champion-nominate');confirm.type='button';confirm.disabled=true;selection.append(confirm);return;}
     const card=rewardCards.get(chosen.key)||chosen;
     selection.append(el('strong',cleanName(card.name)),el('p',cardDetail(card),'champion-reward-detail'));
     const slot=el('select','','champion-reward-fighter');slot.setAttribute('aria-label','Fighter to upgrade');
     for(const i of [...new Set(chosen.targets.map(t=>t.slot))]){const option=el('option','Attach to '+(i+1)+'. '+(CHASSIS[current.squad[i].type]?.name||current.squad[i].type));option.value=String(i);slot.append(option);}
     slot.value=String(target.slot);
     const utility=el('select','','champion-reward-utility');utility.setAttribute('aria-label','Utility slot');
     for(const t of chosen.targets.filter(t=>t.slot===target.slot)){const option=el('option',t.replaces?'Replace '+cleanName(rewardCards.get(t.replaces)?.name||t.replaces):'Use available slot');option.value=String(t.passiveSlot);utility.append(option);}
     utility.value=String(target.passiveSlot);utility.hidden=utility.options.length<2;
     const preview=el('output','','draft-assignment-preview');preview.setAttribute('aria-live','polite');
     const confirm=action(selection,'Confirm pick',{entryId:current.id,eventId:reward.eventId,module:chosen.key,slot:target.slot,passiveSlot:target.passiveSlot},target.replaces?'Replace '+target.replaces+' with '+card.name+'?':null,true);
     slot.onchange=()=>{if(busy)return;target=chosen.targets.find(t=>t.slot===Number(slot.value));renderSelection();};
     utility.onchange=()=>{if(busy)return;target=chosen.targets.find(t=>t.slot===target.slot&&t.passiveSlot===Number(utility.value));renderSelection();};
     preview.textContent=(target.replaces?'Replaces '+cleanName(rewardCards.get(target.replaces)?.name||target.replaces):'Attach '+cleanName(card.name))+' · Fighter '+(target.slot+1);
     selection.insertBefore(slot,confirm);selection.insertBefore(utility,confirm);selection.insertBefore(preview,confirm);
    }
    for(const offer of reward.offers){
     if(!offer.targets.length)continue;
     const card=rewardCards.get(offer.key)||offer,b=el('button','','choice draft-card');b.type='button';b.dataset.art=offer.key;b.dataset.kind=card.kind||'utility';b.setAttribute('aria-pressed','false');applyModuleGlyph(b,offer.key,card.kind);
     b.append(el('strong',cleanName(offer.name)),el('small',kindLabels[card.kind]||'Module','card-kind'),el('span',SUMMARIES[card.kind+':'+card.key]||cardSummary(card)));
     b.onclick=()=>{if(busy)return;chosen=offer;target=offer.targets.find(t=>t.slot===fighter)||offer.targets[0];renderSelection();};grid.append(b);
    }
    panel.append(grid,selection);renderSelection();row.append(panel);
   }
    action(actions,value.nomination===current.id?'Withdraw nomination':'Nominate for Arena Day',{nominate:value.nomination===current.id?null:current.id},null,value.nomination!==current.id);action(actions,'Retire squad',{retire:current.id},'Team '+(value.entries.indexOf(current)+1)+' will be permanently removed from your stable.');
   }row.append(actions);body.append(row);
  }
  if(value.lastEvent){const e=value.lastEvent,d=el('details','','champion-final-results');d.append(el('summary','Last Champions Day'+(e.placement?' · #'+e.placement:'')));const list=el('div','','champions-live-standings');for(const [n,r] of e.standings.entries())list.append(el('div',(n+1)+'. '+r.name+' · '+r.wins+'–'+(r.played-r.wins)));d.append(list);body.append(d);}
 }
 async function open({victory=false}={}){if(active)return;active=true;data=null;selected=null;fighter=0;const seq=++revision;body.replaceChildren();status.textContent='Loading saved squads…';onOpen();try{await prepare();const v=await request();if(victory)selected=v.candidate?.id||v.entries[0]?.id;show(v,seq);}catch(e){if(seq===revision)status.textContent=e.message||'Champions stable unavailable';}}
 function dismiss(){if(decision?.open)decision.close('cancel');active=false;revision++;data=null;selected=null;body.replaceChildren();}
 function close(){if(!active)return;dismiss();onClose();}
 document.getElementById('championsClose').onclick=()=>onRequestClose?onRequestClose():close();
 return {open,close,dismiss,selectFighter};
}
