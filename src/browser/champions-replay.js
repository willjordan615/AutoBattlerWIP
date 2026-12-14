import {presentPublicNames} from './public-player-names.js?v=public-alias-1';
// Scheduled Champions Day spectator: uses the same simulation and arena renderer as normal combat.
import {championBattle,championRoundWinner,ROUND_SLOT_MS,SERIES_SLOT_MS} from '../champions-match.js?v=2026-12-13-recruit-catchup-614';
import {STEP,tick,radiusOf} from '../simulation.js?v=engine-360-r16';
import {resolveArmoryOutfit} from '../armory-outfit.js?v=2026-12-13-recruit-catchup-614';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-13-recruit-catchup-614';
import {fullFieldBacking} from './render-surface.js?v=2026-12-13-recruit-catchup-614';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-13-recruit-catchup-614';
import {drawArena} from './arena-renderer.js?v=2026-12-13-recruit-catchup-614';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-13-recruit-catchup-614';
import {visualCue} from './visual-cues.js?v=2026-12-13-recruit-catchup-614';
import {motionSnapshot,liveRenderBattle} from './render-interpolation.js?v=2026-12-13-recruit-catchup-614';
import {sceneSummonPose,SCENE_SUMMON_MS} from './summoning.js?v=2026-12-13-recruit-catchup-614';
import {CELEBRATION_MS,pairGroupCelebrations} from './victory-replay.js?v=2026-12-13-recruit-catchup-614';
import {highFiveHandPoint} from '../standee-renderer.js?v=2026-12-13-recruit-catchup-614';
import {createHealingReadouts} from './healing-readouts.js?v=2026-12-13-recruit-catchup-614';
import {createHealthTrails} from './health-trail.js?v=2026-12-13-recruit-catchup-614';
import {createDefeatTracker} from './defeat-visual.js?v=2026-12-13-recruit-catchup-614';
import {createParticles,drawParticles2D} from './vfx-particles.js?v=2026-12-13-recruit-catchup-614';
export function createChampionsReplay({canvas,standees,settingsFor,profileFor,illustratedFor,colors,particleGPU,onChange=()=>{}}){
 const ctx=canvas.getContext('2d'),motion=createAnimationMotion({chooseEmote:(u,g,n)=>standees.emoteFor(u,g,1,n)});
 const healingReadouts=createHealingReadouts(),healthTrails=createHealthTrails(),defeatTracker=createDefeatTracker(),particles=createParticles(),liveFeed=new URLSearchParams(globalThis.location?.search||'').get('liveChampions')==='1',storageKey='champions-watch-v1:'+liveFeed;
 let previous=null,alpha=1,clockBase=0,outfitCache=new Map(),waiting=null,waitingKey='',followName='',followAt=null,details=null,prevArena=null,scoreKey='',resultBanner=null,resultKey='',roundResult=null,arrivalAt=null,catching=false,catchTimer=null,catchPainted=false,catchStarted=0,autoLane=null,autoSlot='',autoSeen=new Set(),rotationKey='';
 let enabled=false,data=null,battle=null,visual=null,key='',done=false,effects=[],observedAt=0,timer=null,controller=null,generation=0,lane=null,watch=null,panel=null,heading=null,cycle=null,follow=null,selector=null,table=null,leaders=null,standingSummary=null,choicesKey='',standingsPanel=null,fullTable=null,fullStatus=null;
 const statTotals=[{healing:0,casts:0},{healing:0,casts:0}],observedTeams=new Map();let observedEvent=null,lastStatsAt=-Infinity,statsKey='',buildKey='';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 try{const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(saved&&Number.isInteger(saved.watch)&&saved.watch>=0&&saved.watch<100)watch=saved.watch;else if(saved&&Number.isInteger(saved.lane)&&saved.lane>=0&&saved.lane<10)lane=saved.lane;}catch{}
 const automatic=()=>lane===null&&watch===null;
 function resetAuto(){autoLane=null;autoSlot='';autoSeen.clear();rotationKey='';}
 function autoCandidates(value){const p=value?.playback;if(!p)return [];const slot=value.eventId+':'+(p.starts+Math.floor(Math.max(0,value.serverNow-p.starts)/ROUND_SLOT_MS)*ROUND_SLOT_MS);if(autoSlot!==slot){autoSlot=slot;autoSeen.clear();}return (value.liveMatches||[]).filter(m=>!m.finished&&!autoSeen.has(m.lane)).map(m=>m.lane);}
 const randomLane=choices=>choices[Math.floor(Math.random()*choices.length)];
 function saveWatch(){try{sessionStorage.setItem(storageKey,JSON.stringify({lane,watch}));}catch{}}
 function clock(){return clockBase+Math.max(0,performance.now()-observedAt);}
 function updateWaiting(){const remaining=followAt==null?null:Math.max(0,Math.ceil((followAt-clock())/1000));const label=followName+(remaining===null?'':' · Next '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'));if(waiting&&waitingKey!==label){waitingKey=label;waiting.textContent=label;waiting.hidden=!label;}}
 function ensurePanel(){
  if(panel||!canvas.ownerDocument)return;
  panel=el('div','','champions-menu-strip');heading=el('strong','Champions Day');cycle=el('button','›','secondary champions-nav-button');cycle.setAttribute('aria-label','Next arena');prevArena=el('button','‹','secondary champions-nav-button');prevArena.setAttribute('aria-label','Previous arena');selector=document.createElement('select');selector.setAttribute('aria-label','Watch champion or arena');selector.className='champions-watch-select';table=el('div','','champions-live-standings champions-translucent-column');table.setAttribute('aria-label','Live standings');const controls=el('div','','champions-menu-controls');waiting=el('div','','champions-waiting');waiting.hidden=true;details=el('details','','champions-standings-details');details.append(el('summary','Standings'),table);controls.append(prevArena,selector,cycle,details);resultBanner=el('div','','champions-round-result');resultBanner.setAttribute('role','status');resultBanner.hidden=true;panel.append(heading,controls,waiting,resultBanner);
  cycle.type=prevArena.type='button';const moveArena=delta=>{if(!data?.lanes?.length)return;const at=data.lanes.indexOf(data.playback?.lane),n=data.lanes.length;lane=data.lanes[((at<0?0:at)+delta+n)%n];watch=null;resetAuto();saveWatch();poll();};cycle.onclick=()=>moveArena(1);prevArena.onclick=()=>moveArena(-1);
  selector.onchange=()=>{const value=selector.value;lane=value.startsWith('lane:')?Number(value.slice(5)):null;watch=value.startsWith('team:')?Number(value.slice(5)):null;resetAuto();saveWatch();poll();};
  panel.hidden=true;canvas.parentElement?.append(panel);
  standingsPanel=document.getElementById('championsStandingsPanel');fullTable=document.getElementById('championsFullStandings');fullStatus=document.getElementById('championsLiveStatus');
 }
 function updatePanel(){
  ensurePanel();if(!panel)return;panel.hidden=!data?.active;
  if(!data?.active)return;
  const p=data.playback;
  const nextScoreKey=JSON.stringify([p?.teams.map(t=>[t.name,t.seat]),p?.score,data.own]);
  if(scoreKey!==nextScoreKey){scoreKey=nextScoreKey;heading.replaceChildren();
  if(p){
   const team=(t,i)=>{const n=el('span',t.name,'champions-score-team');n.style.borderColor=colors[i]||'#c4a05c';return n;};
   const score=el('span',p.score.join(' – '),'champions-score-value');
   heading.append(team(p.teams[0],0),score,team(p.teams[1],1));
   if(p.teams.some(t=>t.seat===data.own))heading.append(el('small','Your squad','champions-own-status'));
   score.setAttribute('aria-label','Round score '+p.score.join(' to '));
  }else heading.append(el('span','Champions Day · Intermission','champions-score-intermission'));}
  const followed=watch;
  followName='';followAt=null;
  if(followed!==null&&!p?.teams.some(t=>t.seat===followed)){
   const name=data.standings.find(r=>r.seat===followed)?.name||'Champion';
   followName=(followed===data.own?'Your team':name)+' waiting';followAt=data.nextFollowAt??null;
  }
  updateWaiting();
  cycle.disabled=prevArena.disabled=data.lanes.length<2;
  const matches=data.liveMatches||[],signature=JSON.stringify([matches,data.standings.map(r=>[r.seat,r.name]),data.own]);
  if(signature!==choicesKey){
   choicesKey=signature;selector.replaceChildren();
   const opt=(parent,value,label)=>{const option=el('option',label);option.value=value;parent.append(option);};
   opt(selector,'auto','Auto · Live arenas');
   if(data.own!==null)opt(selector,'team:'+data.own,'Follow my team');
   const liveGroup=el('optgroup','');liveGroup.label='Current arenas';
   for(const m of matches)opt(liveGroup,'lane:'+m.lane,'Arena '+(m.lane+1)+' · '+m.names.join(' vs ')+(m.finished?' · Finished':''));
   selector.append(liveGroup);
   const teamGroup=el('optgroup','');teamGroup.label='Follow a champion';
   for(const [i,r] of data.standings.entries())if(r.seat!==data.own)opt(teamGroup,'team:'+r.seat,'#'+(i+1)+' '+r.name+(matches.some(m=>!m.finished&&m.seats.includes(r.seat))?' · Live':''));
   selector.append(teamGroup);
  }
  selector.value=watch!==null?'team:'+watch:lane!==null?'lane:'+lane:'auto';
  if(!selector.value)selector.value='auto';
  const standings=data.standings,ownIndex=standings.findIndex(r=>r.seat===data.own);
  const rowFor=(r,i,full=false)=>{
   const row=el('button','','secondary champion-watch-row');row.type='button';
   row.dataset.own=String(r.seat===data.own);row.setAttribute('aria-pressed',String(watch===r.seat));row.setAttribute('aria-label','Follow '+r.name+', rank '+(i+1)+', '+r.wins+' wins, '+(r.played-r.wins)+' losses');
   row.append(el('span',String(i+1),'champion-leader-rank'),el('span',r.name+(r.seat===data.own?' · You':''),'champion-leader-name'),el('span',r.wins+'–'+(r.played-r.wins),'champion-leader-record'));
   row.onclick=()=>{watch=r.seat;lane=null;resetAuto();saveWatch();poll();};return row;
  };
  const tableKey=JSON.stringify([standings.map(r=>[r.seat,r.name,r.played,r.wins]),data.own,watch]);
  if(table.dataset.key!==tableKey){
   table.dataset.key=tableKey;
   const scroll=table.scrollTop;
   table.replaceChildren(el('div','#  Team  ·  Series W–L','champions-column-label'),...standings.map((r,i)=>rowFor(r,i)));
   table.scrollTop=scroll;
  }
  if(fullTable&&standingsPanel&&!standingsPanel.hidden&&fullTable.dataset.key!==tableKey){
   const scroll=fullTable.scrollTop;fullTable.dataset.key=tableKey;fullTable.replaceChildren(...standings.map((r,i)=>rowFor(r,i,true)));fullTable.scrollTop=scroll;
  }
  if(fullStatus)fullStatus.textContent=standings.length+' teams · '+(standings[0]?.played||0)+'/'+Math.max(0,standings.length-1)+' series'+(ownIndex>=0?' · You #'+(ownIndex+1):'');

 }
 function resetStats(){for(const t of statTotals){t.healing=0;t.casts=0;}lastStatsAt=-Infinity;statsKey='';buildKey='';}
 function recordStats(){for(const e of battle.visualEvents||[]){const t=statTotals[e.owner];if(!t)continue;if(e.kind==='heal'&&Number.isFinite(e.value)&&e.value>0)t.healing+=e.value;if(e.kind==='moduleCue'&&e.cue==='castUtility'&&e.phase==='release')t.casts++;}}
 function modulesOf(team){return (team.squad||[]).flatMap(c=>(c.modules||[]).map(m=>m.name||m.key).filter(Boolean));}
 function rememberBuilds(value){if(observedEvent!==value.eventId){observedTeams.clear();observedEvent=value.eventId;}for(const t of value.playback?.teams||[])observedTeams.set(t.seat,t);}
 function updateTelemetry(force=false){
  if(!canvas.ownerDocument)return;const dock=document.getElementById('championsTelemetryPanel');if(!dock||dock.hidden)return;
  const now=performance.now();if(!force&&now-lastStatsAt<250)return;lastStatsAt=now;
  const combat=document.getElementById('championsCombatStats'),build=document.getElementById('championsBuildStats'),p=data?.playback;
  if(!p||!battle){combat.textContent='Awaiting next bout';build.textContent='No active squads';return;}
  const row=(label,a,b)=>{const r=el('div','','champions-stat-row');r.append(el('span',String(a),'champions-stat-left'),el('span',label,'champions-stat-label'),el('span',String(b),'champions-stat-right'));return r;};
  const sum=(owner,field)=>battle.units.filter(u=>u.owner===owner).reduce((n,u)=>n+(u.combatStats?.[field]||0),0),num=n=>Math.round(n).toLocaleString();
  const values=[['Damage dealt',...([0,1].map(i=>num(battle.damageDealt[i]||0)))],['Damage taken',...([0,1].map(i=>num(sum(i,'damageTaken'))))],['Healing',...statTotals.map(t=>num(t.healing))],['Attack projectiles',...([0,1].map(i=>num(sum(i,'shots'))))],['Utility releases',...statTotals.map(t=>num(t.casts))]];
  const sig=JSON.stringify([p.round.number,p.teams.map(t=>t.name),Math.floor(battle.time),values,catching]);
  if(sig!==statsKey){statsKey=sig;const names=row('Round '+p.round.number,p.teams[0].name,p.teams[1].name);names.classList.add('champions-stat-names');combat.replaceChildren(names,...values.map(v=>row(...v)),el('div',catching?'Synchronizing round stats…':Math.floor(battle.time)+'s · Current round totals','champions-stat-note'));}
  const records=new Map((data.standings||[]).map(r=>[r.seat,r]));
  const bs=JSON.stringify([p.teams,[...observedTeams.keys()].map(k=>[k,records.get(k)?.played,records.get(k)?.wins])]);
  if(bs!==buildKey){buildKey=bs;const parts=[];for(const [i,t] of p.teams.entries()){const team=el('div','','champions-build-team');const title=el('strong',t.name);title.style.color=colors[i];team.append(title);for(const [slot,c] of (t.squad||[]).entries()){const list=(c.modules||[]).map(m=>m.name||m.key).filter(Boolean);team.append(el('p',(slot+1)+'. '+c.type+' · '+(list.join(', ')||'Starting fighter')));}parts.push(team);}
   const counts=new Map();for(const t of observedTeams.values()){const r=records.get(t.seat);for(const m of new Set(modulesOf(t))){const c=counts.get(m)||{squads:0,wins:0,played:0};c.squads++;c.wins+=Number(r?.wins)||0;c.played+=Number(r?.played)||0;counts.set(m,c);}}
   const meta=el('div','','champions-build-team');meta.append(el('strong','Observed module success · '+observedTeams.size+' squads'));const heading=el('div','','champions-meta-row');heading.append(el('span','Module'),el('span','Squads'),el('span','W–L'),el('span','Win %'));meta.append(heading);
   for(const [name,c] of [...counts].sort((a,b)=>b[1].squads-a[1].squads||b[1].played-a[1].played||a[0].localeCompare(b[0]))){const line=el('div','','champions-meta-row');line.append(el('span',name),el('span',String(c.squads)),el('span',c.wins+'–'+Math.max(0,c.played-c.wins)),el('span',c.played?Math.round(100*c.wins/c.played)+'%':'—'));meta.append(line);}
   meta.append(el('small','Observed squads only. Completed series records for squads carrying each module; association, not isolated module impact.'));build.replaceChildren(...parts,meta);}
 }
 function clearResult(){clearTimeout(catchTimer);catchTimer=null;catching=false;catchPainted=false;catchStarted=0;healingReadouts.clear();roundResult=null;arrivalAt=null;resultKey='';if(resultBanner){resultBanner.hidden=true;resultBanner.textContent='';}}
 function adopt(value,latency=0){
  const was=!!data?.active,oldKey=key,prior=clock(),same=was&&value.active&&value.eventId===data.eventId;data=value;observedAt=performance.now();clockBase=same?Math.max(prior,value.serverNow+latency):(value.serverNow||0)+latency;
  if(!value.active){resetAuto();clearResult();key='';battle=visual=previous=null;effects=[];particles.clear();outfitCache.clear();motion.reset();}
  else{
   const p=value.playback,next=p?.round?value.eventId+':'+p.index+':'+p.round.number:'';
   rememberBuilds(value);if(next!==key){
    resetStats();key=next;clearResult();rotationKey='';arrivalAt=clock();catching=!!p&&clock()-p.roundStarts>STEP*1000*5;catchStarted=catching?performance.now():0;effects=[];previous=null;alpha=1;particles.clear();outfitCache.clear();motion.reset();done=false;
    battle=p?.round?championBattle(p.teams,p.round):null;
    visual=battle?motion.decorate(battle):null;healthTrails.reset(battle);defeatTracker.reset();
   }
  }
  updatePanel();if(was!==!!value.active||oldKey!==key)onChange();
 }
 function schedule(ms){clearTimeout(timer);if(enabled&&!document.hidden)timer=setTimeout(poll,ms);}
 async function poll(){
  if(!enabled||document.hidden||!canvas.ownerDocument)return;
  clearTimeout(timer);controller?.abort();const seq=++generation;controller=new AbortController();
  try{
   const started=performance.now(),params=new URLSearchParams();if(liveFeed)params.set('live','1');if(watch!==null)params.set('watch',String(watch));else if(lane!==null||autoLane!==null)params.set('lane',String(lane??autoLane));
   const response=await fetch('./api/champions/day?'+params,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
   if(!response.ok)throw Error('Champion replay unavailable');
   const value=presentPublicNames(await response.json());if(seq!==generation||!enabled)return;
   if(value.active&&automatic()){
    const choices=autoCandidates(value),actual=value.playback?.lane;
    if(autoLane===null&&choices.length){autoLane=randomLane(choices);if(actual!==autoLane){schedule(0);return;}}
    else if(actual!==autoLane){autoLane=actual??null;}
    if(actual!=null&&autoSeen.has(actual)&&choices.length){autoLane=randomLane(choices);schedule(0);return;}
   }
   adopt(value,Math.min(500,(performance.now()-started)/2));const p=value.playback;
   const boundary=p?(p.score.some(n=>n===2)?p.starts+SERIES_SLOT_MS:Math.min(p.roundStarts+ROUND_SLOT_MS,p.starts+SERIES_SLOT_MS))-value.serverNow:2000;
   schedule(value.active?Math.max(250,Math.min(5000,boundary+50)):30000);
  }catch{if(seq===generation&&enabled){if(data?.active&&clock()>=data.ends)adopt({active:false});schedule(5000);}}
 }
 function sync(value){
  if(enabled===value)return;enabled=value;
  if(!value){resetAuto();clearResult();generation++;clearTimeout(timer);controller?.abort();data=null;battle=visual=previous=null;key='';effects=[];particles.clear();outfitCache.clear();motion.reset();if(panel)panel.hidden=true;canvas.dataset.champions='false';return;}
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
  const sampled=liveRenderBattle(previous,visual,alpha);
  const outfit=u=>{const owner=u.appearanceOwner??Math.floor(u.id/100),k=owner+':'+u.type;if(!outfitCache.has(k))outfitCache.set(k,resolveArmoryOutfit(profiles,seed,owner,u.type));return outfitCache.get(k);};
  const now=clock(),age=roundResult?Math.max(0,now-roundResult.at):0,reduced=settings.reducedMotion,fadeMs=reduced?120:SCENE_SUMMON_MS;
  const hold=reduced?350:CELEBRATION_MS;
  const arriving=!roundResult&&arrivalAt!==null&&now-arrivalAt<fadeMs;
  const phase=catching?'catchup':roundResult?(age<hold?'celebrate':age<hold+fadeMs?'depart':'intermission'):(arriving?'arrive':'fight');
  const phaseSummon=summon||(!reduced&&phase==='arrive'?sceneSummonPose((now-arrivalAt)/fadeMs,'in',{saver:profile.qualityFps<=20}):!reduced&&phase==='depart'?sceneSummonPose((age-hold)/fadeMs,'out',{saver:profile.qualityFps<=20}):null);
  const celebration=roundResult&&phase==='celebrate'&&!reduced?{winner:roundResult.winner,elapsed:age,hold,round:p.round.number,matchFinal:roundResult.series,highFives:roundResult.highFives}:null;
  const empty=phase==='intermission'||phase==='catchup';
  const display={...sampled,units:empty?[]:sampled.units.map(u=>({...u,menuOutfitOverride:outfit(u)})),...(roundResult||catching?{projectiles:[],zones:[]}: {})};
  const label=catching?'Joining live arena…':roundResult&&age<hold+fadeMs?p.teams[roundResult.winner].name+(roundResult.series?' wins the series':' wins round '+p.round.number):'';
  if(resultBanner&&label!==resultKey){resultKey=label;resultBanner.textContent=label;resultBanner.hidden=!label;}
  canvas.dataset.championsTransition=phase;if(catching)catchPainted=true;
  const appearance=u=>standeeActive?(standees.projectileAppearance(u)??5):0;
  const args={battle:display,ctx,effects,standeeActive,standees,COLORS:colors,appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20};
  drawArena({telemetryScene:'combat',telemetryActive:settings.livingMenu!==false,ctx,profile,standeeActive,standees,battle:display,COLORS:colors,localSeat:p.teams.findIndex(t=>t.seat===data.own),inspected:null,settings,appearance,healthTrails:healthTrails.poses,defeats:empty?[]:effects.filter(e=>e.kind==='defeat').map(e=>({...e,menuOutfitOverride:outfit(e)})),defeatTime:display.time+(roundResult?age/1000:0),presentationTime:roundResult?display.time+age/1000:display.time,celebration,sceneSummon:phaseSummon,animatePieces:settings.livingMenu!==false,drawMovementEffects:()=>{if(!roundResult&&!catching)drawMovementEffects(args);},drawEffects:()=>{if(roundResult||catching)return;if(particles.active.length&&!settings.reducedMotion&&!particleGPU?.draw(ctx,particles.active,profile.scale,headroom))drawParticles2D(ctx,particles.active);effects=drawCombatEffects(args);}});
  canvas.dataset.champions='true';canvas.dataset.tick=String(battle.tick);canvas.dataset.championsFps=String(profile.fps);canvas.dataset.championsAlpha=String(alpha);return true;
 }
 function targetTick(){return Math.min(900,Math.max(0,(clock()-data.playback.roundStarts)/(STEP*1000)));}
 function completeRound(){
  if(!done||roundResult)return;
  const winner=championRoundWinner(battle,data.playback.round.tieSeat),round=data.playback.round;
  const at=data.playback.roundStarts+battle.tick*STEP*1000;
  const highFives=profileFor().qualityFps<=20?new Map():pairGroupCelebrations(visual.units,winner,(u,side)=>highFiveHandPoint({...u,r:radiusOf(u)},side),battle.arena?.obstacles||[],u=>standees.groupEmotesFor?.(u)||[],round.number);
  roundResult={winner,at,series:(data.playback.score[winner]||0)+1>=2,highFives};
 }
 function syncParticles(p){
  const standeeActive=illustratedFor(),reducedMotion=settingsFor().reducedMotion;
  standees.setAppearanceSeed(data.playback.round.seed);
  particles.sync(visual,p,{battleIdentity:battle,standeeActive,reducedMotion,appearance:u=>standeeActive?(standees.projectileAppearance(u)??5):0,resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
 }
 // Seek in short independent tasks, not one tiny budget per graphics frame.
 // This still uses the identical deterministic engine and yields to input.
 function scheduleCatch(){
  if(catchTimer!==null||!catching||!enabled||document.hidden||settingsFor().livingMenu===false)return;
  catchTimer=setTimeout(pumpCatch,0);
 }
 function pumpCatch(){
  catchTimer=null;
  if(!catching||!enabled||!data?.active||!battle||document.hidden||settingsFor().livingMenu===false)return;
  const target=Math.floor(targetTick()),started=performance.now();
  for(let i=0;i<180&&battle.tick<target&&!done&&(i===0||performance.now()-started<12);i++){
   done=tick(battle,STEP)!==null;recordStats();battle.events.length=0;
  }
  if(done||Math.floor(targetTick())-battle.tick<=2){
   catching=false;catchPainted=false;motion.reset();visual=motion.decorate(battle);previous=null;alpha=1;
   healthTrails.reset(battle);defeatTracker.reset();defeatTracker.sync(battle);effects=[];arrivalAt=clock();
   canvas.dataset.championsCatchupMs=String(Math.round(performance.now()-catchStarted));
   completeRound();return;
  }
  scheduleCatch();
 }
 function frame(){
  if(!data?.active)return false;
  updateWaiting();updateTelemetry();
  if(catching){scheduleCatch();return catchPainted?true:draw();}
  if(battle&&!done&&settingsFor().livingMenu!==false){
   const exact=targetTick(),target=Math.floor(exact),p=profileFor();
   if(target-battle.tick>5){catching=true;catchPainted=false;catchStarted=performance.now();effects=[];particles.clear();healingReadouts.clear();scheduleCatch();return draw();}
   const workStart=performance.now();let advanced=false;
   for(let i=0;i<24&&battle.tick<target&&!done&&(i===0||performance.now()-workStart<7);i++){
    previous=motionSnapshot(visual);advanced=true;
    done=tick(battle,STEP)!==null;recordStats();battle.events.length=0;
    healthTrails.sync(battle);effects.push(...defeatTracker.sync(battle));
    for(const e of battle.visualEvents){if(e.kind==='dotDamage'||e.kind==='heal')continue;const cue=visualCue(e,battle.time,{...p,reducedMotion:settingsFor().reducedMotion});if(cue)effects.push(cue);}
    effects.push(...healingReadouts.collect(battle,{enabled:p.damageNumbers,flush:done}));
    effects=effects.filter(e=>battle.time-e.born<e.duration).slice(-p.effectLimit);visual=motion.decorate(battle);
   }
   completeRound();
   alpha=done||battle.tick<target?1:exact-target;
   if(advanced)syncParticles(p);
  }
  if(automatic()&&roundResult&&rotationKey!==key&&clock()-roundResult.at>=CELEBRATION_MS+SCENE_SUMMON_MS){
   autoCandidates(data);autoSeen.add(data.playback.lane);rotationKey=key;
   const choices=autoCandidates(data);if(choices.length){autoLane=randomLane(choices);poll();}
  }
  return draw();
 }
 globalThis.addEventListener?.('resize',()=>{if(enabled&&data?.active)draw();});
 return {sync,draw,frame,openStandings(){if(!data?.active||!standingsPanel)return false;fullTable.dataset.key='';updatePanel();updateTelemetry(true);return true;},refresh(){if(enabled&&!document.hidden)poll();},get active(){return !!data?.active;}};
}
