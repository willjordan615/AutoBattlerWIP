// Shared draft cards, selection controls and squad overview.
import {applyModuleGlyph} from './module-glyphs.js?v=2026-12-06-desktop-board-5405';
import {CHASSIS} from '../simulation.js?v=engine-360-r16';
import {legal,canEquip} from '../headless.js?v=engine-360-r16';
import {cardDetail,cardSummary,SUMMARIES} from '../module-info.js?v=engine-360-r16';
export function renderDraftView({view,completedDraft,match,status,phase,info,online,onlineState,localSeat,root,button,choose,chosen,COLORS,advance,skip,selection,pending=false,showDetails}){
 if(view==='draft'||view==='fight'||view==='results'||view==='over'){const draft=view==='results'||view==='over'?completedDraft:match.draft;status.textContent='Shared draft';phase.textContent='Round '+match.round+' draft';info.textContent=view==='draft'?(online?(onlineState?.turn===localSeat?'Your turn · choose an upgrade or skip.':'Waiting for '+(match.players[onlineState?.turn]?.name||'other players')+'.'):'Choose an upgrade or skip.'):'Round picks';for(const card of draft.originalPool){
 const pick=draft.picks.find(p=>p.uid===card.uid);
 const available=draft.pool.some(p=>p.uid===card.uid);
 const allowed=view==='draft'&&!pending&&available&&legal(match.players[localSeat],card)&&(!online||onlineState?.turn===localSeat);
 const b=button(card.name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,''),view==='draft'?(SUMMARIES[card.kind+':'+card.key]||cardSummary(card)):cardSummary(card),()=>{if(allowed)choose(card)});b.setAttribute('data-kind',card.kind);b.setAttribute('data-art',card.key);applyModuleGlyph(b,card.key,card.kind);const kind=document.createElement('small');kind.className='card-kind';kind.textContent=({attack:'Attack',target:'Tactics',utility:'Utility',passive:'Passive',morphology:'Morphology',unit:'Recruit'})[card.kind];b.append(kind);
 b.classList.add('draft-card');
 b.setAttribute('aria-pressed',String(chosen===card.uid));
 if(chosen===card.uid)b.classList.add('selected');
 if(!allowed){b.disabled=true;b.classList.add('unavailable')}
 if(pick){
  b.classList.add('claimed');if(pick.player===localSeat)b.classList.add('own-claim');
  const tag=document.createElement('sup');
  tag.className='draft-owner';
  tag.textContent=pick.player===localSeat?'You':match.players[pick.player].name;tag.style.color=COLORS[pick.player];b.setAttribute('data-owner',String(pick.player));
  b.append(tag);
  b.setAttribute('aria-label',card.name+', selected by '+(pick.player===localSeat?'you':match.players[pick.player].name));
 }else if(!legal(match.players[localSeat],card)&&view==='draft'){
  b.classList.add('squad-full');
  const tag=document.createElement('sup');
  tag.className='draft-owner';
  tag.textContent=card.kind==='unit'?'Full':'No slot';
  b.append(tag);
  b.setAttribute('aria-label',card.name+', squad full');
 }
 root.append(b)
}
const card=view==='draft'?draft.pool.find(c=>c.uid===chosen):null;
if(view==='draft'){
 selection.hidden=false;
 const detail=document.createElement('div');detail.className='draft-selection-head';
 const ownPick=draft.picks.find(p=>p.player===localSeat);const heading=document.createElement('strong');heading.textContent=pending?'Submitting choice…':ownPick?(ownPick.skipped?'Draft skipped':'Acquired · '+ownPick.card.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,'')):card?card.name:chosen==='skip'?'Skip selected':'Choose an upgrade';
 detail.append(heading);
 if(card){const more=document.createElement('button');more.type='button';more.className='secondary draft-more';more.textContent='Details';more.onclick=()=>showDetails(card.name,cardDetail(card));detail.append(more);}
 selection.append(detail);
 if(card){
  const description=document.createElement('p');description.className='draft-desktop-detail';
  description.textContent=cardDetail(card);selection.append(description);
 }
}
if(card&&card.kind!=='unit'){
 const slot=document.createElement('select');slot.id='slot';
 match.players[localSeat].squad.forEach((u,i)=>{
  if(!canEquip(u,card))return;
  const opt=document.createElement('option');opt.value=i;
  opt.textContent='Attach to '+(i+1)+'. '+CHASSIS[u.type].name+
   (card.kind==='utility'&&u.passives.includes(card.key)?' · upgrade to 2 copies':'');
  slot.append(opt);
 });
 slot.disabled=pending;slot.setAttribute('aria-label','Fighter to upgrade');selection.append(slot);
 if(card.kind==='passive'||card.kind==='utility'){
  const passive=document.createElement('select');passive.id='passiveSlot';
  const updateSlots=()=>{passive.replaceChildren();const u=match.players[localSeat].squad[Number(slot.value)||0];const upgrade=card.kind==='utility'&&u.passives.includes(card.key);for(let i=0;i<2;i++){const opt=document.createElement('option');opt.value=i;opt.textContent=upgrade?'Upgrade existing '+card.key:u.passives.length<2?'Use empty utility slot':'Replace '+u.passives[i];passive.append(opt)}passive.disabled=pending||upgrade||u.passives.length<2;};slot.onchange=updateSlots;updateSlots();passive.setAttribute('aria-label','Utility slot');selection.append(passive);
 }
}
if(view==='draft'){const yourTurn=online?onlineState?.turn===localSeat:match.draft.order[match.draft.turn]===localSeat;advance.style.display='';advance.disabled=pending||!chosen||!yourTurn;advance.textContent=pending?'Submitting…':chosen==='skip'?'Confirm skip':'Confirm pick';skip.style.display='';skip.disabled=pending||!yourTurn;skip.textContent=chosen==='skip'?'Cancel skip':'Skip';skip.setAttribute('aria-pressed',String(chosen==='skip'));}}
}
export function renderSquadView({$,match,localSeat,COLORS,view,showDetails,selectFighter,inspected}){
 const squad=$('squad');squad.replaceChildren();const heading=document.createElement('strong');heading.textContent='Your squad · '+(match?.players[localSeat].squad.length||0)+'/3';heading.style.color=COLORS[localSeat];squad.append(heading);if(view==='draft'&&match){const more=document.createElement('button');more.type='button';more.className='secondary draft-squad-more';more.textContent='Squad details';more.onclick=()=>showDetails('Your squad',match.players[localSeat].squad.map((u,i)=>(i+1)+'. '+CHASSIS[u.type].name+'\n'+(u.modules.length?u.modules.map(m=>m.name+(m.passiveSlot?' · Slot '+m.passiveSlot:'')).join('\n'):'No upgrades yet')).join('\n\n'));squad.append(more);}for(const [i,u] of (match?.players[localSeat].squad||[]).entries()){const row=document.createElement(view==='fight'?'button':'div');row.className=view==='fight'?'fighter secondary':'fighter';row.setAttribute('data-art',u.type);if(view==='fight'){row.type='button';row.dataset.squadSlot=String(i);row.setAttribute('aria-label','Inspect your '+CHASSIS[u.type].name+' '+(i+1));row.setAttribute('aria-pressed',String(inspected?.owner===localSeat&&inspected.slot===i));row.onclick=()=>selectFighter(localSeat,i);}const name=document.createElement('strong');name.className='fighter-name';name.textContent=(i+1)+'. '+CHASSIS[u.type].name;row.append(name);const upgrades=u.modules.filter(m=>!m.passiveSlot&&m.kind!=='utility'&&m.kind!=='passive').map(m=>m.name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,''));if(upgrades.length){const list=document.createElement('span');list.className='fighter-upgrades';list.textContent=' · '+upgrades.join(', ');row.append(list)}const slots=document.createElement('div');slots.className='fighter-slots';const label=document.createElement('span');label.className='slot-label';label.textContent='Utility';slots.append(label);for(let j=0;j<2;j++){const chip=document.createElement('span');const key=u.passives[j];chip.className='utility-slot'+(key?'':' empty');const module=u.modules.find(m=>m.passiveSlot===j+1);chip.textContent=key?(module?.name.replace(/^Utility: /,'')||key):'Empty';if(key&&applyModuleGlyph(chip,key,module?.kind))chip.classList.add('has-module-glyph');chip.setAttribute('aria-label','Utility slot '+(j+1)+': '+chip.textContent);slots.append(chip)}row.append(slots);squad.append(row)}
}
