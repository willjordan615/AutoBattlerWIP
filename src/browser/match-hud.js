// Match HUD owns local tray preferences, connection presentation and profile menu.
// The game controller supplies live state; this module does not mutate matches.
export function createCombatTrays({$,getView,getReducedMotion,refreshEvents,refreshInspector,onLayoutChange}){
 let combatTrayOpen=true,eventTrayOpen=false;
 const wideEventMedia=globalThis.matchMedia?.('(min-width:1101px), (orientation:landscape) and (min-width:500px)');
 const eventTrayPreferences={wide:true,compact:false};
 function eventLayoutKey(){return wideEventMedia?.matches?'wide':'compact';}
 function syncEventTray(){
  const active=getView()==='fight',wide=active&&eventLayoutKey()==='wide';
  const control=$('eventTrayToggle'),tray=$('combatEventTray');
  eventTrayOpen=eventTrayPreferences[eventLayoutKey()];
  const controlParent=wide?$('combatTrayToggle').parentElement:$('arenaSurface');
  const trayParent=wide?$('layout'):$('arenaSurface');
  if(controlParent&&control.parentElement!==controlParent)controlParent.append(control);
  if(tray.parentElement!==trayParent)trayParent.append(tray);
  control.hidden=!active;tray.hidden=!active||!eventTrayOpen;
  tray.dataset.static=String(getReducedMotion());
  control.setAttribute('aria-expanded',String(active&&eventTrayOpen));
  $('layout').dataset.eventTray=active&&eventTrayOpen?'open':'closed';
  if(active&&eventTrayOpen)refreshEvents();
 }
 $('combatLogLevel').addEventListener('change',()=>{if(getView()==='fight'&&eventTrayOpen)refreshEvents();});
 $('eventTrayToggle').onclick=()=>{if(getView()!=='fight')return;eventTrayPreferences[eventLayoutKey()]=!eventTrayOpen;syncEventTray();};
 wideEventMedia?.addEventListener?.('change',()=>{if(getView()==='fight')syncEventTray();});
 function syncCombatTray(){
  const button=$('combatTrayToggle');
  button.hidden=getView()!=='fight';
  button.textContent=combatTrayOpen?'Hide info':'Show info';
  button.setAttribute('aria-expanded',String(combatTrayOpen));
  $('layout').dataset.combatTray=combatTrayOpen?'open':'closed';
 }
 $('combatTrayToggle').onclick=()=>{
  if(getView()!=='fight')return;
  combatTrayOpen=!combatTrayOpen;syncCombatTray();
  if(combatTrayOpen)refreshInspector();
  onLayoutChange();
 };
 return {syncEventTray,syncCombatTray,get combatOpen(){return combatTrayOpen;},get eventsOpen(){return eventTrayOpen;}};
}

export function createConnectionHud({$,getOnline,isHidden=()=>document.hidden,now=()=>performance.now(),request=(...args)=>fetch(...args)}){
 let healthPending=false,healthGeneration=0,hudLatency=null,lastHudPaint=0;
 function setHudConnection(state,latency=null,force=false){
  const server=$('hudServer'),display=$('hudLatency');if(!server||!display)return;
  const changed=server.dataset.state!==state;
  if(changed){server.dataset.state=state;server.textContent=({online:'Online',checking:'Checking',reconnecting:'Reconnecting',unavailable:'Unavailable'})[state];}
  if(state!=='online')hudLatency=null;
  else if(Number.isFinite(latency))hudLatency=hudLatency===null?latency:hudLatency*.75+latency*.25;
  const time=now();
  if(changed||force||time-lastHudPaint>=2000){
   const value=hudLatency===null?'— ms':Math.round(hudLatency)+' ms';
   if(display.textContent!==value)display.textContent=value;lastHudPaint=time;
  }
 }
 async function checkServerHealth(){
  if(getOnline()||isHidden()||healthPending)return;
  healthPending=true;const token=healthGeneration,started=now();
  try{
   const res=await request('./health',{cache:'no-store',signal:AbortSignal.timeout(5000)});
   if(!res.ok||!(await res.json()).ok)throw Error('Server unavailable');
   if(!getOnline()&&token===healthGeneration)setHudConnection('online',now()-started,true);
  }catch{if(!getOnline()&&token===healthGeneration)setHudConnection('unavailable',null,true);}
  finally{healthPending=false;}
 }
 function setConnectionNotice(message){const notice=$('connectionNotice');if(notice){notice.textContent=message;notice.hidden=!message;}}
 return {setHudConnection,checkServerHealth,setConnectionNotice,invalidate:()=>{healthGeneration++;}};
}

