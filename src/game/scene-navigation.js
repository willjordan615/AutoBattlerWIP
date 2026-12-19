// scene navigation for the persistent game controller.
import {readArmoryProfile} from '../armory-outfit.js?v=2026-12-18-movement-efficiency-6114';
import {loadSettings} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
import {sceneSummonPose} from '../browser/summoning.js?v=2026-12-18-movement-efficiency-6114';
import {createGlossaryPlayer} from '../browser/glossary-page.js?v=2026-12-18-movement-efficiency-6114';
export function createGameSceneNavigation(game){
function warmArmory(){
 if(typeof DOMParser==='undefined')return Promise.resolve(null);
 if(!game.armoryWarm){
  const pending=import('../browser/armory-scene.js?v=2026-12-18-movement-efficiency-6114&armory=12')
   .then(({prepareArmoryScene})=>prepareArmoryScene({canvas:game.canvas,decision:game.$('decision'),layout:game.$('layout'),sharedRenderer:game.standees.armoryRenderer,onExit:requestArmoryExit,onPlaybackChange:game.restartFrame,reducedMotion:()=>game.settings.reducedMotion}));
  game.armoryWarm=pending;pending.catch(()=>{if(game.armoryWarm===pending)game.armoryWarm=null;});
 }
 return game.armoryWarm;
}
function warmArmoryIdle(){
 const run=()=>{if(game.view==='mode'&&!game.armoryBusy()&&!document.hidden)warmArmory().catch(()=>{});};
 if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:1500});else setTimeout(run,0);
}
async function openArmory(){
 if(typeof DOMParser==='undefined'){window.location.href='./armory.html';return;}
 if(game.view!=='mode'||game.armoryBusy()||game.sceneHandoff||game.codexPlayer?.active||game.championSceneActive||game.sceneHost?.pending)return;
 game.armoryLoading=true;
 const trigger=document.activeElement;trigger?.setAttribute('aria-busy','true');
 try{
  const pending=warmArmory();const prepared=await pending;if(game.armoryWarm===pending)game.armoryWarm=null;
  if(game.view!=='mode'||game.sceneHandoff||game.codexPlayer?.active||game.championSceneActive||game.sceneHost?.pending){prepared.dispose();return;}
  // The prewarmed controls appear on the tap itself. Summon and camera
  // movement run behind them on independent clocks, never gate interaction.
  game.menuDemo?.draw(1,handoffPose(1,'out'));
  game.menuDemo?.suspend();game.stopFrame();game.prewarmer.stop();game.warmKey='';
  game.armoryScene=prepared;prepared.activate();game.syncWake();startArrival(180);
 }catch(error){game.setConnectionNotice('Could not open Armory.');}
 finally{game.armoryLoading=false;trigger?.removeAttribute('aria-busy');}
}
function requestArmoryExit(){if(!game.armoryScene||game.sceneHandoff?.direction==='out')return;game.armoryScene.beginExit();handoff(()=>closeArmory(),true,{out:180,in:90});}
function closeArmory(resume=true){
 const scene=game.armoryScene;game.armoryScene=null;
 scene?.dispose();game.armoryPrepared?.dispose();game.armoryPrepared=null;
 if(!scene)return;
 try{game.localOutfit=readArmoryProfile(localStorage);}catch{}
 game.syncArmory();game.applyGraphics(loadSettings());game.gameAssets.cleanup('warm','scene-exit:armory');
 if(resume){game.menuDemo?.resume();game.syncWake();game.restartFrame();warmArmoryIdle();}
}
async function openSideScene(name){
 const publicPreview=name==='dungeon'&&game.view==='start'&&game.mode==='solo';
 const developer=name==='dungeon'&&typeof location!=='undefined'&&new URLSearchParams(location.search).has('assetQA');
 if(name==='dungeon'&&!publicPreview&&!developer)return;
 if(game.sceneHost?.pending)return;
 if(typeof DOMParser==='undefined'){window.location.href=name==='armory'?'./armory.html':publicPreview?'./dungeon-lab.html?preview=1':'./dungeon-lab.html';return;}
 if(!game.sceneHost){const {createSceneHost}=await import('../browser/scene-host.js?v=2026-12-18-movement-efficiency-6114');if(game.sceneHost?.pending)return;game.sceneHost=createSceneHost({canvas:game.canvas,standees:game.standees,particleGPU:game.particleGPU,reducedMotion:()=>game.settings.reducedMotion,canOpen:(name,preview)=>name!=='dungeon'||(preview?game.view==='start'&&game.mode==='solo':game.view==='options'||game.view==='mode'),onPlaybackChange:game.restartFrame,onEnter:()=>{game.menuDemo?.suspend();game.stopFrame();game.prewarmer.stop();game.warmKey='';game.ambient.update(false);game.wakeLock.update(false);},onExit:(name,error,preview)=>{game.gameAssets.cleanup('warm','scene-exit:'+name);if(error)game.setConnectionNotice('Could not open '+name+'.');try{game.localOutfit=readArmoryProfile(localStorage);}catch{}game.syncArmory();game.applyGraphics(loadSettings());const destination=preview?'start':'mode';if(game.view!==destination){game.view=destination;game.render();}if(destination==='mode')game.menuDemo?.resume();game.syncWake();game.draw();}});}
 if(game.view==='mode'||game.view==='options'||publicPreview)game.sceneHost.open(name,{preview:publicPreview});
}
function currentMenuScene(){return game.armoryScene|| (game.championSceneActive?game.championScene:game.codexPlayer?.active?game.codexPlayer:game.menuDemo);}
function handoffPose(progress,direction){return sceneSummonPose(progress,direction,{saver:game.profile.qualityFps<=20});}
function drawHandoff(progress){const h=game.sceneHandoff;if(!h)return;game.canvas.dataset.sceneSummon=h.direction;game.canvas.dataset.sceneSummonProgress=String(progress);currentMenuScene()?.draw(1,handoffPose(progress,h.direction));}
function finishHandoff(){game.sceneHandoff=null;delete game.canvas.dataset.sceneSummon;delete game.canvas.dataset.sceneSummonProgress;}
function startArrival(duration=game.MENU_HANDOFF_MS){
 if(game.settings.reducedMotion||!document.querySelector||document.hidden||game.view!=='mode')return;
 game.sceneHandoff={direction:'in',started:performance.now(),duration};drawHandoff(0);game.restartFrame();
}
function handoff(action,arrive=true,timing={}){
 if(game.view!=='mode'||game.sceneHandoff?.direction==='out')return;
 if(game.settings.reducedMotion||!document.querySelector||document.hidden||!currentMenuScene()){action();return;}
 game.stopFrame();game.sceneHandoff={direction:'out',started:performance.now(),action,arrive,duration:timing.out??game.MENU_HANDOFF_MS,arrivalDuration:timing.in??game.MENU_HANDOFF_MS};drawHandoff(0);game.restartFrame();
}
function updateHandoff(now){
 const h=game.sceneHandoff,progress=Math.min(1,Math.max(0,(now-h.started)/h.duration));drawHandoff(progress);
 if(progress<1){game.scheduleFrame();return;}
 finishHandoff();
 if(h.direction==='out'){h.action();if(h.arrive)startArrival(h.arrivalDuration);}
 else{currentMenuScene()?.refresh();game.restartFrame();}
}
function openChampionScene(){
 if(game.view!=='mode'||game.championSceneActive)return;const panel=game.$('championsPanel');game.championFocus=document.activeElement;game.menuDemo.suspend();game.stopFrame();game.championSceneActive=true;game.championPreview=null;game.championFighter=0;game.championArriving=true;panel.hidden=false;game.$('championsGuideDetails').open=false;game.$('championsEmptyGuide').hidden=true;game.$('championsViewportGuide').hidden=false;game.$('layout').dataset.championStable='true';for(const child of game.$('decision').children)if(child!==panel)child.inert=true;game.$('championsClose').focus({preventScroll:true});game.syncWake();game.draw();
}
function closeChampionScene(resume=true){if(!game.championSceneActive)return;game.stopFrame();game.championSceneActive=false;game.championArriving=false;game.championPreview=null;game.menuDemo.endPreview();delete game.canvas.dataset.championPreview;game.$('championsPanel').hidden=true;game.$('championsViewportGuide').hidden=true;delete game.$('layout').dataset.championStable;for(const child of game.$('decision').children)child.inert=false;if(resume){game.menuDemo.resume();game.syncWake();game.championFocus?.focus?.({preventScroll:true});}game.championFocus=null;}
function liveStandingsOpen(){return game.$('layout')?.dataset.championStandings==='true';}
function openLiveStandings(){
 if(game.view!=='mode'||liveStandingsOpen()||!game.menuDemo?.championsActive)return;
 const panel=game.$('championsStandingsPanel'),dock=game.$('championsTelemetryPanel'),mount=game.$('menuArena');if(!panel||!dock||!mount)return;
 game.liveStandingsFocus=document.activeElement;
 mount.append(panel);panel.hidden=false;dock.hidden=false;game.$('layout').dataset.championStandings='true';game.$('layout').dataset.standingsExpanded='true';
 for(const child of game.$('decision').children)if(child!==dock)child.inert=true;
 game.$('championsToggleStandings').setAttribute('aria-pressed','true');
 if(!game.menuDemo.openChampionsStandings()){closeLiveStandings();return;}
 game.$('championsTelemetryBack').focus({preventScroll:true});
}
function closeLiveStandings(restoreFocus=true){
 if(!liveStandingsOpen())return;
 game.$('championsStandingsPanel').hidden=true;game.$('championsTelemetryPanel').hidden=true;delete game.$('layout').dataset.championStandings;delete game.$('layout').dataset.standingsExpanded;
 for(const child of game.$('decision').children)child.inert=false;
 if(restoreFocus)game.liveStandingsFocus?.focus?.({preventScroll:true});
 game.liveStandingsFocus=null;
}
function openCodex(){
 const panel=game.$('codexPanel');if(game.view!=='mode'||game.codexPlayer?.active||!panel?.querySelector)return;
 game.codexFocus=document.activeElement;game.menuDemo.suspend();game.stopFrame();
 panel.hidden=false;game.$('layout').dataset.codex='true';
 for(const child of game.$('decision').children)if(child!==panel)child.inert=true;
 game.codexPlayer=createGlossaryPlayer({root:panel,canvas:game.canvas,sharedStandees:game.standees,graphics:game.settings,external:true,particleGPU:game.particleGPU,onPlaybackChange:game.restartFrame});
 game.codexPlayer.start({hostArrival:!game.settings.reducedMotion&&!document.hidden});game.$('codexClose').focus({preventScroll:true});game.syncWake();game.restartFrame();
}
function closeCodex(resume=true){
 if(!game.codexPlayer?.active)return;
 game.stopFrame();game.codexPlayer.stop();game.codexPlayer=null;game.$('codexPanel').hidden=true;delete game.$('layout').dataset.codex;
 for(const child of game.$('decision').children)child.inert=false;
 if(resume){game.menuDemo.resume();game.syncWake();game.codexFocus?.focus?.({preventScroll:true});}
 game.codexFocus=null;
}
function syncChampionsButton(){if(liveStandingsOpen()&&!game.menuDemo?.championsActive)closeLiveStandings();if(game.returnToLiveStandings&&!game.championSceneActive&&game.view==='mode'&&game.menuDemo?.championsActive){game.returnToLiveStandings=false;openLiveStandings();}const b=document.querySelector?.('#choices .mode-choice[data-art=ranked]');if(!b)return;const active=!!game.menuDemo?.championsActive;b.dataset.championsLive=String(active);b.querySelector('strong').textContent=active?'Standings':'Champions Arena';b.querySelector('span').textContent=active?'Champions Day · Live':'Your winning squads';}

return {warmArmory,warmArmoryIdle,openArmory,requestArmoryExit,closeArmory,openSideScene,currentMenuScene,handoffPose,drawHandoff,finishHandoff,startArrival,handoff,updateHandoff,openChampionScene,closeChampionScene,liveStandingsOpen,openLiveStandings,closeLiveStandings,openCodex,closeCodex,syncChampionsButton};
}
