// Scheduled Champions Day spectator: uses the same simulation and arena renderer as normal combat.
import {championBattle,ROUND_SLOT_MS,SERIES_SLOT_MS} from '../champions-match.js?v=2026-12-12-champions-rewards-611';
import {STEP,tick} from '../simulation.js?v=engine-360-r16';
import {resolveArmoryOutfit} from '../armory-outfit.js?v=2026-12-12-champions-rewards-611';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-12-champions-rewards-611';
import {fullFieldBacking} from './render-surface.js?v=2026-12-12-champions-rewards-611';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-12-champions-rewards-611';
import {drawArena} from './arena-renderer.js?v=2026-12-12-champions-rewards-611';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-12-champions-rewards-611';
import {visualCue} from './visual-cues.js?v=2026-12-12-champions-rewards-611';
export function createChampionsReplay({canvas,standees,settingsFor,profileFor,illustratedFor,colors,onChange=()=>{}}){
 const ctx=canvas.getContext('2d'),motion=createAnimationMotion({chooseEmote:(u,g,n)=>standees.emoteFor(u,g,1,n)});
 let enabled=false,data=null,battle=null,visual=null,key='',done=false,effects=[],observedAt=0,timer=null,controller=null,generation=0,lane=null,watch=null,panel=null,heading=null,cycle=null,follow=null,selector=null,table=null,leaders=null,standingSummary=null,choicesKey='',standingsDialog=null,fullTable=null,fullStatus=null;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 function clock(){return (data?.serverNow||0)+Math.max(0,performance.now()-observedAt);}
 function ensurePanel(){
  if(panel||!canvas.ownerDocument)return;
  panel=el('div','','champions-menu-strip');heading=el('strong','Champions Day');cycle=el('button','Next arena','secondary');follow=el('button','Follow my team','secondary');selector=document.createElement('select');selector.setAttribute('aria-label','Watch champion or arena');selector.className='champions-watch-select';table=el('div','','champions-live-standings champions-translucent-column');table.setAttribute('aria-label','Live standings');const controls=el('div','','champions-menu-controls');controls.append(selector,cycle,follow);panel.append(heading,controls,table);
  cycle.type=follow.type='button';cycle.onclick=()=>{if(!data?.lanes?.length)return;const at=data.lanes.indexOf(data.playback?.lane);lane=data.lanes[(at+1)%data.lanes.length];watch=null;poll();};follow.onclick=()=>{lane=null;watch=null;poll();};
  selector.onchange=()=>{const value=selector.value;lane=value.startsWith('lane:')?Number(value.slice(5)):null;watch=value.startsWith('team:')?Number(value.slice(5)):null;poll();};
  panel.hidden=true;canvas.parentElement?.append(panel);
  standingsDialog=document.getElementById('championsStandingsDialog');fullTable=document.getElementById('championsFullStandings');fullStatus=document.getElementById('championsLiveStatus');
 }
 function updatePanel(){
  ensurePanel();if(!panel)return;panel.hidden=!data?.active;
  if(!data?.active){if(standingsDialog?.open)standingsDialog.close();return;}
  const p=data.playback;
  heading.textContent=p?'Champions Day · '+p.teams[0].name+' '+p.score.join('–')+' '+p.teams[1].name+(p.teams.some(t=>t.seat===data.own)?' · Your squad':''):'Champions Day · Intermission';
  const followed=watch??(lane===null?data.own:null);
  if(followed!==null&&!p?.teams.some(t=>t.seat===followed)){
   const name=data.standings.find(r=>r.seat===followed)?.name||'Champion';
   heading.textContent+=' · '+(followed===data.own?'Your team':name)+' waiting'+(data.nextFollowAt?' · Next '+new Date(data.nextFollowAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'');
  }
  cycle.disabled=data.lanes.length<2;follow.disabled=data.own===null||(lane===null&&watch===null);
  const matches=data.liveMatches||[],signature=JSON.stringify([matches,data.standings.map(r=>[r.seat,r.name]),data.own]);
  if(signature!==choicesKey){
   choicesKey=signature;selector.replaceChildren();
   const opt=(parent,value,label)=>{const option=el('option',label);option.value=value;parent.append(option);};
   opt(selector,'auto',data.own===null?'Featured champions':'Follow my team');
   const liveGroup=el('optgroup','');liveGroup.label='Current arenas';
   for(const m of matches)opt(liveGroup,'lane:'+m.lane,'Arena '+(m.lane+1)+' · '+m.names.join(' vs ')+(m.finished?' · Finished':''));
   selector.append(liveGroup);
   const teamGroup=el('optgroup','');teamGroup.label='Follow a champion';
   for(const [i,r] of data.standings.entries())opt(teamGroup,'team:'+r.seat,'#'+(i+1)+' '+r.name+(matches.some(m=>!m.finished&&m.seats.includes(r.seat))?' · Live':''));
   selector.append(teamGroup);
  }
  selector.value=watch!==null?'team:'+watch:lane!==null?'lane:'+lane:'auto';
  if(!selector.value)selector.value='auto';
  const standings=data.standings,ownIndex=standings.findIndex(r=>r.seat===data.own);
  const rowFor=(r,i,full=false)=>{
   const row=el('button','','secondary champion-watch-row');row.type='button';
   row.dataset.own=String(r.seat===data.own);row.setAttribute('aria-pressed',String(watch===r.seat));row.setAttribute('aria-label','Follow '+r.name+', rank '+(i+1)+', '+r.wins+' wins, '+(r.played-r.wins)+' losses');
   row.append(el('span',String(i+1),'champion-leader-rank'),el('span',r.name+(r.seat===data.own?' · You':''),'champion-leader-name'),el('span',r.wins+'–'+(r.played-r.wins),'champion-leader-record'));
   row.onclick=()=>{watch=r.seat;lane=null;if(full)standingsDialog?.close();poll();};return row;
  };
  const tableKey=JSON.stringify([standings.map(r=>[r.seat,r.name,r.played,r.wins]),data.own,watch]);
  if(table.dataset.key!==tableKey){
   table.dataset.key=tableKey;
   const top=standings.slice(0,5).map((r,i)=>({r,i}));
   if(ownIndex>=5)top.push({r:standings[ownIndex],i:ownIndex});
   table.replaceChildren(el('div','#   Team   W–L','champions-column-label'),...top.map(({r,i})=>rowFor(r,i)));
  }
  if(fullTable&&standingsDialog?.open&&fullTable.dataset.key!==tableKey){
   fullTable.dataset.key=tableKey;fullTable.replaceChildren(...standings.map((r,i)=>rowFor(r,i,true)));
  }
  if(fullStatus)fullStatus.textContent=standings.length+' teams · '+(standings[0]?.played||0)+' of '+Math.max(0,standings.length-1)+' series played by the leader'+(ownIndex>=0?' · Your rank #'+(ownIndex+1):'');

 }
 function adopt(value){
  const was=!!data?.active;data=value;observedAt=performance.now();
  if(!value.active){key='';battle=visual=null;effects=[];motion.reset();}
  else{
   const p=value.playback,next=p?.round?value.eventId+':'+p.index+':'+p.round.number:'';
   if(next!==key){
    key=next;effects=[];motion.reset();done=false;
    battle=p?.round?championBattle(p.teams,p.round):null;
    visual=battle?motion.decorate(battle):null;
   }
  }
  updatePanel();if(was!==!!value.active)onChange();else if(value.active)onChange();
 }
 function schedule(ms){clearTimeout(timer);if(enabled&&!document.hidden)timer=setTimeout(poll,ms);}
 async function poll(){
  if(!enabled||document.hidden||!canvas.ownerDocument)return;
  clearTimeout(timer);controller?.abort();const seq=++generation;controller=new AbortController();
  try{
   const response=await fetch('./api/champions/day'+(watch!==null?'?watch='+watch:lane===null?'':'?lane='+lane),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
   if(!response.ok)throw Error('Champion replay unavailable');
   const value=await response.json();if(seq!==generation||!enabled)return;
   adopt(value);const p=value.playback;
   const boundary=p?(p.score.some(n=>n===2)?p.starts+SERIES_SLOT_MS:Math.min(p.roundStarts+ROUND_SLOT_MS,p.starts+SERIES_SLOT_MS))-value.serverNow:2000;
   schedule(value.active?Math.max(250,Math.min(5000,boundary+50)):30000);
  }catch{if(seq===generation&&enabled){if(data?.active&&clock()>=data.ends)adopt({active:false});schedule(5000);}}
 }
 function sync(value){
  if(enabled===value)return;enabled=value;
  if(!value){generation++;clearTimeout(timer);controller?.abort();data=null;battle=visual=null;key='';effects=[];motion.reset();if(panel)panel.hidden=true;if(standingsDialog?.open)standingsDialog.close();canvas.dataset.champions='false';return;}
  poll();
 }
 function draw(_alpha=1,summon=null){
  if(!data?.active||!canvas.ownerDocument||document.hidden)return false;
  if(panel&&panel.parentElement!==canvas.parentElement)canvas.parentElement?.append(panel);
  if(clock()>=data.ends){adopt({active:false});return false;}
  const p=data.playback,profile=profileFor(),standeeActive=illustratedFor(),settings=settingsFor(),headroom=standeeActive?ARENA_HEADROOM:0;
  fullFieldBacking(canvas,profile.scale,headroom);
  if(!visual){ctx.clearRect(0,0,canvas.width,canvas.height);canvas.dataset.champions='true';return true;}
  const seed=p.round.seed,profiles=p.teams.map(t=>t.outfit);
  standees.setAppearanceSeed(seed);
  const display={...visual,units:visual.units.map(u=>({...u,menuOutfitOverride:resolveArmoryOutfit(profiles,seed,u.appearanceOwner??Math.floor(u.id/100),u.type)}))};
  const appearance=u=>standeeActive?(standees.projectileAppearance(u)??5):0;
  const args={battle:display,ctx,effects,standeeActive,standees,COLORS:colors,appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20};
  drawArena({telemetryScene:'menu',telemetryActive:settings.livingMenu!==false,ctx,profile,standeeActive,standees,battle:display,COLORS:colors,localSeat:p.teams.findIndex(t=>t.seat===data.own),inspected:null,settings,appearance,sceneSummon:summon,animatePieces:settings.livingMenu!==false,drawMovementEffects:()=>drawMovementEffects(args),drawEffects:()=>{effects=drawCombatEffects(args);}});
  canvas.dataset.champions='true';canvas.dataset.tick=String(battle.tick);return true;
 }
 function frame(){
  if(!data?.active)return false;
  if(battle&&!done&&settingsFor().livingMenu!==false){
   const target=Math.min(900,Math.max(0,Math.floor((clock()-data.playback.roundStarts)/(STEP*1000))));
   const p=profileFor();
   for(let i=0;i<24&&battle.tick<target&&!done;i++){
    done=tick(battle,STEP)!==null;battle.events.length=0;
    for(const e of battle.visualEvents){if(e.kind==='damage'||e.kind==='dotDamage'||e.kind==='heal')continue;const cue=visualCue(e,battle.time,{...p,reducedMotion:settingsFor().reducedMotion});if(cue)effects.push(cue);}
    effects=effects.filter(e=>battle.time-e.born<e.duration).slice(-p.effectLimit);visual=motion.decorate(battle);
   }
  }
  return draw();
 }
 globalThis.addEventListener?.('resize',()=>{if(enabled&&data?.active)draw();});
 return {sync,draw,frame,openStandings(){if(!data?.active||!standingsDialog)return false;standingsDialog.showModal();fullTable.dataset.key='';updatePanel();return true;},refresh(){if(enabled&&!document.hidden)poll();},get active(){return !!data?.active;}};
}