export function createMatchMenu({$,activeMatchView,getOnline,getMode,openProfile,doc=document}){
 let matchMenuRequest=0;
 async function openMatchMenu(){
  if(!activeMatchView())return;
  const dialog=$('matchMenuDialog'),roster=$('matchMenuRoster'),client=getOnline();
  if(dialog.open)return;
  const token=++matchMenuRequest;
  $('matchMenuExit').textContent=getMode()==='tutorial'?'Leave tutorial':client?'Leave match':'Restart match';
  $('matchMenuPlayers').hidden=!client;
  $('matchMenuNote').hidden=!client;
  roster.replaceChildren();
  if(client)roster.textContent='Loading opponents…';
  dialog.showModal();$('matchMenuClose').focus();
  if(!client)return;
  try{
   const result=await client.request('profiles');
   if(token!==matchMenuRequest||!dialog.open||getOnline()!==client||!activeMatchView())return;
   roster.replaceChildren();
   if(!result.players?.length){roster.textContent='No opponent profiles available.';return;}
   for(const player of result.players){
    const row=doc.createElement('div');row.className='match-profile-row';
    const name=doc.createElement(player.profile?'button':'span');
    name.textContent=player.name;
    if(player.profile){
     name.type='button';name.className='secondary';
     name.onclick=()=>{dialog.close();openProfile(player.profile);};
    }else{
     const label=doc.createElement('small');label.textContent='Private or unavailable';row.append(name,label);roster.append(row);continue;
    }
    row.append(name);roster.append(row);
   }
  }catch{if(token===matchMenuRequest&&dialog.open&&getOnline()===client)roster.textContent='Opponent profiles unavailable.';}
 }
 return {open:openMatchMenu,invalidate:()=>{matchMenuRequest++;}};
}

// Use the same server clock as entrance and replay. No independent timer or animation.
export function roundCountdownText(state,view,serverTime,combatTick=0){
 if(!state||!Number.isFinite(serverTime))return '';
 const preparing=state.phase==='preparing'&&view==='draft';
 const entering=state.phase==='combat'&&view==='fight'&&combatTick===0;
 const at=preparing?state.deadline:entering?state.startedAt:null;
 if(!Number.isFinite(at))return '';
 const seconds=Math.ceil((at-serverTime)/1000);
 return seconds>0?String(seconds):preparing?'Preparing combat…':'';
}
export function paintRoundCountdown(element,state,view,serverTime,combatTick=0){
 if(!element)return;
 const label=roundCountdownText(state,view,serverTime,combatTick);
 if(element.textContent!==label)element.textContent=label;
 if(element.hidden!==!label)element.hidden=!label;
 const waiting=String(label==='Preparing combat…');if(element.dataset.waiting!==waiting)element.dataset.waiting=waiting;
}
export function paintOnlineClock({$,online,onlineState,view,onlineObserved,queueChassis,connectionMessage,estimatedServerTime,queueStats,combatTick=0,now=()=>performance.now()}){
 paintRoundCountdown($('roundCountdown'),online?onlineState:null,view,online&&onlineState?estimatedServerTime():0,combatTick);
 if(!online||!onlineState)return;
 if(view==='queue'&&onlineState.status==='queued'){
  const seconds=Math.max(0,Math.ceil((onlineState.queueDeadline-estimatedServerTime())/1000));
  const count=onlineState.readyCount??0,ready=!!onlineState.ready;
  $('phaseInfo').textContent=connectionMessage||onlineState.queueCount+'/4 players · '+seconds+'s maximum remaining · '+count+'/'+onlineState.queueCount+' ready · AI opponents may join';
  const vote=$('queueReady');if(vote){vote.disabled=!!online.pendingPick||!!online.failure;vote.setAttribute('aria-pressed',String(ready));vote.children[0].textContent=ready?'Unready':'Ready';vote.children[1].textContent=ready?'Waiting for other players.':'Start early when all are ready.';}
  const choices=$('queueChassis');if(choices)for(const item of choices.children){const pressed=queueChassis===item.dataset.chassis;item.disabled=!!online.pendingPick||!!online.failure;item.setAttribute('aria-pressed',String(pressed));}
  const stats=$('queueChassisStats'),description=queueStats(queueChassis);if(stats&&stats.textContent!==description)stats.textContent=description;
  return;
 }
 if(connectionMessage&&view==='draft')$('phaseInfo').textContent=connectionMessage;
 if(view==='draft'){const clock=$('draftTurnClock'),ms=onlineState.clocks?.[onlineState.turn];if(clock)clock.textContent=ms==null?'Bot':(Math.max(0,ms-Math.max(0,now()-onlineObserved))/1000).toFixed(1)+'s';}
 for(let i=0;i<4;i++){
  const el=$('clock-'+i);if(!el)continue;
  let ms=onlineState.clocks?.[i];
  if(ms===null||ms===undefined){el.textContent='Bot';continue;}
  if(onlineState.phase==='draft'&&onlineState.turn===i)ms=Math.max(0,ms-Math.max(0,now()-onlineObserved));
  el.textContent=(ms/1000).toFixed(1)+'s';const missed=onlineState.missed?.[i]||0;el.title=missed?missed+' consecutive missed picks · next manual pick restores 20s':'20 seconds per turn';el.style.color=onlineState.turn===i?'#f4d16f':'#a4b5ce';
 }
}
