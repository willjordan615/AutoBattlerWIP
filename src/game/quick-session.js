// quick session for the persistent game controller.
import {CHASSIS} from '../simulation.js?v=engine-360-r16';
import {QuickClient} from '../quick-client.js?v=arena-hosting-1';
import {loadGuest} from '../guest-client.js?v=2026-12-19-round-preparation-6118';
import {confirmedResultScene} from '../browser/results-view.js?v=2026-12-19-round-preparation-6118';
import {paintOnlineClock} from '../browser/match-hud.js?v=2026-12-19-round-preparation-6118';
export function createGameQuickSession(game){
async function discoverQuick(){if(globalThis.rabbleBoot?.pending||game.$('betaStatisticsNotice').open||game.sceneHost?.pending||game.armoryBusy()||game.championSceneActive||game.liveStandingsOpen()||game.discovering||game.online||game.view!=='mode')return;game.discovering=true;try{const p=await loadGuest();game.$('guestName').textContent=p.name;if(game.online||game.view!=='mode')return;const token=await new QuickClient().lookup();if(token&&!game.online&&game.view==='mode'&&!game.sceneHost?.pending&&!game.armoryBusy()&&!game.championSceneActive&&!game.liveStandingsOpen())connectQuick(null,token);else game.offerTutorial();}catch{if(!game.online){game.$('guestName').textContent='Local guest';game.offerTutorial();}}finally{game.discovering=false;}}
function installNetworkRecovery(){
if(typeof window!=='undefined'){if(game.resumeToken&&game.view==='mode'){connectQuick(null,game.resumeToken);loadGuest().then(p=>{game.$('guestName').textContent=p.name;}).catch(()=>{});}else discoverQuick();
 setInterval(game.checkServerHealth,30000);game.checkServerHealth();
 const recoverNow=()=>{if(game.online)game.online.wake();else{discoverQuick();game.checkServerHealth();}};globalThis.addEventListener?.('online',recoverNow);globalThis.addEventListener?.('pageshow',recoverNow);document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)recoverNow();});
}else if(game.resumeToken)connectQuick(null,game.resumeToken);
}
function estimatedServerTime(){return (game.onlineState?.serverNow||0)+Math.max(0,performance.now()-game.onlineObserved);}
function queueStats(type){const c=CHASSIS[type]||CHASSIS.bruiser;return c.desc+' · HP '+c.hp+' · Damage '+c.damage;}
function updateOnlineClock(){paintOnlineClock({$:game.$,online:game.online,onlineState:game.onlineState,view:game.view,onlineObserved:game.onlineObserved,queueChassis:game.queueChassis,connectionMessage:game.connectionMessage,estimatedServerTime,queueStats,combatTick:game.battle?.tick??0});}
function leaveQueue(message=''){
 if(game.online)game.online.stop();game.online=null;game.onlineState=null;clearInterval(game.onlineClock);game.onlineClock=null;game.connectionHud.invalidate();game.mode='solo';game.view='mode';game.connectionMessage=message;game.setConnectionNotice(message);game.render();game.syncArmory();game.menuDemo?.refresh();if(typeof window!=='undefined')game.checkServerHealth();
}
function connectQuick(type,resume=null){
 if(Object.hasOwn(CHASSIS,type))game.queueChassis=type;
 if(game.view==='mode')game.finishHandoff();
 game.clearHostBanner();
 game.connectionHud.invalidate();game.setHudConnection('checking',null,true);
 if(game.$('tutorialInvite').open)game.$('tutorialInvite').close();if(game.online)game.online.stop();clearInterval(game.onlineClock);game.onlineState=null;game.mode='quick';game.view='queue';game.syncArmory();game.connectionMessage='';game.setConnectionNotice('');game.render();
 const client=new QuickClient({shareDraftStats:game.draftStatsPreference,prepare:async()=>{const p=await loadGuest();if(game.online===client)game.$('guestName').textContent=p.name;},onState:s=>{
  if(game.online!==client)return;
  game.setHudConnection('online',client.lastLatencyMs);
  const previous=game.onlineState,hadError=!!game.connectionMessage;game.onlineState=s;game.syncArmory();game.onlineObserved=performance.now();game.connectionMessage='';game.setConnectionNotice('');
  if(s.status==='queued'){if(Object.hasOwn(CHASSIS,s.type))game.queueChassis=s.type;if(game.view!=='queue'){game.view='queue';game.render();}updateOnlineClock();return;}
  if(!s.match){if(hadError&&game.view==='draft'&&s.phase==='draft')game.$('phaseInfo').textContent=s.turn===game.localSeat?'Your turn · choose one upgrade.':'Waiting for '+(game.match.players[s.turn]?.name||'other players')+'.';updateOnlineClock();return;}
  game.localSeat=s.seat;game.initialTypes=s.types;const oldView=game.view;game.match=s.match;
  if(s.phase==='intro')game.opening.names=game.match.players.map(p=>p.name);
  game.match.players[game.localSeat].name='You';
  if(s.phase==='intro'){
   if(oldView!=='intro'){game.startIntroViewport();game.cancelFinale();game.stopFrame();game.battle=null;game.chosen=null;game.view='intro';game.render();game.syncPortraitCamera(null,false,true);game.showHostBanner(s.arenaHost);game.drawOpeningArena();game.restartFrame();}
  }else if(s.phase==='draft'){
   game.clearHostBanner(oldView==='intro'||oldView==='draft');game.cancelFinale();game.stopFrame();game.battle=null;game.view='draft';if(previous?.revision!==s.revision){game.draftAssignment=s.turn===game.localSeat?s.draftIntent||null:null;game.chosen=game.draftAssignment?.uid||null;}game.render();
  }else if(s.phase==='preparing'){
   game.clearHostBanner(oldView==='intro'||oldView==='draft');game.cancelFinale();game.stopFrame();game.battle=null;game.view='draft';
   game.chosen=null;game.draftAssignment=null;game.pendingDraft=null;game.clearDraftFeedback();
   if(game.opening.viewport)game.opening.viewport.scoutSeat=game.localSeat;
   for(const id of ['draftInfoDialog','draftRestartDialog'])if(game.$(id).open)game.$(id).close();
   game.render();
  }else if(s.phase==='combat'){
   const openingCamera=oldView==='draft'?game.opening.viewport?.camera:null;
   game.clearHostBanner();
   if(oldView!=='fight'||previous?.startedAt!==s.startedAt){game.chosen=null;game.startCombat(openingCamera);}
  }else if(s.phase==='results'||s.phase==='finished'){
   game.clearHostBanner();game.stopFrame();game.chosen=null;if(oldView!=='fight'&&!(oldView==='results'&&confirmedResultScene(game.battle,s.result).confirmed))game.battle=null;
   // A results poll may arrive just before the local playback's final tick.
   // Catch up only a small gap using the existing deterministic replay.
   if(oldView==='fight'&&game.battle&&!game.finale&&s.result?.round===game.battle.round&&!game.replayDone){
    let count=0;while(game.battle.time+1e-6<s.result.time&&count++<24&&!game.replayDone)game.step();
   }
   game.showResult(s.result,s.completedDraft);
  }
  updateOnlineClock();
 },onError:(error,terminal)=>{
  if(game.online!==client)return;
  if(client.failure||terminal)game.setHudConnection(terminal?'unavailable':'reconnecting',null,true);
  const ref=game.onlineState?.connectionRef,withRef=message=>ref?message+' · Ref '+ref:message;
  if(terminal){const message=withRef(error.message||'Quick Play session ended.');if(game.view==='queue'){leaveQueue(message);return;}game.online=null;game.reset();game.connectionMessage=message;game.setConnectionNotice(message);game.render();game.draw();}
  else{game.connectionMessage=client.failure?'Connection interrupted — reconnecting automatically…':(error.message||'Please try again.');game.setConnectionNotice(withRef(game.connectionMessage));if(game.view==='queue'||game.view==='draft')game.$('phaseInfo').textContent=game.connectionMessage;}
 }});
 game.online=client;game.onlineClock=setInterval(updateOnlineClock,100);if(resume)client.resume(resume);else client.start(game.queueChassis);
}

return {discoverQuick,installNetworkRecovery,estimatedServerTime,queueStats,updateOnlineClock,leaveQueue,connectQuick};
}
