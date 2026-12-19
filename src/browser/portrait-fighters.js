import {moduleChip} from './module-glyphs.js?v=2026-12-18-movement-efficiency-6114';
import {CHASSIS,stats} from '../simulation.js?v=engine-360-r16';
import {fighterInspectionStats,refreshInspectorLive,refreshCombatEvents,draftedModuleEntries} from './fighter-inspection-stats.js?v=2026-12-18-movement-efficiency-6114';

export function refreshPortraitDashboard({root,match,inspected,battle,events=[]}){
 if(root.hidden||!battle)return;
 for(const card of root.querySelectorAll?.('.portrait-fighter-card')||[]){
  const unit=battle.units.find(u=>u.summonedBy==null&&u.owner===Number(card.dataset.owner)&&u.id%100===Number(card.dataset.slot));
  if(!unit)continue;
  const hp=Math.max(0,unit.hp),percent=Math.max(0,Math.min(100,100*hp/Math.max(1,unit.maxHp)));
  const text=card.querySelector('.portrait-card-hp'),fill=card.querySelector('.portrait-hp-fill');
  const value=Math.ceil(hp)+'/'+Math.ceil(unit.maxHp);
  if(text.textContent!==value)text.textContent=value;
  const width=percent.toFixed(1)+'%',defeated=String(hp<=0);
  if(fill.style.width!==width)fill.style.width=width;
  if(card.dataset.defeated!==defeated)card.dataset.defeated=defeated;
 }
 if(inspected)refreshInspectorLive({root,match,inspected,battle});
 refreshCombatEvents(root.querySelector?.('.portrait-event-list'),events.slice(0,8));
}
export function renderPortraitFighters({root,match,view,inspected,battle,localSeat,COLORS,selectFighter,clearFighter,events=[]}){
 const previousRoster=root.querySelector?.('.portrait-team-roster'),rosterScroll=previousRoster?.scrollTop||0;
 const focused=document.activeElement,focusedCard=focused?.className?.includes?.('portrait-fighter-card')?focused.dataset:null;
 root.hidden=view!=='fight'||!match;root.replaceChildren();
 if(root.hidden)return;
 const roster=document.createElement('div');roster.className='portrait-team-roster';roster.setAttribute('role','group');roster.setAttribute('aria-label','All deployed fighter builds');
 const deployedCount=match.players.filter(p=>p.hp>0).reduce((total,p)=>total+p.squad.length,0);
 roster.dataset.dense=String(deployedCount>8);roster.dataset.compact=String(deployedCount<=4);
 for(const [owner,player] of match.players.entries()){
  if(player.hp<=0)continue;
  const team=document.createElement('section');team.className='portrait-team-row';team.dataset.local=String(owner===localSeat);
  const teamName=document.createElement('strong');teamName.className='portrait-team-name';teamName.textContent=owner===localSeat?'You':player.name;teamName.style.color=COLORS[owner];teamName.title=player.name;team.append(teamName);
  const fighters=document.createElement('div');fighters.className='portrait-team-fighters';fighters.style.setProperty?.('--fighter-count',String(player.squad.length));
  for(const [slot,ch] of player.squad.entries()){
   const button=document.createElement('button');button.type='button';button.className='secondary portrait-fighter-card';button.dataset.owner=String(owner);button.dataset.slot=String(slot);
   const selected=inspected?.owner===owner&&inspected?.slot===slot,entries=draftedModuleEntries(ch);
   const name=CHASSIS[ch.type].name+' '+(slot+1);
   button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',player.name+' · '+name+' · '+(entries.map(m=>m.name+(m.count>1?' ×'+m.count:'')).join(', ')||'No upgrades'));
   button.style.color=COLORS[owner];
   const header=document.createElement('span');header.className='portrait-card-header';
   const label=document.createElement('strong');label.textContent=name;
   const hp=document.createElement('span');hp.className='portrait-card-hp';header.append(label,hp);button.append(header);
   const bar=document.createElement('span');bar.className='portrait-hp-track';const fill=document.createElement('span');fill.className='portrait-hp-fill';fill.style.background=COLORS[owner];bar.append(fill);button.append(bar);
   const modules=document.createElement('span');modules.className='portrait-card-modules';
   for(const m of entries.slice(0,4))modules.append(moduleChip(m.key,(m.count>1?'×'+m.count:''),m.kind));
   if(entries.length>4){const more=document.createElement('span');more.className='portrait-more-modules';more.textContent='+'+(entries.length-4);modules.append(more);}
   if(!entries.length){const empty=document.createElement('span');empty.className='portrait-more-modules';empty.textContent='—';modules.append(empty);}
   button.append(modules);button.onclick=()=>selected?clearFighter():selectFighter(owner,slot);fighters.append(button);
  }
  team.append(fighters);roster.append(team);
 }
 root.append(roster);roster.scrollTop=rosterScroll;
 if(focusedCard)roster.querySelector?.(`[data-owner="${focusedCard.owner}"][data-slot="${focusedCard.slot}"]`)?.focus?.({preventScroll:true});
 const detail=document.createElement('section');detail.className='portrait-fighter-build';root.append(detail);
 if(!inspected){
  const heading=document.createElement('strong');heading.className='portrait-build-label';heading.textContent='Recent combat events';detail.append(heading);
  const log=document.createElement('div');log.className='portrait-event-list';detail.append(log);
 }else{
  const {owner,slot}=inspected,player=match.players[owner],ch=player?.squad[slot];if(!ch)return;
  const title=document.createElement('div');title.className='portrait-build-heading';
  const name=document.createElement('strong');name.textContent=(owner===localSeat?'You':player.name)+' · '+CHASSIS[ch.type].name+' '+(slot+1);
  const close=document.createElement('button');close.type='button';close.className='secondary portrait-clear-fighter';close.textContent='Close';close.onclick=clearFighter;title.append(name,close);detail.append(title);
  const statsRow=document.createElement('div');statsRow.className='portrait-selected-stats';
  const stats=fighterInspectionStats(match,inspected,battle);
  for(const [key,label] of [['hp','HP'],['damage','DMG / DEF'],['range','Range / interval'],['speed','Speed']]){
   const row=document.createElement('span');row.append(document.createElement('span'));row.children[0].textContent=label+' ';
   const value=document.createElement('strong');value.dataset.liveStat=key;value.textContent=stats[key];row.append(value);statsRow.append(row);
  }
  detail.append(statsRow);
  const label=document.createElement('span');label.className='portrait-build-label';label.textContent='Draft upgrades';detail.append(label);
  const modules=document.createElement('div');modules.className='portrait-build-modules';
  for(const m of draftedModuleEntries(ch))modules.append(moduleChip(m.key,m.name+(m.count>1?' ×'+m.count:''),m.kind));
  if(!modules.children.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='No upgrades drafted yet.';modules.append(empty);}
  detail.append(modules);
 }
 refreshPortraitDashboard({root,match,inspected,battle,events});
}
