import {presentPublicNames} from './browser/public-player-names.js?v=public-alias-1';
// Server-authoritative stable, staged in the existing arena viewport.
import {moduleChip} from './browser/module-glyphs.js?v=2026-12-20-population-rate-6122';
import {renderStableDraft} from './browser/stable-draft.js?v=b13-627';
import {guidePath} from './browser/context-guide.js?v=b13-627';
import {championMedal} from './browser/champion-medal.js?v=champion-medal-1';
const amount=n=>n.toLocaleString('en-US');
export function createChampionsUI({prepare,showDetails,onOpen=()=>{},onClose=()=>{},onPreview=()=>{},onRequestClose=null}){
 const body=document.getElementById('championsEntries'),status=document.getElementById('championsStatus');
 let revision=0,busy=false,active=false,data=null,selected=null,fighter=0;
 const el=(tag,label,cls)=>{const n=document.createElement(tag);n.textContent=label;if(cls)n.className=cls;return n;};
 const decision=document.getElementById('squadDecision');
 let deciding=false,boardId=null,chosen=null,recipients=null;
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
 function selectFighter(slot){
  if(!entry()?.squad[slot])return;
  if(recipients&&!recipients.some(t=>t.slot===slot))chosen=null;
  fighter=slot;show(data,revision);
 }
 function show(value,seq){
  if(!active||seq!==revision)return;data=value;
  if(!entry())selected=(value.rewards||[]).find(r=>!r.locked&&value.entries.some(e=>e.id===r.entryId))?.entryId||value.entries.find(e=>e.id===value.nomination)?.id||value.entries[0]?.id||value.candidate?.id||null;
  const current=entry();fighter=Math.max(0,Math.min(fighter,(current?.squad.length||1)-1));onPreview(current,fighter);
  body.replaceChildren();status.textContent=amount(value.crowns??0)+' Crowns · '+value.entries.length+'/'+value.limit+' saved squads';
  const paid=id=>value.rewards?.some(r=>r.entryId===id&&r.paid);
  const action=(root,label,payload,confirmation=null,primary=false)=>{const b=el('button',label,primary?'champion-nominate':'secondary');b.type='button';b.onclick=async()=>{if(busy||deciding||!active||seq!==revision)return;
   if(confirmation){
    const original=selected;
    if(!await confirmSquad(label,confirmation))return;
    if(!active||seq!==revision||selected!==original||busy)return;
   }
   busy=true;b.disabled=true;
   try{
    const v=await request(payload);if(payload.draw)globalThis.window?.dispatchEvent?.(new Event('wallet-change'));
    if(!active||seq!==revision)return;
    if(payload.candidate)selected=payload.candidate;
    if(payload.draw)selected=payload.draw;
    if(payload.eventId&&payload.entryId===selected){
     const size=v.entries.find(e=>e.id===selected)?.squad.length;
     fighter=size>entry().squad.length?size-1:payload.slot;
    }
    show(v,seq);
    if(payload.draw)body.querySelector?.('.champion-reward')?.scrollIntoView?.({block:'nearest'});
   }catch(e){
    if(seq!==revision)return;
    if(payload.draw||payload.eventId){
     try{show(await request(),seq);}catch{}
    }
    if(seq===revision)status.textContent=e.message;
   }finally{busy=false;b.disabled=false;}};root.append(b);return b;};
  const teams=el('div','','champion-team-tabs');teams.setAttribute('aria-label','Saved teams');
  for(let n=0;n<value.limit;n++){const e=value.entries[n],b=el('button',e?'Team '+(n+1):'Empty '+(n+1),'secondary');b.type='button';b.disabled=!e;b.setAttribute('aria-pressed',String(!!e&&selected===e.id));const last=e?.contestBadges?.at(-1);if(last){const heading=el('span','','champion-team-label');heading.append(el('span','Team '+(n+1)),championMedal(document,last.placement,{...last,className:'champion-team-medal'}));b.replaceChildren(heading);}if(e&&e.id===value.nomination)b.append(el('small','Nominated'));if(e?.state==='entered')b.append(el('small','Entered'));else if(e&&value.rewards?.some(r=>r.entryId===e.id))b.append(el('small','Pick ready'));b.onclick=()=>{selected=e.id;fighter=0;show(data,seq);};teams.append(b);}
  if(value.candidate){const e=value.candidate,b=el('button','New winner','secondary');b.type='button';b.setAttribute('aria-pressed',String(selected===e.id));b.onclick=()=>{selected=e.id;fighter=0;show(data,seq);};teams.append(b);}body.append(teams);
  if(current){
   const row=el('div','','champion-selected-team');row.dataset.nominated=String(value.nomination===current.id);
   row.append(el('p',(current.id===value.nomination?'Nominated · ':current.state==='entered'?'Entered · ':'')+current.rounds+' rounds · '+new Date(current.earnedAt).toLocaleDateString(),'muted'));
   if(current.contestBadges?.length){const honors=el('div','','champion-contest-badges');honors.setAttribute('role','group');honors.setAttribute('aria-label','Champions Arena contest records');const count=current.contestBadges.length;honors.append(el('span',count+' '+(count===1?'badge':'badges'),'champion-badge-count'));for(const record of current.contestBadges)honors.append(championMedal(document,record.placement,{...record,className:'champion-contest-badge'}));row.append(honors);}
   const fighters=el('div','','champion-fighter-tabs');for(const [slot,c] of current.squad.entries()){const b=el('button',String(slot+1)+'. '+c.type,'secondary');b.type='button';b.dataset.art=c.type;b.setAttribute('aria-pressed',String(slot===fighter));b.onclick=()=>selectFighter(slot);fighters.append(b);}row.append(fighters);
   const chips=el('div','','champion-module-chips'),counts=new Map();for(const mod of current.squad[fighter].modules||[]){const key=mod.key||current.squad[fighter].passives[mod.passiveSlot-1]||mod.name,old=counts.get(key);counts.set(key,{mod,n:(old?.n||0)+1});}for(const [key,{mod,n}] of counts){const label=(mod.name||mod.key).replace(/^(Attack|Targeting|Tactics|Utility|Morphology|Passive): /,'')+(n>1?' ×'+n:'');chips.append(moduleChip(key,label,mod.kind));}if(!counts.size)chips.append(el('span','Starting fighter','muted'));row.append(chips);
   const actions=el('div','','champion-stable-actions');
   if(current.state==='candidate'){actions.append(guidePath(document,'candidate'));if(value.entries.length<value.limit)action(actions,'Save to empty slot',{candidate:current.id,replace:null},null,true);for(const [n,e] of value.entries.entries())if(e.state!=='entered'&&!paid(e.id))action(actions,'Replace Team '+(n+1),{candidate:current.id,replace:e.id},'The new winner will take this slot. The current squad will be permanently removed.');}
   else if(current.state==='entered')actions.append(el('p','In Champions Day · slot reserved','muted'));
   else{
    const reward=value.rewards?.find(r=>r.entryId===current.id&&!r.locked);
    if(reward){
     const id=reward.entryId+'/'+reward.eventId;
     if(boardId!==id){boardId=id;chosen=null;}
     renderStableDraft({row,el,current,reward,fighter,chosen,showDetails,action,
      choose:(key,targets)=>{
       if(busy)return;
       chosen=key;recipients=targets;
       if(targets&&!targets.some(t=>t.slot===fighter))fighter=targets[0].slot;
       show(data,seq);
      },
      focus:slot=>{if(!busy&&slot!==fighter)selectFighter(slot);}
     });
    }else if(Number.isSafeInteger(current.drawCost)){
     const price=amount(current.drawCost),short=current.drawCost-value.crowns;
     const bar=el('div','','champion-investment');
     const info=el('div','');
     info.append(el('strong',current.draftCount+' active picks'),
      el('p',short>0?amount(short)+' more Crowns needed':'Keep 1 of 4 random offers','muted'));
     bar.append(info);
     const label='Draw · '+price+' Crowns';
     const message='Spend '+price+' Crowns on Team '+(value.entries.indexOf(current)+1)+
      '? Choose one permanent upgrade or recruit from four random offers. The draw is saved and cannot be rerolled or refunded. You’ll have '+
      amount(value.crowns-current.drawCost)+' Crowns left.';
     action(bar,label,{draw:current.id,draftRevision:current.draftRevision,cost:current.drawCost},message,true).disabled=short>0;
     row.append(bar);
     const rules=el('details','','champion-draw-rules');
     rules.append(el('summary','How Crown drafts work'),guidePath(document,'permanent'),
      el('p','Bank Crowns in Extraction. Each draw offers four choices. Choose one upgrade or recruit. Each fighter after the first and each equipped module stack count toward this squad’s next price. Replaced modules stop counting. Champions Day rewards are free.'));
     row.append(rules);
    }
    action(actions,value.nomination===current.id?'Withdraw nomination':'Nominate for Arena Day',{nominate:value.nomination===current.id?null:current.id},null,value.nomination!==current.id);if(!reward?.paid)action(actions,'Retire squad',{retire:current.id},'Team '+(value.entries.indexOf(current)+1)+' will be permanently removed from your stable.');
   }row.append(actions);body.append(row);
   const tab=fighters.children?.[fighter];
   if(tab&&fighters.scrollWidth>fighters.clientWidth){
    fighters.scrollLeft=tab.offsetLeft-fighters.offsetLeft-(fighters.clientWidth-tab.offsetWidth)/2;
   }
  }
  if(value.lastEvent){const e=value.lastEvent,d=el('details','','champion-final-results');d.append(el('summary','Last Champions Day'+(e.placement?' · #'+e.placement:'')));const list=el('div','','champions-live-standings');for(const [n,r] of e.standings.entries())list.append(el('div',(n+1)+'. '+r.name+' · '+r.wins+'–'+(r.played-r.wins)));d.append(list);body.append(d);}
 }
 async function open({victory=false}={}){if(active)return;active=true;data=null;selected=null;fighter=0;boardId=chosen=null;const seq=++revision;body.replaceChildren();status.textContent='Loading saved squads…';onOpen();try{await prepare();const v=await request();if(victory)selected=v.candidate?.id||v.entries[0]?.id;show(v,seq);}catch(e){if(seq===revision)status.textContent=e.message||'Champions stable unavailable';}}
 function dismiss(){if(decision?.open)decision.close('cancel');active=false;revision++;data=null;selected=null;body.replaceChildren();}
 function close(){if(!active)return;dismiss();onClose();}
 document.getElementById('championsClose').onclick=()=>onRequestClose?onRequestClose():close();
 return {open,close,dismiss,selectFighter};
}
