// Shared draft cards, selection controls and squad overview.
import {applyModuleGlyph} from './module-glyphs.js?v=2026-12-13-headwear-fit-612';
import {CHASSIS} from '../simulation.js?v=engine-360-r16';
import {legal,canEquip,assign} from '../headless.js?v=engine-360-r16';
import {stats} from '../engine/stats.js?v=engine-360-r16';
import {cardDetail,cardSummary,SUMMARIES} from '../module-info.js?v=engine-360-r16&recruit=1';
// Preview the authoritative assignment on an isolated, one-turn copy. Never
// mutate the live match, consume its RNG, or run a combat simulation.
const PREVIEW_STATS={hp:'HP',damage:'DMG',defense:'DEF',speed:'Speed',range:'Range',rate:'Interval',radius:'Size',projectiles:'Shots',piercing:'Pierce',area:'Area',knockback:'Knockback'};
const cleanName=name=>name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,'');
const number=value=>String(Math.round(value*100)/100);
const unitStats=(unit,size)=>stats({type:unit.type,chassis:unit,squadSize:size,livingAllies:size-1,hp:1,stateTime:0});
export function previewDraftAssignment(player,card,index=0,passive=0){
 if(!card||!legal(player,card)||card.kind!=='unit'&&(!player.squad[index]||!canEquip(player.squad[index],card)))return null;
 const copy=JSON.parse(JSON.stringify(player)),offer={...card,uid:'preview'};
 const sandbox={phase:'draft',players:[copy],draft:{order:[0],turn:0,pool:[offer],picks:[]}};
 try{assign(sandbox,0,offer.uid,index,passive);}catch{return null;}
 if(card.kind==='unit'){
  const next=unitStats(copy.squad.at(-1),copy.squad.length);
  return {recipient:CHASSIS[card.key].name,changes:['Squad '+player.squad.length+' → '+copy.squad.length,'New fighter: '+number(next.hp)+' HP · '+number(next.damage)+' DMG','Squad HP and damage scale with size']};
 }
 const before=player.squad[index],after=copy.squad[index],a=unitStats(before,player.squad.length),b=unitStats(after,copy.squad.length),changes=[];
 for(const [key,label] of Object.entries(PREVIEW_STATS))if(number(a[key])!==number(b[key]))changes.push(label+' '+number(a[key])+' → '+number(b[key])+(key==='rate'?'s':''));
 if(card.kind==='utility'||card.kind==='passive'){
  const i=after.passives.indexOf(card.key),old=before.passives[i];
  if(old&&old!==card.key)changes.push('Replaces '+cleanName(before.modules.find(m=>m.passiveSlot===i+1)?.name||old));
  const count=after.mods[card.key]||0,prev=before.mods[card.key]||0;
  changes.push(card.kind==='utility'&&count>prev?cleanName(card.name)+' ×'+count:'Utility slot '+(i+1)+' · '+cleanName(card.name));
 }else if(card.kind==='target'||card.kind==='attack'){
  const count=after.modules.filter(m=>m.kind===card.kind&&(m.key===card.key||m.name===card.name)).length;
  if(count)changes.push(cleanName(card.name)+' ×'+count);
 }else if(card.kind==='morphology'&&!changes.length)changes.push(cleanName(card.name));
 if(!changes.length)changes.push(cleanName(card.name));
 return {recipient:(index+1)+'. '+CHASSIS[before.type].name,changes};
}
function updateAssignment(selection,player,card){
 const slot=selection.children?Array.from(selection.children).find(n=>n.id==='slot'):null;
 const passive=Array.from(selection.children).find(n=>n.id==='passiveSlot');
 const output=Array.from(selection.children).find(n=>n.className==='draft-assignment-preview');
 const index=Number(slot?.value||0),preview=previewDraftAssignment(player,card,index,Number(passive?.value||0));
 if(output){output.textContent=preview?preview.recipient+' · '+preview.changes.slice(0,2).join(' · '):'';output.title=preview?preview.changes.join(' · '):'';output.setAttribute('aria-label',preview?preview.recipient+' · '+preview.changes.join(' · '):'');}
 for(const row of Array.from(document.getElementById('squad').children)){
  if(row.dataset.draftSlot===undefined)continue;
  const active=!!preview&&card.kind!=='unit'&&Number(row.dataset.draftSlot)===index;
  row.setAttribute('data-recipient',String(active));
  if(row.dataset.selectable==='true')row.setAttribute('aria-pressed',String(active));
  const badge=Array.from(row.children).find(n=>n.className==='draft-pending-glyph');
  if(badge){badge.hidden=!active;if(active){applyModuleGlyph(badge,card.key,card.kind);badge.title=card.name;}}
 }
}
// Public, already-drafted loadouts only. No predictions or bot reasoning.
function buildModules(unit){
 const groups=new Map();
 for(const m of unit.modules||[]){
  const key=m.key||(m.passiveSlot?unit.passives[m.passiveSlot-1]:null),name=cleanName(m.name),id=m.kind+':'+(key||name);
  const previous=groups.get(id);
  if(previous)previous.count++;else groups.set(id,{key,kind:m.kind,name,count:1});
 }
 return [...groups.values()].map(m=>({...m,label:m.name+(m.count>1?' ×'+m.count:'')}));
}
function squadBuildText(player){
 return player.squad.map((u,i)=>(i+1)+'. '+CHASSIS[u.type].name+'\n'+(buildModules(u).map(m=>m.label).join(' · ')||'No upgrades yet')).join('\n\n');
}
export function publicOpponentBuilds(match,localSeat){
 return match.players.flatMap((player,seat)=>seat===localSeat||player.hp<=0?[]:[{seat,name:player.name,hp:player.hp,pick:match.draft?.picks.find(p=>p.player===seat),fighters:player.squad.map(u=>({type:u.type,modules:buildModules(u)}))}]);
}
export function renderOpponentBuilds({root,match,localSeat,COLORS,view,showDetails}){
 root.hidden=view!=='draft'||!match;root.replaceChildren();
 if(root.hidden)return;
 const heading=document.createElement('h3');heading.textContent='Opponent builds';heading.className='draft-opponents-title';root.append(heading);
 const grid=document.createElement('div');grid.className='draft-opponent-grid';
 for(const team of publicOpponentBuilds(match,localSeat)){
  const panel=document.createElement('section');panel.className='draft-opponent-team';panel.dataset.owner=String(team.seat);
  const header=document.createElement('button');header.type='button';header.className='secondary draft-opponent-name';header.style.color=COLORS[team.seat];header.textContent=team.name+' · '+team.hp+' HP';header.title='Inspect complete build';header.onclick=()=>showDetails(team.name+' · Build',squadBuildText(match.players[team.seat]));panel.append(header);
  const latest=document.createElement('span');latest.className='draft-opponent-pick';latest.textContent=team.pick?(team.pick.skipped?'This round: skipped':'This round: '+cleanName(team.pick.card)):'Awaiting pick';panel.append(latest);
  for(const [index,fighter] of team.fighters.entries()){
   const row=document.createElement('div');row.className='draft-opponent-fighter';
   const title=document.createElement('strong');title.textContent=(index+1)+'. '+CHASSIS[fighter.type].name;row.append(title);
   const modules=document.createElement('div');modules.className='draft-opponent-modules';
   for(const module of fighter.modules){
    const item=document.createElement('span');item.className='draft-opponent-module';item.textContent=module.label;
    if(module.key&&applyModuleGlyph(item,module.key,module.kind))item.classList.add('has-module-glyph');
    modules.append(item);
   }
   if(!fighter.modules.length){const empty=document.createElement('span');empty.className='muted';empty.textContent='No upgrades';modules.append(empty);}
   row.append(modules);panel.append(row);
  }
  grid.append(panel);
 }
 root.append(grid);
}
export function renderDraftView({view,completedDraft,match,status,phase,info,online,onlineState,localSeat,root,button,choose,chosen,COLORS,advance,skip,selection,pending=false,showDetails}){
 if(view==='draft'||view==='fight'||view==='results'||view==='over'){const draft=view==='results'||view==='over'?completedDraft:match.draft;status.textContent='Shared draft';phase.textContent='Round '+match.round+' draft';info.textContent=view==='draft'?(online?(onlineState?.turn===localSeat?'Your turn · highlighted upgrade locks in at timeout.':'Waiting for '+(match.players[onlineState?.turn]?.name||'other players')+'.'):'Choose an upgrade or skip.'):'Round picks';for(const card of draft.originalPool){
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
 // One compact order strip; the existing server clock remains authoritative.
 const order=document.createElement('span');order.className='draft-turn-order';
 const current=online?onlineState?.turn:draft.order[draft.turn];
 for(const [position,seat] of draft.order.entries()){
  const label=document.createElement('span');label.className='draft-turn-seat';
  const done=position<draft.turn;label.setAttribute('data-turn-state',done?'done':seat===current?'current':'waiting');
  label.style.color=COLORS[seat];label.textContent=(done?'✓ ':'')+(seat===localSeat?'You':match.players[seat].name);
  label.title=done?'Picked':seat===current?'Picking':'Waiting';order.append(label);
 }
 if(online){const timer=document.createElement('span');timer.id='draftTurnClock';timer.className='draft-turn-clock';order.append(timer);}
 info.append(order);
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
if(view==='draft'&&card){const preview=document.createElement('output');preview.className='draft-assignment-preview';preview.setAttribute('aria-live','polite');selection.append(preview);const slot=Array.from(selection.children).find(n=>n.id==='slot'),passive=Array.from(selection.children).find(n=>n.id==='passiveSlot');const update=()=>updateAssignment(selection,match.players[localSeat],card);if(slot){const prior=slot.onchange;slot.onchange=()=>{prior?.();update();};}if(passive)passive.onchange=update;update();}
if(view==='draft'){const yourTurn=online?onlineState?.turn===localSeat:match.draft.order[match.draft.turn]===localSeat;advance.style.display='';advance.disabled=pending||!chosen||!yourTurn;advance.textContent=pending?'Submitting…':chosen==='skip'?'Confirm skip':'Confirm pick';skip.style.display='';skip.disabled=pending||!yourTurn;skip.textContent=chosen==='skip'?'Cancel skip':'Skip';skip.setAttribute('aria-pressed',String(chosen==='skip'));}}
}
export function draftScoutOrder(match,localSeat){return [localSeat,...(match?.players||[]).map((p,i)=>i===localSeat||p.hp<=0||!p.squad?.length?null:i).filter(i=>i!==null)];}
export function nextDraftScoutSeat(match,localSeat,current){const order=draftScoutOrder(match,localSeat);return order[(order.indexOf(current)+1)%order.length];}
export function renderSquadView({$,match,localSeat,COLORS,view,showDetails,selectFighter,inspected,chosen,pending=false,scoutSeat=localSeat,onScout=null}){
 const squad=$('squad');squad.replaceChildren();const scouting=view==='draft'&&scoutSeat!==localSeat&&!!match?.players[scoutSeat];const heading=document.createElement('strong');heading.textContent='Your squad · '+(match?.players[localSeat].squad.length||0)+'/3';heading.style.color=COLORS[localSeat];if(view==='draft'&&onScout&&draftScoutOrder(match,localSeat).length>1){const cycle=document.createElement('button');cycle.type='button';cycle.className='secondary draft-scout';cycle.dataset.scoutSeat=String(scoutSeat);cycle.textContent='Scout ↻ · '+(scouting?match.players[scoutSeat].name:'Your squad');cycle.style.color=COLORS[scoutSeat];cycle.title='Scout next team';cycle.setAttribute('aria-label','Scout next team; viewing '+(scouting?match.players[scoutSeat].name:'your squad'));cycle.onclick=onScout;heading.replaceChildren(cycle);}squad.append(heading);if(view==='draft'&&match){const more=document.createElement('button');more.type='button';more.className='secondary draft-squad-more';more.textContent='All builds';more.onclick=()=>showDetails('Current team builds',match.players.filter((p,i)=>i===localSeat||p.hp>0).map(p=>p.name+' · '+p.hp+' HP\n'+squadBuildText(p)).join('\n\n────────\n\n'));squad.append(more);}if(scouting){for(const [i,u] of match.players[scoutSeat].squad.entries()){const row=document.createElement('button');row.type='button';row.className='fighter secondary draft-scout-fighter';row.setAttribute('data-art',u.type);row.dataset.scoutSlot=String(i);const name=document.createElement('strong');name.className='fighter-name';name.textContent=(i+1)+'. '+CHASSIS[u.type].name;row.append(name);const mods=document.createElement('span');mods.className='draft-scout-modules';const modules=buildModules(u);mods.textContent=modules.map(m=>m.label).join(' · ')||'No upgrades';row.append(mods);row.setAttribute('aria-label','Inspect '+match.players[scoutSeat].name+' '+name.textContent);row.onclick=()=>showDetails(match.players[scoutSeat].name+' · '+name.textContent,modules.map(m=>m.label).join('\n')||'No upgrades yet');squad.append(row);}return;}for(const [i,u] of (match?.players[localSeat].squad||[]).entries()){const card=view==='draft'?match.draft.pool.find(c=>c.uid===chosen):null,selectable=!!card&&card.kind!=='unit'&&!pending&&canEquip(u,card);const row=document.createElement(view==='fight'||selectable?'button':'div');row.className=view==='fight'?'fighter secondary':'fighter';if(view==='draft'){row.dataset.draftSlot=String(i);row.dataset.selectable=String(selectable);if(selectable){row.type='button';row.setAttribute('aria-label','Assign to '+CHASSIS[u.type].name+' '+(i+1));row.onclick=()=>{const slot=$('slot');slot.value=String(i);slot.onchange?.();};}}row.setAttribute('data-art',u.type);if(view==='fight'){row.type='button';row.dataset.squadSlot=String(i);row.setAttribute('aria-label','Inspect your '+CHASSIS[u.type].name+' '+(i+1));row.setAttribute('aria-pressed',String(inspected?.owner===localSeat&&inspected.slot===i));row.onclick=()=>selectFighter(localSeat,i);}const name=document.createElement('strong');name.className='fighter-name';name.textContent=(i+1)+'. '+CHASSIS[u.type].name;row.append(name);const upgrades=u.modules.filter(m=>!m.passiveSlot&&m.kind!=='utility'&&m.kind!=='passive').map(m=>m.name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,''));if(upgrades.length){const list=document.createElement('span');list.className='fighter-upgrades';list.textContent=' · '+upgrades.join(', ');row.append(list)}const slots=document.createElement('div');slots.className='fighter-slots';const label=document.createElement('span');label.className='slot-label';label.textContent='Utility';slots.append(label);for(let j=0;j<2;j++){const chip=document.createElement('span');const key=u.passives[j];chip.className='utility-slot'+(key?'':' empty');const module=u.modules.find(m=>m.passiveSlot===j+1);chip.textContent=key?(module?.name.replace(/^Utility: /,'')||key):'Empty';if(key&&applyModuleGlyph(chip,key,module?.kind))chip.classList.add('has-module-glyph');chip.setAttribute('aria-label','Utility slot '+(j+1)+': '+chip.textContent);slots.append(chip)}row.append(slots);if(view==='draft'){const icons=document.createElement('span');icons.className='draft-fighter-modules';const keys=[...new Set(u.modules.map(m=>m.key||u.passives[(m.passiveSlot||0)-1]).filter(Boolean))];for(const key of keys.slice(0,4)){const glyph=document.createElement('span');glyph.className='draft-module-glyph';const m=u.modules.find(m=>m.key===key||m.passiveSlot&&u.passives[m.passiveSlot-1]===key);applyModuleGlyph(glyph,key,m?.kind);glyph.title=m?.name||key;glyph.setAttribute('aria-label',glyph.title);icons.append(glyph);}if(keys.length>4){const more=document.createElement('span');more.textContent='+'+(keys.length-4);icons.append(more);}row.append(icons);const badge=document.createElement('span');badge.className='draft-pending-glyph';badge.hidden=true;badge.setAttribute('aria-hidden','true');row.append(badge);}squad.append(row)}
 if(view==='draft'&&match){const card=match.draft.pool.find(c=>c.uid===chosen);if(card)updateAssignment($('draftSelection'),match.players[localSeat],card);}
}
