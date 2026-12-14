// Read-only fighter inspection and diagnostics.
import {activityText} from '../round-ledger.js?v=round-ledger-1';
import {moduleChip,moduleKind} from './module-glyphs.js?v=2026-12-13-recruit-catchup-614';
import {CHASSIS,stats,METRICS,positionScore,targetScoreDetails,morphologyTier} from '../simulation.js?v=engine-360-r16';
const LABELS={kill:'Kill Opportunity',damage:'Damage Opportunity',threat:'Threat',distance:'Target Distance',allyProximity:'Ally Proximity',safety:'Safety',protection:'Protection',ability:'Ability Readiness',isolation:'Isolation',preferredRange:'Preferred Range',coordinated:'Coordinated',independent:'Independent',opportunist:'Opportunist',pursuer:'Pursuer',challenger:'Challenger',matchElimination:'Match Elimination',roundElimination:'Round Elimination',underdog:'Underdog'};
const UTILITY_COOLDOWNS={dash:5,dodge:5,backstep:4.5,flank:4,intercept:5};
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
export function renderInspectorView({$,match,inspected,view,battle,advancedOpen,onAdvancedOpen,selectFighter,COLORS,localSeat=0,page='stats',onPageChange=()=>{}}){
 const root=$('inspector');if(!root)return;
 root.replaceChildren();root.refreshDiagnostics=null;
 
 if(!match){const p=document.createElement('p');p.className='muted';p.textContent='Select a character during combat or between rounds.';root.append(p);return}
 const picker=document.createElement('div');picker.className='inspector-picker';
 if(view==='fight'){
  const owner=inspected?.owner??localSeat,teamRow=document.createElement('div');teamRow.className='inspector-teams';
  for(const [i,p] of match.players.entries()){
   if(!p.squad.length)continue;
   const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.textContent=i===localSeat?'You':p.name;btn.style.color=COLORS[i];btn.setAttribute('aria-pressed',String(owner===i));btn.title=p.name;btn.onclick=()=>selectFighter(i,0);teamRow.append(btn);
  }
  picker.append(teamRow);
  const fighters=document.createElement('div');fighters.className='inspector-fighters';
  for(const [slot,ch] of match.players[owner].squad.entries()){
   const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.textContent=(slot+1)+' '+CHASSIS[ch.type].name;if(owner===localSeat)btn.setAttribute('data-art',ch.type);btn.setAttribute('aria-pressed',String(inspected?.owner===owner&&inspected.slot===slot));btn.onclick=()=>selectFighter(owner,slot);fighters.append(btn);
  }
  picker.append(fighters);
 }else match.players.forEach((p,owner)=>p.squad.forEach((ch,slot)=>{const btn=document.createElement('button');btn.className='secondary';btn.textContent=p.name+' · '+(slot+1)+' '+CHASSIS[ch.type].name;btn.style.color=COLORS[owner];btn.style.borderColor=COLORS[owner];btn.setAttribute('aria-pressed',String(inspected?.owner===owner&&inspected?.slot===slot));btn.onclick=()=>selectFighter(owner,slot);picker.append(btn)}));
 root.append(picker);
 if(!inspected)return;
 const player=match.players[inspected.owner],ch=player?.squad[inspected.slot];if(!ch)return;
 const live=(view==='fight'||view==='results'||view==='over')&&battle?.units.find(u=>u.summonedBy==null&&u.owner===inspected.owner&&u.id%100===inspected.slot);
 const st=stats({type:ch.type,chassis:ch,squadSize:player.squad.length});
 let destination=root;
 if(view==='fight'){
  const tabs=document.createElement('div');tabs.className='inspector-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Fighter information pages');
  for(const [id,label] of [['stats','Stats'],['build','Build'],['tactics','Tactics']]){const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.textContent=label;btn.dataset.inspectPage=id;btn.setAttribute('aria-pressed',String(page===id));btn.onclick=()=>onPageChange(id);tabs.append(btn);}root.append(tabs);
 }
 const pages={};
 if(view==='fight')for(const id of ['stats','build','tactics']){const pane=document.createElement('section');pane.className='inspector-page';pane.dataset.inspectPage=id;pane.hidden=page!==id;pages[id]=pane;root.append(pane);}
 destination=pages.stats||root;
 const line=(title,value,liveKey)=>{const row=document.createElement('div');row.className='inspector-line';const k=document.createElement('span');k.textContent=title;const v=document.createElement('strong');v.textContent=String(value);if(liveKey)v.dataset.liveStat=liveKey;row.append(k,v);destination.append(row)};
 const section=title=>{const h=document.createElement('h3');h.textContent=title;destination.append(h)};
 const format=n=>Number(n).toFixed(2).replace(/\\.00$/,'');
 section(player.name+' · '+CHASSIS[ch.type].name+' #'+(inspected.slot+1));
 const current=fighterInspectionStats(match,inspected,battle);
 line('State',current.state,'state');
 line('Squad strength',Math.round((1-.15*(player.squad.length-1))*100)+'% base HP and damage ('+player.squad.length+' chassis)');
 line('Combat HP',current.hp,'hp');
 line('Damage / Defense',current.damage,'damage');
 line('Attack range / interval',current.range,'range');
 line('Movement speed',current.speed,'speed');
 line('Size / radius',(morphologyTier(ch)>0?'+':'')+morphologyTier(ch)+' / '+format(st.radius));
 line('Attack lanes / pierce',st.projectiles+' / '+st.piercing);
 if(view==='draft'||view==='results'){
  const recent=match.history?.at(-1),report=recent?.combatReport?.find(u=>u.owner===inspected.owner&&u.summonedBy==null&&u.id%100===inspected.slot);
  if(report?.ledgerVersion===1){
   section('Last round · '+recent.round);
   line('Outcome',(report.survived?'Survived':'Defeated')+' · '+format(report.survivalSeconds)+'s');
   line('Defeats / restored',(report.defeats||0)+' / '+format(report.healing||0)+' HP');
   line('Damage dealt / taken',format(report.damage||0)+' / '+format(report.damageTaken||0));
   if(report.shieldAbsorbed)line('Shield absorbed',format(report.shieldAbsorbed));
   for(const activity of activityText(report.moduleActivity)){const separator=activity.indexOf(': ');line(activity.slice(0,separator),activity.slice(separator+2));}
  }
 }
 if(pages.build){destination=pages.build;section('Equipped build');}
 line('Attack modules',Object.entries(ch.mods).filter(([key,v])=>v>0&&!UTILITY_COOLDOWNS[key]&&['range','sunder','precision','expose','disruption','momentum','chain','burning','hazardous','restless','area','projectiles','piercing','knockback','taunt','velocity','rally','resonance','fortify','siphon','steadfast','patience','resolve','ricochet'].includes(key)).map(([key,v])=>key+' ×'+v).join(', ')||'None');
 line('Area / knockback / taunt',st.area+' / '+st.knockback+' / '+st.taunt);
 section('Draft upgrades');
 const moduleRows=document.createElement('div');moduleRows.className='inspector-module-list';
 const all=new Map();
 for(const m of ch.modules||[]){const name=m.name?.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,'').replace(/ ×\d+$/,'')||m.key;const key=m.key||name?.toLowerCase();if(!key||!moduleKind(key))continue;const prior=all.get(key),count=ch.mods[key]>0?ch.mods[key]:(prior?.count||0)+1;all.set(key,{key,kind:m.kind,name:name||key,count});}
 for(const [key,count] of Object.entries(ch.mods))if(count>0&&!all.has(key)&&moduleKind(key))all.set(key,{key,kind:moduleKind(key),name:key,count});
 for(const key of ch.passives||[])if(!all.has(key))all.set(key,{key,kind:moduleKind(key),name:key,count:1});
 for(const m of all.values())moduleRows.append(moduleChip(m.key,m.name+(m.count>1?' ×'+m.count:''),m.kind));
 if(!all.size)moduleRows.textContent='None';destination.append(moduleRows);
 if(pages.tactics){destination=pages.tactics;section('Tactical overview');}
 const preferences=METRICS.filter(k=>ch.weights[k]>0).sort((a,b)=>ch.weights[b]-ch.weights[a]);line('Tactical preferences',preferences.slice(0,3).map(k=>LABELS[k]||k).join(' · ')||'Default');
 const advanced=document.createElement('details');advanced.open=advancedOpen;advanced.ontoggle=()=>{onAdvancedOpen(advanced.open);root.refreshDiagnostics?.();};const summary=document.createElement('summary');summary.textContent='Advanced simulation data';advanced.append(summary);destination.append(advanced);destination=advanced;
 section('AI weights · exact values');for(const key of METRICS)line(LABELS[key]||key,format(ch.weights[key]||0));
 const diagnostic=document.createElement('div');advanced.append(diagnostic);
 const updateDiagnostic=()=>{
  if(!advanced.open)return;
  if(view==='fight'&&pages.tactics?.hidden)return;
  diagnostic.replaceChildren();destination=diagnostic;
 if(live&&battle){
  section('Combat decision · '+format(battle.time)+'s');
  const enemies=battle.units.filter(u=>u.hp>0&&u.owner!==live.owner);
  const target=enemies.find(e=>e.id===live.focus);
  line('Current target',target?(match.players[target.owner]?.name||'Neutral Withered')+' · '+CHASSIS[target.type].name+' #'+(target.id%100+1):'None');
  if(target){const details=targetScoreDetails(battle,live,target);
   line('Target score',format(details.total));
   const ranked=Object.entries(details.contributions).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
   for(const [key,value] of ranked)line('↳ '+(LABELS[key]||key),format(value));
  }
  const forced=live.tauntedUntil>battle.time;
  line('Targeting override',forced?'Taunted by unit '+live.tauntedBy:'None');
  line('Movement direction',live.moveDecision?(Math.abs(live.moveDecision.x)+Math.abs(live.moveDecision.y)<.001?'Hold position':format(live.moveDecision.x)+', '+format(live.moveDecision.y)):'Not evaluated');
  if(target){
   const blocked=!lineOfSight(battle,live,target);
   line('Direct route',blocked?'Obstacle blocking · navigating':'Clear');
   line('Position score',format(positionScore(battle,live,target,live,st,enemies)));
  }
  line('Attack cooldown',format(Math.max(0,live.cd))+'s');
  if(live.disengageUntil>battle.time)line('Disengage retreat',format(live.disengageUntil-battle.time)+'s remaining');
  if(live.chassis.mods.followthrough)line('Follow Through impact cooldown',format(Math.max(0,(live.followthroughAt||0)-battle.time))+'s');
  for(const [key,seconds] of Object.entries(UTILITY_COOLDOWNS))if(st[key])line(key+' ×'+st[key],format(Math.max(0,(live.mobilityCd?.[key]||0)-battle.time))+'s remaining / '+seconds+'s base');
  if(live.evadingUntil>battle.time)line('Evading',format(live.evadingUntil-battle.time)+'s');
  if(live.phasingUntil>battle.time)line('Follow Through',format(live.phasingUntil-battle.time)+'s');
 }else if(battle&&view!=='fight'){const note=document.createElement('p');note.className='muted';note.textContent='Round complete. Configuration is current; the last combat state is shown when available.';diagnostic.append(note)}
 };
 root.refreshDiagnostics=updateDiagnostic;updateDiagnostic();
}
function lineOfSight(battle,a,b){const arena=battle?.arena;if(!arena)return true;return !arena.obstacles.some(o=>{const steps=24;for(let i=0;i<=steps;i++){const x=a.x+(b.x-a.x)*i/steps,y=a.y+(b.y-a.y)*i/steps;if(x>=o.x&&x<=o.x+o.w&&y>=o.y&&y<=o.y+o.h)return true}return false})}
