import {createResourceGovernor,sceneFps,createSceneClock} from './browser/resource-governor.js?v=2026-12-13-recruit-catchup-614';
import {performanceTelemetry,performancePreference,setPerformancePreference} from './browser/performance-telemetry.js?v=2026-12-13-recruit-catchup-614';
import {createAssetLifecycle,rgbaBytes} from './browser/asset-lifecycle.js?v=2026-12-13-recruit-catchup-614';
import {vfxCacheStats,trimVfxCaches} from './browser/vfx-sprite-cache.js?v=2026-12-13-recruit-catchup-614';
import {backingStats} from './browser/render-surface.js?v=2026-12-13-recruit-catchup-614';
import {visualCue} from './browser/visual-cues.js?v=2026-12-13-recruit-catchup-614';
import {fullFieldBacking,resizeBacking,TEAM_COLORS} from './browser/render-surface.js?v=2026-12-13-recruit-catchup-614';
import {reloadEquippedArena,setArenaSkin,loadArenaSkin,currentArenaSkin} from './browser/arena-skin.js?v=arena-skin-stage-4';
import {readArmoryProfile,showArmoryOutfits,defaultArmoryProfile,resolveArmoryOutfit} from './armory-outfit.js?v=2026-12-13-recruit-catchup-614';
import {createChassisPortraits} from './browser/chassis-portraits.js?v=2026-12-13-recruit-catchup-614';
import {CHASSIS,ARENAS,STEP,tick,rng,radiusOf} from './simulation.js?v=engine-360-r16';
import {createMatch,draftPool,assign,skipDraft,beginCombat,completeCombat} from './headless.js?v=engine-360-r16';
import {chooseCpuDraft} from './draft-ai.js?v=engine-360-r16';
import {TUTORIAL_SEED,TUTORIAL_ROUNDS,prepareTutorialRound,tutorialBotPick,tutorialLesson,tutorialResult} from './tutorial.js?v=2026-12-13-recruit-catchup-614';
import {QuickClient,savedSession} from './quick-client.js?v=arena-hosting-1';
import {openingScene,openingFormation,drawCourtNames,openingViewportGeometry,openingSurfaceCamera,preparationBoardCamera} from './browser/match-intro.js?v=2026-12-13-recruit-catchup-614';
import {INTRO_BANNER_MS,INTRO_ACTOR_MS,MATCH_INTRO_MS} from './match-intro-timing.js?v=2026-12-13-recruit-catchup-614';
import {telemetryPreference,setTelemetryPreference,telemetryNoticeSeen,completeTelemetryNotice,isTelemetryKey} from './telemetry-preferences.js?v=2026-12-13-recruit-catchup-614';
import {analyticsPreference,createPlayAnalytics} from './play-analytics.js?v=2026-12-13-recruit-catchup-614';
import {loadGuest} from './guest-client.js?v=2026-12-13-recruit-catchup-614';
import {attachRandom,saveSolo,loadSolo,clearSolo,recordSolo} from './solo-storage.js?v=2026-12-13-recruit-catchup-614';
import {setupHistory} from './history-client.js?v=2026-12-13-recruit-catchup-614';
import {createChampionsUI} from './champions-client.js?v=champion-medal-1';
import {setupAccounts} from './account-client.js?v=2026-12-13-recruit-catchup-614';
import {ARENA_HEADROOM,loadSettings,renderProfile,arenaPoint,createFrameGate,createPerformanceAdvisor} from './performance-settings.js?v=2026-12-13-recruit-catchup-614';
import {createSettingsUI} from './settings-ui.js?v=2026-12-13-recruit-catchup-614';
import {ambientEligible,createAmbientIdle} from './browser/ambient-idle.js?v=2026-12-13-recruit-catchup-614';
import {createScreenWakeLock,shouldKeepAwake} from './wake-lock.js?v=2026-12-13-recruit-catchup-614';
import {highFiveHandPoint,createStandeeRenderer} from './standee-renderer.js?v=2026-12-13-recruit-catchup-614';
import {createAudioManager} from './audio-manager.js?v=2026-12-13-recruit-catchup-614';
import {createMusicManager} from './music-manager.js?v=2026-12-13-recruit-catchup-614';
import {renderRoundResults,confirmedResultScene} from './browser/results-view.js?v=2026-12-13-recruit-catchup-614';
import {createCombatLogView} from './browser/combat-log-view.js?v=combat-log-1';
import {renderInspectorView,refreshInspectorLive,renderPortraitFighters,refreshPortraitDashboard,refreshCombatEvents} from './browser/fighter-inspector.js?v=2026-12-13-recruit-catchup-614';
import {drawCombatEffects,drawMovementEffects} from './browser/effects-renderer.js?v=2026-12-13-recruit-catchup-614';
import {createGraphicsPrewarmer,draftWarmPieces} from './browser/graphics-prewarm.js?v=2026-12-13-recruit-catchup-614';
import {buffWarmTasks} from './browser/vfx-buff-glyphs.js?v=2026-12-13-recruit-catchup-614';
import {weaponWarmTasks} from './browser/weapon-glow.js?v=2026-12-13-recruit-catchup-614';
import {createParticles,drawParticles2D,particleWarmTasks} from './browser/vfx-particles.js?v=2026-12-13-recruit-catchup-614';
import {createParticleGPU} from './browser/vfx-webgl.js?v=2026-12-13-recruit-catchup-614';
import {createAnimationMotion} from './browser/animation-motion.js?v=2026-12-13-recruit-catchup-614';
import {motionSnapshot,liveRenderBattle} from './browser/render-interpolation.js?v=2026-12-13-recruit-catchup-614';
import {summonWarmTasks,sceneSummonPose,SCENE_SUMMON_MS} from './browser/summoning.js?v=2026-12-13-recruit-catchup-614';
import {courtyardWarmTasks} from './browser/courtyard-ambient.js?v=2026-12-13-recruit-catchup-614';
import {groundWarmTasks} from './browser/ground-lighting.js?v=2026-12-13-recruit-catchup-614';
import {createPhaseTransitions} from './browser/phase-transition.js?v=2026-12-13-recruit-catchup-614';
import {createHealingReadouts} from './browser/healing-readouts.js?v=2026-12-13-recruit-catchup-614';
import {createHealthTrails} from './browser/health-trail.js?v=2026-12-13-recruit-catchup-614';
import {createDefeatTracker} from './browser/defeat-visual.js?v=2026-12-13-recruit-catchup-614';
import {createFinishBuffer,replayViewportCamera,replayFrame,pairGroupCelebrations} from './browser/victory-replay.js?v=2026-12-13-recruit-catchup-614';
import {ENTRANCE_MS} from './armory-emotes.js?v=2026-12-13-recruit-catchup-614';
import {drawArena} from './browser/arena-renderer.js?v=2026-12-13-recruit-catchup-614';
import {draftTableau,draftSceneCamera,draftScenePoint,drawDraftSlotLabels} from './browser/draft-scene.js?v=2026-12-13-recruit-catchup-614';
import {createPortraitCamera,portraitBacking} from './browser/portrait-camera.js?v=2026-12-13-recruit-catchup-614';
import {drawDraftHistory,drawStandings} from './browser/standings-view.js?v=2026-12-13-recruit-catchup-614';
import {renderDraftView,renderSquadView,renderOpponentBuilds,draftScoutOrder,nextDraftScoutSeat} from './browser/draft-view.js?v=2026-12-13-recruit-catchup-614';
import {applyModuleGlyph} from './browser/module-glyphs.js?v=2026-12-13-recruit-catchup-614';
import {saveMenuSquad,readMenuRun} from './browser/menu-encounter.js?v=2026-12-13-recruit-catchup-614';
import {createMenuScene} from './browser/menu-scene.js?v=2026-12-13-recruit-catchup-614';
import {createGlossaryPlayer} from './browser/glossary-page.js?v=2026-12-13-recruit-catchup-614';
import {createRecognitionUI} from './browser/recognition-ui.js?v=champion-profile-scores-1';
const $=id=>document.getElementById(id),canvas=$('arena'),ctx=canvas.getContext('2d');
let menuDemo=null,recognitionUI=null,codexPlayer=null,codexFocus=null,sceneHandoff=null;
let introNames=[],introViewport=null;
const introBoard=()=>!!introViewport&&(view==='intro'||view==='draft'&&mode!=='tutorial');
const menuStorage={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)};
const COLORS=TEAM_COLORS;
const portraitCamera=createPortraitCamera({canvas,layout:$('layout'),button:$('cameraToggle'),map:$('cameraMap'),label:$('cameraLabel')});
$('cameraToggle').onclick=()=>{portraitCamera.toggle();draw();};
let combatTrayOpen=true,eventTrayOpen=false;
const wideEventMedia=globalThis.matchMedia?.('(min-width:1101px), (orientation:landscape) and (min-width:500px)');
const eventTrayPreferences={wide:true,compact:false};
function eventLayoutKey(){return wideEventMedia?.matches?'wide':'compact';}
function syncEventTray(){
 const active=view==='fight',wide=active&&eventLayoutKey()==='wide';
 const control=$('eventTrayToggle'),tray=$('combatEventTray');
 eventTrayOpen=eventTrayPreferences[eventLayoutKey()];
 const controlParent=wide?$('combatTrayToggle').parentElement:$('arenaSurface');
 const trayParent=wide?$('layout'):$('arenaSurface');
 if(controlParent&&control.parentElement!==controlParent)controlParent.append(control);
 if(tray.parentElement!==trayParent)trayParent.append(tray);
 control.hidden=!active;tray.hidden=!active||!eventTrayOpen;
 tray.dataset.static=String(settings.reducedMotion);
 control.setAttribute('aria-expanded',String(active&&eventTrayOpen));
 $('layout').dataset.eventTray=active&&eventTrayOpen?'open':'closed';
 if(active&&eventTrayOpen)refreshCombatEvents($('combatEventFeed'),combatLogUI.live(battle,recentCombatEvents));
}
$('combatLogLevel').addEventListener('change',()=>{if(view==='fight'&&eventTrayOpen)refreshCombatEvents($('combatEventFeed'),combatLogUI.live(battle,recentCombatEvents));});
$('eventTrayToggle').onclick=()=>{if(view!=='fight')return;eventTrayPreferences[eventLayoutKey()]=!eventTrayOpen;syncEventTray();};
wideEventMedia?.addEventListener?.('change',()=>{if(view==='fight')syncEventTray();});
function syncCombatTray(){
 const button=$('combatTrayToggle');
 button.hidden=view!=='fight';
 button.textContent=combatTrayOpen?'Hide info':'Show info';
 button.setAttribute('aria-expanded',String(combatTrayOpen));
 $('layout').dataset.combatTray=combatTrayOpen?'open':'closed';
}
$('combatTrayToggle').onclick=()=>{
 if(view!=='fight')return;
 combatTrayOpen=!combatTrayOpen;syncCombatTray();
 if(combatTrayOpen)renderInspector();
 portraitCamera.invalidate();draw();
};
let queueChassis='bruiser';
const menuViewport=()=>view==='mode'||view==='queue';
let sceneHost=null,armoryScene=null,armoryPrepared=null,armoryLoading=false,armoryWarm=null;
const MENU_HANDOFF_MS=150;
const armoryBusy=()=>!!(armoryScene||armoryPrepared||armoryLoading);
const assetLifecycle=createAssetLifecycle({canTrim:()=>!sceneHost?.pending&&!armoryBusy()&&!sceneHandoff&&!codexPlayer?.active&&['mode','options'].includes(view)});
export const gameAssets={snapshot:()=>assetLifecycle.snapshot(),cleanup:(level='warm',reason='manual')=>assetLifecycle.cleanup(level,reason)};
function warmArmory(){
 if(typeof DOMParser==='undefined')return Promise.resolve(null);
 if(!armoryWarm){
  const pending=import('./browser/armory-scene.js?v=2026-12-13-recruit-catchup-614&armory=12')
   .then(({prepareArmoryScene})=>prepareArmoryScene({canvas,decision:$('decision'),layout:$('layout'),sharedRenderer:standees.armoryRenderer,onExit:requestArmoryExit,onPlaybackChange:restartFrame,reducedMotion:()=>settings.reducedMotion}));
  armoryWarm=pending;pending.catch(()=>{if(armoryWarm===pending)armoryWarm=null;});
 }
 return armoryWarm;
}
function warmArmoryIdle(){
 const run=()=>{if(view==='mode'&&!armoryBusy()&&!document.hidden)warmArmory().catch(()=>{});};
 if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:1500});else setTimeout(run,0);
}
async function openArmory(){
 if(typeof DOMParser==='undefined'){window.location.href='./armory.html';return;}
 if(view!=='mode'||armoryBusy()||sceneHandoff||codexPlayer?.active||championSceneActive||sceneHost?.pending)return;
 armoryLoading=true;
 const trigger=document.activeElement;trigger?.setAttribute('aria-busy','true');
 try{
  const pending=warmArmory();const prepared=await pending;if(armoryWarm===pending)armoryWarm=null;
  if(view!=='mode'||sceneHandoff||codexPlayer?.active||championSceneActive||sceneHost?.pending){prepared.dispose();return;}
  // The prewarmed controls appear on the tap itself. Summon and camera
  // movement run behind them on independent clocks, never gate interaction.
  menuDemo?.draw(1,handoffPose(1,'out'));
  menuDemo?.suspend();stopFrame();prewarmer.stop();warmKey='';
  armoryScene=prepared;prepared.activate();syncWake();startArrival(180);
 }catch(error){setConnectionNotice('Could not open Armory.');}
 finally{armoryLoading=false;trigger?.removeAttribute('aria-busy');}
}
function requestArmoryExit(){if(!armoryScene||sceneHandoff?.direction==='out')return;armoryScene.beginExit();handoff(()=>closeArmory(),true,{out:180,in:90});}
function closeArmory(resume=true){
 const scene=armoryScene;armoryScene=null;
 scene?.dispose();armoryPrepared?.dispose();armoryPrepared=null;
 if(!scene)return;
 try{localOutfit=readArmoryProfile(localStorage);}catch{}
 syncArmory();applyGraphics(loadSettings());gameAssets.cleanup('warm','scene-exit:armory');
 if(resume){menuDemo?.resume();syncWake();restartFrame();warmArmoryIdle();}
}
async function openSideScene(name){
 if(name==='dungeon'&&(typeof location==='undefined'||!new URLSearchParams(location.search).has('assetQA')))return;
 if(sceneHost?.pending)return;
 if(typeof DOMParser==='undefined'){window.location.href=name==='armory'?'./armory.html':'./dungeon-lab.html';return;}
 if(!sceneHost){const {createSceneHost}=await import('./browser/scene-host.js?v=2026-12-13-recruit-catchup-614');if(sceneHost?.pending)return;sceneHost=createSceneHost({canvas,standees,particleGPU,reducedMotion:()=>settings.reducedMotion,onPlaybackChange:restartFrame,onEnter:()=>{menuDemo?.suspend();stopFrame();prewarmer.stop();warmKey='';ambient.update(false);wakeLock.update(false);},onExit:(name,error)=>{gameAssets.cleanup('warm','scene-exit:'+name);if(error)setConnectionNotice('Could not open '+name+'.');try{localOutfit=readArmoryProfile(localStorage);}catch{}syncArmory();applyGraphics(loadSettings());if(view!=='mode'){view='mode';render();}menuDemo?.resume();syncWake();draw();}});}
 if(view==='mode'||view==='options')sceneHost.open(name);
}
let championsUI=null,championSceneActive=false,championFocus=null,championPreview=null,championFighter=0,championArriving=false;
let mode='solo',localSeat=0,online=null,onlineState=null,onlineObserved=0,onlineClock=null,replayDone=false,connectionMessage='';
const phaseTransitions=createPhaseTransitions($);
const finishBuffer=createFinishBuffer(),defeatTracker=createDefeatTracker(),healthTrails=createHealthTrails(),healingReadouts=createHealingReadouts();let finale=null,finaleFrame=0,previousMotion=null,visualBattle=null;
let localCombatStart=0;
const animationMotion=createAnimationMotion({chooseEmote:(u,group,n)=>standees.emoteFor(u,group,match?.round,n)});
function entranceElapsed(){if(view!=='fight'||!battle||battle.tick!==0)return null;const remaining=(online?onlineState?.startedAt-estimatedServerTime():localCombatStart-performance.now());return remaining>0?Math.max(0,ENTRANCE_MS-remaining):null;}
let draftAssignment=null;
let initialTypes=[],draftArchive=[],advancedOpen=false,effects=[],dotReadouts=new Map(),match=null,battle=null,chosen=null,last=0,acc=0,view='mode',lastResult=null,completedDraft=null,inspected=null;
let pendingDraft=null,draftFeedbackTimer=null;
let historyUI=null,accountUI=null,settingsUI=null,settings=loadSettings(),profile=renderProfile(settings);
const particles=createParticles(),particleGPU=createParticleGPU();
// Future vanity loadout adapter: owner/fighter/effect lookup, independent of engine and team colors.
const cosmeticFor=(_owner,_fighter,_effect)=>null;
const appearanceFor=unit=>unit&&standeeActive?(standees.projectileAppearance(unit)??5):0;
const frameGate=createFrameGate(),advisor=createPerformanceAdvisor(),combatGovernor=createResourceGovernor(),sceneClock=createSceneClock();
let combatScale=null;
function combatProfile(safe=false){const p=combatGovernor.profile(renderProfile(settings),'combat',{safeScale:safe});if(safe)combatScale=p.scale;else if(combatScale!==null)p.scale=combatScale;return p;}
const chassisPortraits=createChassisPortraits();
const standees=createStandeeRenderer({onReady:()=>{chassisPortraits.refresh(standees,{force:true});if(standeeActive){standees.preview($('standeePreview'));draw();}if(view!=='fight')prepareGraphics(true);}});let standeeActive=false;
chassisPortraits.refresh(standees);
let localOutfit=null;try{localOutfit=readArmoryProfile(localStorage);}catch{}
function syncArmory(){
 // Quick Play uses the server's immutable match snapshot; never overwrite local equipment.
 if(mode==='quick'&&onlineState?.status==='matched')setArenaSkin(onlineState?.arenaHost?.selection||{skin:'courtyard'},{persist:false});else reloadEquippedArena();
 const shared=mode==='quick'&&Array.isArray(onlineState?.outfits)?onlineState.outfits:null;
 const values=shared||[localOutfit||defaultArmoryProfile(),null,null,null],seat=shared&&Number.isInteger(onlineState?.seat)?onlineState.seat:0;
 const changed=standees.setArmoryOutfits(values,seat);
 const enabled=standees.setArmoryEnabled(showArmoryOutfits(settings.theme,menuViewport()?'solo':mode,shared));
 if(changed||enabled)chassisPortraits.refresh(standees,{force:true});
}
let warmKey='',splashWarmDone=null;
const prewarmer=createGraphicsPrewarmer({onProgress:(done,total)=>{
 if(splashWarmDone&&((total>0&&done>=total)||(total===0&&(view==='fight'||document.hidden||sceneHost?.active)))){const resolve=splashWarmDone;splashWarmDone=null;resolve(true);}
 const el=$('graphicsLoading');if(!el)return;
 const show=total>0&&done<total&&view!=='fight';el.hidden=!show;
 if(show){$('graphicsProgress').max=total;$('graphicsProgress').value=done;}
}});
function prepareGraphics(force=false){
 if(sceneHost?.active||armoryScene||view==='fight'||document.hidden){prewarmer.stop();warmKey='';return;}
 const drafting=view==='draft'&&match, pieces=drafting?draftWarmPieces(match,COLORS):[];
 const arena=drafting?ARENAS[(match.round-1)%ARENAS.length]:null;
 const key=JSON.stringify([settings.preset,settings.frameRate,settings.theme,settings.reducedMotion,match?.seed,arena?.name,pieces]);
 if(!force&&key===warmKey)return;warmKey=key;
 standees.setAppearanceSeed(match?.seed);
 const tasks=[...buffWarmTasks(),...weaponWarmTasks(),...groundWarmTasks(),...courtyardWarmTasks(),...summonWarmTasks(COLORS)];
 if(!settings.reducedMotion){tasks.push(()=>particleGPU.prepare(profile.scale,standeeActive?ARENA_HEADROOM:0),...particleWarmTasks());}
 if(standeeActive&&drafting)tasks.push(...standees.warmTasks(pieces,arena,profile.grid,profile.scale,true));
 prewarmer.start(tasks);
}
const audio=createAudioManager({onStatus:message=>{const el=$('audioStatus');if(el)el.textContent=message;}});let audioPhase=null;
const music=createMusicManager({onStatus:message=>{const el=$('musicStatus');if(el)el.textContent=message;}});
audio.configure(settings);music.configure(settings);
document.addEventListener?.('pointerup',()=>{audio.unlock();music.unlock();});
document.addEventListener?.('keydown',()=>{audio.unlock();music.unlock();});
document.addEventListener?.('click',()=>{audio.unlock();music.unlock();},true);
document.addEventListener?.('visibilitychange',()=>{audio.visibility(document.hidden);music.visibility(document.hidden);});
globalThis.addEventListener?.('pagehide',()=>{audio.visibility(true);music.visibility(true);});
globalThis.addEventListener?.('pageshow',()=>{audio.visibility(document.hidden);music.visibility(document.hidden);try{localOutfit=readArmoryProfile(localStorage);}catch{}syncArmory();});
document.addEventListener?.('click',e=>{const b=e.target?.closest?.('button');const draftAdvance=b?.id==='advance'&&view==='draft';if(b&&!b.disabled&&b.id!=='previewSound')audio.unlock().then(ok=>{if(ok)audio.play(b.id==='advance'&&!draftAdvance?'confirm':'click');});},true);
const ambient=createAmbientIdle({onDim:dimmed=>{document.documentElement.dataset.ambientDim=String(dimmed);}});
const wakeLock=createScreenWakeLock({onStatus:state=>{$('wakeStatus').textContent=({active:'Screen is being kept awake.',idle:'Active during matches and matchmaking, or in fullscreen Ambient Mode.',unsupported:'Screen wake lock is not supported by this browser.',unavailable:'Screen wake lock unavailable; your device sleep settings apply.'})[state];}});
function syncWake(retry=false){if(sceneHost?.active||armoryScene){ambient.update(false);wakeLock.update(false);return;}const fullscreen=!!document.fullscreenElement,eligible=ambientEligible({enabled:settings.ambientMode,livingMenu:settings.livingMenu,fullscreen,hidden:document.hidden,phase:championSceneActive?'codex':codexPlayer?.active?'codex':view});ambient.update(eligible);wakeLock.update(shouldKeepAwake({enabled:settings.keepAwake,hidden:document.hidden,phase:view,paused:false,ambient:eligible}),{retry});}
for(const event of ['pointerdown','pointermove','keydown','wheel','touchstart'])document.addEventListener?.(event,()=>ambient.activity(),{capture:true,passive:true});
document.addEventListener?.('pointerdown',()=>syncWake(true));
document.addEventListener?.('fullscreenchange',()=>syncWake());
 // Fullscreen is explicit, orientation-neutral, and never changes engine state.
 const fullscreenToggle=$('fullscreenToggle');
 const fullscreenRoot=document.documentElement;
 if(fullscreenToggle&&fullscreenRoot?.requestFullscreen&&document.fullscreenEnabled&&document.exitFullscreen){
  fullscreenToggle.hidden=false;
  const updateFullscreen=()=>{const active=!!document.fullscreenElement;fullscreenToggle.setAttribute('aria-pressed',String(active));fullscreenToggle.textContent=active?'Exit fullscreen':'Fullscreen';fullscreenToggle.title=active?'Exit fullscreen':'Enter fullscreen';};
  document.addEventListener?.('fullscreenchange',updateFullscreen);
  fullscreenToggle.onclick=async()=>{
   fullscreenToggle.disabled=true;
   try{if(document.fullscreenElement)await document.exitFullscreen();else await fullscreenRoot.requestFullscreen();}
   catch{fullscreenToggle.title='Fullscreen unavailable in this browser or context';}
   finally{fullscreenToggle.disabled=false;updateFullscreen();}
  };
  updateFullscreen();
 }
globalThis.addEventListener?.('pagehide',()=>{ambient.update(false);wakeLock.update(false);});
globalThis.addEventListener?.('pageshow',()=>syncWake());
function applyGraphics(value){const changed=settings.preset!==value.preset||settings.frameRate!==value.frameRate||settings.theme!==value.theme||settings.reducedMotion!==value.reducedMotion||settings.livingMenu!==value.livingMenu;settings=value;$('layout').dataset.staticUi=String(value.reducedMotion);if(value.reducedMotion)phaseTransitions.cancel();audio.configure(value);music.configure(value);if(!changed&&audioPhase!==null){syncWake();return;}combatGovernor.reset();combatScale=null;profile=renderProfile(value);syncArmory();standeeActive=settings.theme!=='classic'&&standees.available();if(standeeActive)standees.preview($('standeePreview'));$('standeePreview').hidden=!standeeActive;fullFieldBacking(canvas,profile.scale,standeeActive?ARENA_HEADROOM:0);canvas.dataset.wall=standeeActive?'true':'false';portraitCamera.invalidate();effects=[];particles.clear();dotReadouts.clear();healingReadouts.clear();frameGate.reset();advisor.reset();draw();menuDemo?.refresh();syncWake();prepareGraphics(true);}
function stopFrame(){sceneClock.cancel();}
let enduranceStepping=false,enduranceSeed=8127;
function scheduleFrame(){
 if(enduranceStepping||document.hidden)return;
 if(sceneHost?.active){sceneClock.schedule(loop,{active:sceneHost.playing,fps:sceneHost.targetFps,sleep:true});return;}
 if(menuViewport()){const scene=currentMenuScene(),spectating=scene===menuDemo&&menuDemo?.championsActive,fps=sceneHandoff?60:(spectating||codexPlayer?.active||armoryScene)?(scene.targetFps||profile.fps):sceneFps('menu',profile.fps);sceneClock.schedule(loop,{active:!!canvas.ownerDocument&&!!(sceneHandoff||scene?.playing),fps,sleep:!sceneHandoff&&(!spectating||fps===20)});return;}
 if(view==='intro'){sceneClock.schedule(loop,{active:!!canvas.ownerDocument});return;}
 if(view==='fight'&&!replayDone)sceneClock.schedule(loop,{fps:profile.fps,sleep:profile.fps===20});
}
function restartFrame(){stopFrame();last=performance.now();frameGate.reset();advisor.reset();combatGovernor.suspend();scheduleFrame();}
// Reset only the arena backing store and terrain cache, preserving simulation and particle pools.
function recoverArenaGraphics(){if(document.hidden||sceneHost?.active)return;/* Redraw the valid backing on resume; do not destroy warm textures for an ordinary tab switch. */portraitCamera.invalidate();}
canvas.addEventListener?.('contextrestored',()=>{if(document.hidden)return;recoverArenaGraphics();draw();});
globalThis.addEventListener?.('pageshow',event=>{if(event.persisted&&!document.hidden){recoverArenaGraphics();draw();}});
document.addEventListener?.('visibilitychange',()=>{syncWake();if(sceneHost?.active){if(document.hidden)stopFrame();else{sceneHost.resume();sceneHost.draw();restartFrame();}return;}if(!document.hidden)recoverArenaGraphics();if(document.hidden){phaseTransitions.cancel();stopFrame();prewarmer.stop();warmKey='';if(finale)finishFinale();}else if(menuViewport()){if(armoryScene){armoryScene.refresh();restartFrame();}else if(championSceneActive){championScene.refresh();restartFrame();}else if(codexPlayer?.active){codexPlayer.refresh();restartFrame();}else menuDemo?.refresh();}else if(view==='fight'){draw();restartFrame();}else{if(view==='intro'){draw();restartFrame();}else if(view==='draft'||view==='results')draw();prepareGraphics();}});
function checkpoint(){if(!online&&mode==='solo'&&match&&['draft','combat'].includes(match.phase))saveSolo(match,initialTypes,draftArchive);}
function resumeSolo(){const saved=loadSolo();if(!saved||view!=='mode')return;mode='solo';match=saved.match;initialTypes=saved.initialTypes;draftArchive=saved.draftArchive;view='draft';chosen=null;try{processBots();render();}catch{clearSolo();reset();$('historyStatus').textContent='Saved match could not be restored.';}}
const analytics=createPlayAnalytics();
const draftStatsPreference=()=>telemetryPreference('draft');
const draftConsent=$('draftStatsConsent'),performanceConsent=$('performanceConsent'),consent=$('playtestConsent');
let telemetryUIReady=false,telemetryNoticeDismissed=false;
function refreshTelemetryPreferences(){
 draftConsent.checked=draftStatsPreference();performanceConsent.checked=performancePreference();consent.checked=analyticsPreference();
 analytics.enable(consent.checked);performanceTelemetry.enable(performanceConsent.checked);
}
draftConsent.onchange=()=>{setTelemetryPreference('draft',draftConsent.checked);refreshTelemetryPreferences();};
performanceConsent.onchange=()=>{setPerformancePreference(performanceConsent.checked);refreshTelemetryPreferences();};
consent.onchange=()=>{setTelemetryPreference('playtime',consent.checked);refreshTelemetryPreferences();syncAnalytics();};
function disableBetaStatistics(){completeTelemetryNotice({disableAll:true});refreshTelemetryPreferences();}
function finishTelemetryNotice(disableAll){
 telemetryNoticeDismissed=true;completeTelemetryNotice({disableAll});refreshTelemetryPreferences();syncAnalytics();
 const dialog=$('betaStatisticsNotice');if(dialog.open)dialog.close();if(view==='mode'&&!online)discoverQuick();
}
function maybeShowTelemetryNotice(){
 if(globalThis.rabbleBoot?.pending||!telemetryUIReady||telemetryNoticeDismissed||telemetryNoticeSeen()||view!=='mode'||online||sceneHost?.pending||armoryBusy())return;
 const dialog=$('betaStatisticsNotice');if(dialog&&!dialog.open&&!$('tutorialInvite').open)dialog.showModal();
}
$('betaStatisticsContinue').onclick=()=>finishTelemetryNotice(false);
$('betaStatisticsDecline').onclick=()=>finishTelemetryNotice(true);
$('disableBetaStatistics').onclick=disableBetaStatistics;
$('betaStatisticsNotice').addEventListener('cancel',event=>{event.preventDefault();finishTelemetryNotice(true);});
$('betaStatisticsNotice').addEventListener('close',()=>{if(!telemetryNoticeSeen()&&!telemetryNoticeDismissed)finishTelemetryNotice(true);});
globalThis.addEventListener?.('storage',e=>{if(isTelemetryKey(e.key)){refreshTelemetryPreferences();syncAnalytics();if(telemetryNoticeSeen()&&$('betaStatisticsNotice').open){$('betaStatisticsNotice').close();if(view==='mode'&&!online)discoverQuick();}}});
refreshTelemetryPreferences();
document.addEventListener?.('visibilitychange',()=>analytics.visibility());
globalThis.addEventListener?.('pagehide',()=>analytics.flush());
if(typeof window!=='undefined'){setInterval(()=>analytics.flush(),60000);}
function syncAnalytics(){syncWake();analytics.update({phase:mode==='tutorial'?'mode':view,mode,playing:mode!=='tutorial'&&!!match&&match.players[localSeat]?.hp>0&&(view==='draft'||view==='results'||view==='fight')});}
function log(s){const d=document.createElement('div');d.textContent=s;$('log').prepend(d);while($('log').children.length>60)$('log').lastChild.remove()}
function button(text,detail,fn){const b=document.createElement('button');b.className='choice';const title=document.createElement('strong');title.textContent=text;const desc=document.createElement('span');desc.textContent=detail;b.append(title,desc);b.onclick=fn;return b}
let healthPending=false,healthGeneration=0,hudLatency=null,lastHudPaint=0;
function setHudConnection(state,latency=null,force=false){
 const server=$('hudServer'),display=$('hudLatency');if(!server||!display)return;
 const changed=server.dataset.state!==state;
 if(changed){server.dataset.state=state;server.textContent=({online:'Online',checking:'Checking',reconnecting:'Reconnecting',unavailable:'Unavailable'})[state];}
 if(state!=='online')hudLatency=null;
 else if(Number.isFinite(latency))hudLatency=hudLatency===null?latency:hudLatency*.75+latency*.25;
 const now=performance.now();
 if(changed||force||now-lastHudPaint>=2000){
  const value=hudLatency===null?'— ms':Math.round(hudLatency)+' ms';
  if(display.textContent!==value)display.textContent=value;lastHudPaint=now;
 }
}
async function checkServerHealth(){
 if(online||document.hidden||healthPending)return;
 healthPending=true;const token=healthGeneration,started=performance.now();
 try{
  const res=await fetch('./health',{cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!res.ok||!(await res.json()).ok)throw Error('Server unavailable');
  if(!online&&token===healthGeneration)setHudConnection('online',performance.now()-started,true);
 }catch{if(!online&&token===healthGeneration)setHudConnection('unavailable',null,true);}
 finally{healthPending=false;}
}
function setConnectionNotice(message){const notice=$('connectionNotice');if(notice){notice.textContent=message;notice.hidden=!message;}}
const tutorialOfferKey='ab-tutorial-invited-v1';
let tutorialOffered=false,tutorialBriefedRound=0;
function showTutorialBriefing(){
 if(mode!=='tutorial'||view!=='draft'||!match)return;
 const lesson=tutorialLesson(match.round),dialog=$('tutorialBriefing');
 $('tutorialBriefingTitle').textContent=lesson.title;$('tutorialBriefingStep').textContent='Training · '+match.round+' of '+TUTORIAL_ROUNDS;
 $('tutorialBriefingObjective').textContent=lesson.objective;$('tutorialBriefingRules').textContent=lesson.rules;$('tutorialBriefingObserve').textContent=lesson.observe;
 const steps=$('tutorialBriefingSteps');steps.replaceChildren();
 for(let i=1;i<=TUTORIAL_ROUNDS;i++){const step=document.createElement('span');step.textContent=String(i);step.setAttribute('data-state',i<match.round?'done':i===match.round?'current':'upcoming');if(i===match.round)step.setAttribute('aria-current','step');steps.append(step);}
 tutorialBriefedRound=match.round;if(!dialog.open)dialog.showModal();$('tutorialBriefingContinue').focus();
}
function rememberTutorialOffer(){tutorialOffered=true;try{localStorage.setItem(tutorialOfferKey,'yes');}catch{}}
function offerTutorial(){if(globalThis.rabbleBoot?.pending||$('betaStatisticsNotice').open||sceneHost?.pending||armoryBusy()||championSceneActive||liveStandingsOpen()||view!=='mode'||online||tutorialOffered)return;try{if(localStorage.getItem(tutorialOfferKey)==='yes'){tutorialOffered=true;return;}}catch{}const dialog=$('tutorialInvite');if(dialog.open)return;rememberTutorialOffer();dialog.showModal();}
function startTutorial(){if(online||!['mode','options'].includes(view))return;rememberTutorialOffer();if($('tutorialInvite').open)$('tutorialInvite').close();mode='tutorial';view='start';render();}
function reset(){returnToLiveStandings=false;closeLiveStandings(false);if(championSceneActive){championsUI?.dismiss();closeChampionScene(false);}combatScale=null;profile=renderProfile(settings);combatGovernor.suspend();clearHostBanner();tutorialBriefedRound=0;if($('tutorialBriefing').open)$('tutorialBriefing').close();draftAssignment=null;if($('draftRestartDialog').open)$('draftRestartDialog').close();pendingDraft=null;clearDraftFeedback();previousMotion=null;visualBattle=null;animationMotion.reset();cancelFinale();finishBuffer.reset(null);defeatTracker.reset();healthTrails.reset(null);healthGeneration++;setConnectionNotice('');if(match&&mode==='solo')clearSolo();if(online)online.stop();online=null;onlineState=null;clearInterval(onlineClock);onlineClock=null;localSeat=0;mode='solo';syncArmory();connectionMessage='';replayDone=false;$('speed').disabled=false;$('fighterInfo').open=false;initialTypes=[];draftArchive=[];advancedOpen=false;$('resultHeadline').replaceChildren();$('roundSummary').replaceChildren();effects=[];particles.clear();dotReadouts.clear();healingReadouts.clear();stopFrame();match=null;battle=null;chosen=null;lastResult=null;completedDraft=null;inspected=null;view='mode';acc=0;$('log').replaceChildren();$('results').textContent='Choose a starting chassis.';$('timer').textContent='0.0s';render();draw();historyUI?.refreshLocal();if(typeof window!=='undefined')checkServerHealth();}
function activeMatchView(){return ['intro','draft','fight','results'].includes(view);}
let matchMenuRequest=0;
async function openMatchMenu(){
 if(!activeMatchView())return;
 const dialog=$('matchMenuDialog'),roster=$('matchMenuRoster'),client=online;
 if(dialog.open)return;
 const token=++matchMenuRequest;
 $('matchMenuExit').textContent=mode==='tutorial'?'Leave tutorial':client?'Leave match':'Restart match';
 $('matchMenuPlayers').hidden=!client;
 $('matchMenuNote').hidden=!client;
 roster.replaceChildren();
 if(client)roster.textContent='Loading opponents…';
 dialog.showModal();$('matchMenuClose').focus();
 if(!client)return;
 try{
  const result=await client.request('profiles');
  if(token!==matchMenuRequest||!dialog.open||online!==client||!activeMatchView())return;
  roster.replaceChildren();
  if(!result.players?.length){roster.textContent='No opponent profiles available.';return;}
  for(const player of result.players){
   const row=document.createElement('div');row.className='match-profile-row';
   const name=document.createElement(player.profile?'button':'span');
   name.textContent=player.name;
   if(player.profile){
    name.type='button';name.className='secondary';
    name.onclick=()=>{dialog.close();recognitionUI?.openPublic(player.profile);};
   }else{
    const label=document.createElement('small');label.textContent='Private or unavailable';row.append(name,label);roster.append(row);continue;
   }
   row.append(name);roster.append(row);
  }
 }catch{if(token===matchMenuRequest&&dialog.open&&online===client)roster.textContent='Opponent profiles unavailable.';}
}
function requestRestart(){
 if(championSceneActive){handoff(()=>championsUI?.close());return;}
 if(view==='queue'){leaveQueue();return;}
 if(!activeMatchView()){reset();return;}
 const dialog=$('draftRestartDialog'),leaving=!!online;
 if(dialog.open)return;
 if($('matchMenuDialog').open)$('matchMenuDialog').close();
 $('draftRestartTitle').textContent=leaving?'Leave match?':'Restart match?';
 $('draftRestartBody').textContent=leaving?(view==='draft'?'You will leave this match. Your draft timer continues while this message is open.':'You will leave this match. Online play continues while this message is open.'):'Your current match and draft progress will be lost.';
 $('draftRestartConfirm').textContent=leaving?'Leave match':'Restart match';
 if(mode==='tutorial'){$('draftRestartTitle').textContent='Leave tutorial?';$('draftRestartBody').textContent='Your training progress will be lost. You can replay anytime in Options. Your normal matches are unchanged.';$('draftRestartConfirm').textContent='Leave tutorial';}
 dialog.showModal();
 $('draftRestartCancel').focus();
}
function playAgain(){if(view!=='over')return;const previousMode=mode,previousType=initialTypes[localSeat];reset();mode=previousMode;if(mode==='quick'&&Object.hasOwn(CHASSIS,previousType)){connectQuick(previousType);}else{view='start';render();}$('decision').scrollIntoView?.({block:'start',behavior:'instant'});}
function freshSeed(){if(globalThis.crypto?.getRandomValues){const values=new Uint32Array(1);globalThis.crypto.getRandomValues(values);return values[0]}return (Date.now()^Math.floor(Math.random()*0x100000000))>>>0}
function create(type,seedOverride=null){if(mode==='quick'){connectQuick(type);return;}$('roundSummary').replaceChildren();const seed=mode==='tutorial'?TUTORIAL_SEED:seedOverride??freshSeed(),random=rng(seed),bots=['bruiser','rogue','ranged'];for(let i=mode==='tutorial'?0:bots.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bots[i],bots[j]]=[bots[j],bots[i]]}initialTypes=[type,...bots];match=attachRandom(createMatch(initialTypes,seed));match.localMatchId=String(Date.now())+'-'+seed;draftPool(match);if(mode==='tutorial')prepareTutorialRound(match);view='draft';chosen=null;log('Match seed: '+seed+' · Bot chassis: '+bots.join(', '));log('Match created. First draft precedes combat.');processBots();render()}
function processBots(){while(match.phase==='draft'&&match.draft.order[match.draft.turn]!==0){const index=match.draft.order[match.draft.turn],choice=mode==='tutorial'?tutorialBotPick(match,index):chooseCpuDraft(match,index);if(!choice){skipDraft(match,index);continue;}assign(match,index,choice.card.uid,choice.chassisIndex,choice.passiveSlot,mode==='tutorial'?null:choice);log(match.players[index].name+' drafts '+choice.card.name)}checkpoint();if(match.phase==='combat')startCombat()}
function clearDraftFeedback(){clearTimeout(draftFeedbackTimer);draftFeedbackTimer=null;const el=$('draftFeedback');el.hidden=true;el.textContent='';}
function draftTransfer(card,chassis){
 if(!card||card.kind==='unit'||settings.reducedMotion||document.hidden||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return null;
 const from=Array.from($('choices').children).find(b=>b.className.includes('selected')),to=Array.from($('squad').children).find(b=>b.dataset.draftSlot===String(chassis));
 if(!from||!to)return null;const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();return {x:a.left+a.width/2,y:a.top+a.height/2,dx:b.left+b.width/2-a.left-a.width/2,dy:b.top+b.height/2-a.top-a.height/2};
}
function playDraftTransfer(card,flight){
 if(!flight||!document.body||document.hidden||settings.reducedMotion||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 const glyph=document.createElement('span');glyph.className='draft-transfer-glyph';glyph.setAttribute('aria-hidden','true');applyModuleGlyph(glyph,card.key,card.kind);glyph.style.left=flight.x+'px';glyph.style.top=flight.y+'px';document.body.append(glyph);
 try{const animation=glyph.animate([{transform:'translate(-50%,-50%) scale(.8)',opacity:.85},{transform:'translate('+flight.dx+'px,'+flight.dy+'px) translate(-50%,-50%) scale(1.15)',opacity:1,offset:.8},{transform:'translate('+flight.dx+'px,'+flight.dy+'px) translate(-50%,-50%) scale(1.5)',opacity:0}],{duration:360,easing:'ease-out'});animation.onfinish=()=>glyph.remove();animation.oncancel=()=>glyph.remove();}catch{glyph.remove();}
}
function draftConfirmed(card,flight=null){clearDraftFeedback();playDraftTransfer(card,flight);const el=$('draftFeedback');el.textContent=card?(card.kind==='unit'?'Recruited · ':'Acquired · ')+card.name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,''):'Draft skipped';el.hidden=false;audio.unlock().then(ok=>{if(ok)audio.play('confirm');});draftFeedbackTimer=setTimeout(clearDraftFeedback,1700);draftFeedbackTimer?.unref?.();}
function stageHighlighted(){
 if(view!=='draft'||pendingDraft||online&&onlineState?.turn!==localSeat)return;
 const card=match.draft.pool.find(c=>c.uid===chosen);
 draftAssignment=card?{uid:card.uid,slot:Number($('slot')?.value||0),passiveSlot:Number($('passiveSlot')?.value||0)}:null;
 if(online)online.stageDraft(draftAssignment,onlineState?.revision);
}
function choose(card){if(pendingDraft||chosen===card.uid)return;draftAssignment=null;chosen=card.uid;render();stageHighlighted();if(settings.reducedMotion||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||document.hidden)return;const selected=Array.from($('choices').children).find(b=>b.getAttribute?.('aria-pressed')==='true');try{selected?.animate?.([{transform:'scale(.985)',filter:'brightness(1.18)'},{transform:'scale(1)',filter:'brightness(1)'}],{duration:160,easing:'ease-out'});}catch{}}
async function submitOnlineDraft(card,chassis,passive){const client=online,token={client,chosen},flight=draftTransfer(card,chassis);pendingDraft=token;render();let accepted=false;try{accepted=await (card?client.pick(card.uid,chassis,passive):client.skip());}finally{if(pendingDraft===token&&online===client){pendingDraft=null;if(accepted)draftConfirmed(card,flight);if(view==='draft'){render();if(!accepted&&chosen===token.chosen&&card&&card.kind!=='unit'){const slot=$('slot');if(slot){slot.value=String(chassis);slot.onchange?.();}const utility=$('passiveSlot');if(utility){utility.value=String(passive);utility.onchange?.();}}}}}}
function takePick(){if(!chosen||pendingDraft||view!=='draft'||(online&&onlineState?.turn!==localSeat))return;if(chosen==='skip'){if(online){submitOnlineDraft(null,0,0);return;}skipDraft(match,0);log('You skipped the draft');chosen=null;draftConfirmed(null);processBots();render();return;}const card=match.draft.pool.find(c=>c.uid===chosen);if(!card)return;const chassis=Number($('slot')?.value||0),passive=Number($('passiveSlot')?.value||0);if(online){submitOnlineDraft(card,chassis,passive);return;}const flight=draftTransfer(card,chassis);assign(match,0,card.uid,chassis,passive);match.draft.picks.at(-1).passiveSlot=passive;log('You draft '+card.name);chosen=null;draftConfirmed(card,flight);processBots();render()}
function startCombat(openingCamera=null){profile=combatProfile(true);if(introViewport){openingCamera??=introViewport.camera;clearHostBanner();}cancelFinale();prewarmer.stop();warmKey='';replayDone=false;$('fighterInfo').open=false;inspectPage='stats';advancedOpen=false;inspected=null;portraitCamera.reset(localSeat,settings.reducedMotion,view==='draft'&&(!!openingCamera||!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches),openingCamera);recentCombatEvents=[];effects=[];particles.clear();dotReadouts.clear();healingReadouts.clear();battle=beginCombat(match,{roundLedger:true,combatLog:true});canvas.dataset.combatSpawn=JSON.stringify(battle.units.map(u=>[u.id,u.x,u.y]));previousMotion=null;animationMotion.reset();visualBattle=animationMotion.decorate(battle);finishBuffer.reset(match);defeatTracker.reset();healthTrails.reset(battle);view='fight';last=performance.now();localCombatStart=last+ENTRANCE_MS;acc=0;$('speed').disabled=!!online;if(online)$('speed').value='1';log('Round '+match.round+' begins: '+battle.arena.name);restartFrame();render();draw();const roundBattle=battle;requestAnimationFrame(()=>{if(view==='fight'&&battle===roundBattle){window.scrollTo({top:0,left:0,behavior:'instant'});}})}
function cancelFinale(){cancelAnimationFrame(finaleFrame);finaleFrame=0;finale=null;}
function finishFinale(){
 if(!finale)return;const {result,draft}=finale;cancelFinale();presentResult(result,draft);
}
function startFinale(sequence,result,draft){
 const lastBattle=sequence.frames.at(-1).battle,highFives=profile.qualityFps<=20||sequence.hold<650?new Map():pairGroupCelebrations(lastBattle.units,sequence.winner,(u,side)=>highFiveHandPoint({...u,r:radiusOf(u)},side),lastBattle.arena?.obstacles||[],u=>standees.groupEmotesFor(u),result.round||1);
 stopFrame();replayDone=true;finale={sequence,result,draft,started:performance.now(),lastDraw:-Infinity};
 $('speed').disabled=true;$('round').textContent='Final moments';
 // Keep the live combat slot and backing through the finale. Reframe the camera, not the DOM.
 $('cameraToggle').hidden=true;
 const renderFinale=now=>{
  if(!finale)return;
  const elapsed=now-finale.started,celebration=elapsed>=sequence.duration;
  if(document.hidden||elapsed>=sequence.duration+sequence.hold){finishFinale();return;}
  if(now-finale.lastDraw>=1000/profile.fps-1){
   finale.lastDraw=now;
   const shot=celebration?sequence.frames.at(-1):replayFrame(sequence,elapsed);
   const headroom=standeeActive?ARENA_HEADROOM:0;
   const fitted=(focus,p)=>replayViewportCamera(focus,p,headroom,canvas.width,canvas.height,profile.scale);
   let camera=fitted(sequence.focus,sequence.reducedMotion?0:elapsed/420);
   if(!sequence.reducedMotion&&camera&&celebration&&sequence.celebrate){
    const end=fitted(sequence.winnerFocus,1),p=Math.min(1,(elapsed-sequence.duration)/280),e=p*p*(3-2*p);
    // Interpolate the visible rectangle rather than moving any combat units.
    const zoom=1/((1-e)/camera.zoom+e/end.zoom);
    camera={zoom,left:camera.left+(end.left-camera.left)*e,top:camera.top+(end.top-camera.top)*e};
   }
   $('timer').textContent=shot.battle.time.toFixed(1)+'s';
   if(celebration){const name=match.players[sequence.winner]?.name||'Winner';$('round').textContent=sequence.winner===localSeat?'You win the round':name+' wins';}
   standees.setAppearanceSeed(match?.seed);
   drawArena({ctx,profile,standeeActive,standees,battle:shot.battle,COLORS,localSeat,inspected:null,settings,camera,appearance:appearanceFor,healthTrails:shot.healthTrails,defeats:shot.effects,defeatTime:shot.battle.time+(celebration?(elapsed-sequence.duration)/1000:0),
    celebration:celebration&&sequence.celebrate?{winner:sequence.winner,elapsed:elapsed-sequence.duration,hold:sequence.hold,matchFinal:sequence.matchFinal,round:result.round,highFives}:null,
    drawMovementEffects:()=>{if(!celebration)drawMovementEffects({battle:shot.battle,ctx,effects:shot.effects,standeeActive,standees,COLORS,cosmetics:cosmeticFor,animate:profile.qualityFps>20});},
    drawEffects:()=>{if(celebration)return;if(shot.particles.length&&!particleGPU.draw(ctx,shot.particles,profile.scale,headroom))drawParticles2D(ctx,shot.particles);drawCombatEffects({battle:shot.battle,ctx,effects:shot.effects,standeeActive,standees,COLORS,appearance:appearanceFor,cosmetics:cosmeticFor,animate:profile.qualityFps>20});}
   });
  }
  finaleFrame=requestAnimationFrame(renderFinale);
 };
 finaleFrame=requestAnimationFrame(renderFinale);
}
function endCombat(){
 completedDraft=match.draft;combatLogUI.remember(battle);const result=completeCombat(match,battle);showResult(result,completedDraft);
}
function showResult(result,draft){
 if(finale||((view==='over'||view==='results')&&lastResult?.round===result.round))return;
 if(view==='fight'&&!document.hidden){
  // Leave at least 400ms of the server's results window for the next phase.
  const budget=online&&onlineState?.phase==='results'?Math.max(0,onlineState.deadline-estimatedServerTime()-400):Infinity;
  const sequence=finishBuffer.read(result,{matchFinal:match.phase==='finished',reducedMotion:settings.reducedMotion,budget});
  if(sequence){startFinale(sequence,result,draft);return;}
 }
 presentResult(result,draft);
}
function presentResult(result,draft){
 completedDraft=draft;if(!draftArchive.some(d=>d.originalPool[0]?.uid===draft.originalPool[0]?.uid))draftArchive.push(JSON.parse(JSON.stringify(draft)));lastResult=result;
 if(mode!=='tutorial'&&(match.phase==='finished'||match.players[localSeat]?.hp<=0)){const fit=onlineState?.outfits?.[localSeat]||localOutfit||defaultArmoryProfile();saveMenuSquad(menuStorage,match.players[localSeat]?.squad,fit);}
 view=match.phase==='finished'?'over':'results';$('speed').disabled=true;if(!online&&mode==='solo'){if(view==='over'){recordSolo(match);clearSolo();}else checkpoint();}
 renderRoundResults({$,result,match,localSeat,COLORS,view,log,reset,playAgain});
 if(view==='over'&&online&&match.players[localSeat]?.hp>0){const b=document.createElement('button');b.type='button';b.className='secondary champion-victory-action';b.textContent='Nominate for Champions Day';b.onclick=()=>{reset();handoff(()=>championsUI?.open({victory:true}),false);};$('matchActions').querySelector('.match-actions')?.append(b);}
 if(mode==='tutorial'){const recap=document.createElement('div');recap.className='tutorial-recap';const title=document.createElement('strong');title.textContent=result.round>=TUTORIAL_ROUNDS?'Tutorial complete':'Lesson '+result.round+'/'+TUTORIAL_ROUNDS+' · '+tutorialLesson(result.round).title;const note=document.createElement('p');note.textContent=tutorialResult(result,draft,match);recap.append(title,note);$('results').append(recap);}
 render();
 if(view==='over')$('resultsPanel').scrollIntoView?.({block:'start',behavior:'instant'});
 else if(view==='results')requestAnimationFrame(()=>{if(view==='results'&&lastResult===result)globalThis.window?.scrollTo?.({top:0,left:0,behavior:'instant'});});
 draw();
}
function next(){if(online||view!=='results')return;if(mode==='tutorial'&&lastResult.round>=TUTORIAL_ROUNDS){reset();return;}if(mode==='tutorial')prepareTutorialRound(match);view='draft';chosen=null;processBots();render()}
function showDraftDetails(title,body){const dialog=$('draftInfoDialog');$('draftInfoTitle').textContent=title;$('draftInfoBody').textContent=body;if(!dialog.open)dialog.showModal();}
let draftScrollKey=null;
function alignNewDraft(){
 const key=view==='draft'&&match?String(match.seed)+':'+match.round:null;
 if(key===draftScrollKey)return;
 draftScrollKey=key;
 if(key===null)return;
 requestAnimationFrame(()=>{
  if(view!=='draft'||draftScrollKey!==key)return;
  const hud=$('gameHud'),decision=$('decision');
  const height=window.visualViewport?.height||window.innerHeight;
  // Keep the HUD and clocks in view when possible, but prioritize the whole
  // pick panel on shorter screens. Never anchor to the inactive arena.
  const fits=decision.getBoundingClientRect().bottom-hud.getBoundingClientRect().top<=height-4;
  const anchor=fits?hud:decision;
  anchor.scrollIntoView?.({block:'start',inline:'nearest',behavior:'instant'});
 });
}
// Rotation can change the fitting anchor, but ordinary card selections and
// polling updates must not repeatedly reposition the viewport.
globalThis.matchMedia?.('(orientation: landscape)')?.addEventListener?.('change',()=>{
 if(view==='draft'){draftScrollKey=null;alignNewDraft();}
 else if(view==='fight')requestAnimationFrame(()=>{if(view==='fight')window.scrollTo({top:0,left:0,behavior:'instant'});});
});
// Remeasure the shared board on physical viewport changes.
let boardResizeFrame=0;
globalThis.addEventListener?.('resize',()=>{if(championSceneActive){draw();return;}if(!introBoard())return;introViewport.target=null;introViewport.from=null;if(view!=='draft'||boardResizeFrame)return;boardResizeFrame=requestAnimationFrame(()=>{boardResizeFrame=0;if(view==='draft'&&introBoard())draw();});});
function syncResultHeading(){
 const headline=$('resultHeadline'),parent=view==='results'?$('arenaHeading'):$('resultsPanel');
 if(headline.parentElement!==parent){if(view==='results')parent.append(headline);else parent.prepend(headline);}
 if(view==='results'){
  const scene=confirmedResultScene(battle,lastResult);
  $('layout').dataset.resultScene=scene.confirmed?'confirmed':'unavailable';
  $('arena').setAttribute('aria-label',scene.confirmed?'Final battlefield for this round':'Arena scenery; final battlefield unavailable');
 }else{
  $('layout').dataset.resultScene='';
  $('arena').setAttribute('aria-label',view==='draft'?'Squad preparation courtyard':'Autobattler combat arena');
 }
}
const championScene={get playing(){return !!championPreview&&!!menuDemo?.playing;},draw(alpha=1,summon=null){if(championPreview)menuDemo.draw(alpha,summon);else drawChampionStable(summon);},frame(now){if(championPreview)menuDemo.frame(now);},refresh(){if(championPreview)menuDemo.refresh();else drawChampionStable();}};
function currentMenuScene(){return armoryScene|| (championSceneActive?championScene:codexPlayer?.active?codexPlayer:menuDemo);}
function handoffPose(progress,direction){return sceneSummonPose(progress,direction,{saver:profile.qualityFps<=20});}
function drawHandoff(progress){const h=sceneHandoff;if(!h)return;canvas.dataset.sceneSummon=h.direction;canvas.dataset.sceneSummonProgress=String(progress);currentMenuScene()?.draw(1,handoffPose(progress,h.direction));}
function finishHandoff(){sceneHandoff=null;delete canvas.dataset.sceneSummon;delete canvas.dataset.sceneSummonProgress;}
function startArrival(duration=MENU_HANDOFF_MS){
 if(settings.reducedMotion||!document.querySelector||document.hidden||view!=='mode')return;
 sceneHandoff={direction:'in',started:performance.now(),duration};drawHandoff(0);restartFrame();
}
function handoff(action,arrive=true,timing={}){
 if(view!=='mode'||sceneHandoff?.direction==='out')return;
 if(settings.reducedMotion||!document.querySelector||document.hidden||!currentMenuScene()){action();return;}
 stopFrame();sceneHandoff={direction:'out',started:performance.now(),action,arrive,duration:timing.out??MENU_HANDOFF_MS,arrivalDuration:timing.in??MENU_HANDOFF_MS};drawHandoff(0);restartFrame();
}
function updateHandoff(now){
 const h=sceneHandoff,progress=Math.min(1,Math.max(0,(now-h.started)/h.duration));drawHandoff(progress);
 if(progress<1){scheduleFrame();return;}
 finishHandoff();
 if(h.direction==='out'){h.action();if(h.arrive)startArrival(h.arrivalDuration);}
 else{currentMenuScene()?.refresh();restartFrame();}
}
function openChampionScene(){
 if(view!=='mode'||championSceneActive)return;const panel=$('championsPanel');championFocus=document.activeElement;menuDemo.suspend();stopFrame();championSceneActive=true;championPreview=null;championFighter=0;championArriving=true;panel.hidden=false;$('championsGuideDetails').open=false;$('championsEmptyGuide').hidden=true;$('championsViewportGuide').hidden=false;$('layout').dataset.championStable='true';for(const child of $('decision').children)if(child!==panel)child.inert=true;$('championsClose').focus({preventScroll:true});syncWake();draw();
}
function closeChampionScene(resume=true){if(!championSceneActive)return;stopFrame();championSceneActive=false;championArriving=false;championPreview=null;menuDemo.endPreview();delete canvas.dataset.championPreview;$('championsPanel').hidden=true;$('championsViewportGuide').hidden=true;delete $('layout').dataset.championStable;for(const child of $('decision').children)child.inert=false;if(resume){menuDemo.resume();syncWake();championFocus?.focus?.({preventScroll:true});}championFocus=null;}
let liveStandingsFocus=null,returnToLiveStandings=false;
function liveStandingsOpen(){return $('layout')?.dataset.championStandings==='true';}
function openLiveStandings(){
 if(view!=='mode'||liveStandingsOpen()||!menuDemo?.championsActive)return;
 const panel=$('championsStandingsPanel'),dock=$('championsTelemetryPanel'),mount=$('menuArena');if(!panel||!dock||!mount)return;
 liveStandingsFocus=document.activeElement;
 mount.append(panel);panel.hidden=false;dock.hidden=false;$('layout').dataset.championStandings='true';$('layout').dataset.standingsExpanded='true';
 for(const child of $('decision').children)if(child!==dock)child.inert=true;
 $('championsToggleStandings').setAttribute('aria-pressed','true');
 if(!menuDemo.openChampionsStandings()){closeLiveStandings();return;}
 $('championsTelemetryBack').focus({preventScroll:true});
}
function closeLiveStandings(restoreFocus=true){
 if(!liveStandingsOpen())return;
 $('championsStandingsPanel').hidden=true;$('championsTelemetryPanel').hidden=true;delete $('layout').dataset.championStandings;delete $('layout').dataset.standingsExpanded;
 for(const child of $('decision').children)child.inert=false;
 if(restoreFocus)liveStandingsFocus?.focus?.({preventScroll:true});
 liveStandingsFocus=null;
}
function openCodex(){
 const panel=$('codexPanel');if(view!=='mode'||codexPlayer?.active||!panel?.querySelector)return;
 codexFocus=document.activeElement;menuDemo.suspend();stopFrame();
 panel.hidden=false;$('layout').dataset.codex='true';
 for(const child of $('decision').children)if(child!==panel)child.inert=true;
 codexPlayer=createGlossaryPlayer({root:panel,canvas,sharedStandees:standees,graphics:settings,external:true,particleGPU,onPlaybackChange:restartFrame});
 codexPlayer.start({hostArrival:!settings.reducedMotion&&!document.hidden});$('codexClose').focus({preventScroll:true});syncWake();restartFrame();
}
function closeCodex(resume=true){
 if(!codexPlayer?.active)return;
 stopFrame();codexPlayer.stop();codexPlayer=null;$('codexPanel').hidden=true;delete $('layout').dataset.codex;
 for(const child of $('decision').children)child.inert=false;
 if(resume){menuDemo.resume();syncWake();codexFocus?.focus?.({preventScroll:true});}
 codexFocus=null;
}
function syncMenuViewport(){
 const mount=$('menuArena'),surface=$('arenaSurface'),inMenu=menuViewport();
 const parent=inMenu?mount:surface;
 if(canvas.parentElement!==parent){parent.prepend(canvas);portraitCamera.invalidate();}
 mount.hidden=!inMenu;canvas.setAttribute('aria-hidden',String(inMenu));
}
function syncDraftStage(){
 const stage=$('arenaStage'),dock=$('draftScene'),panel=$('battlePanel');
 dock.hidden=view!=='draft'||introBoard();
 const parent=introBoard()?$('decision'):view==='draft'?dock:panel;
 if(stage.parentElement!==parent){
  if(introBoard())parent.prepend(stage);else if(view==='draft')parent.append(stage);else if($('portraitFighters').parentElement===parent)parent.insertBefore(stage,$('portraitFighters'));else parent.append(stage);
  portraitCamera.invalidate();
 }
}
function currentDraftScout(){if(!introBoard()||view!=='draft')return localSeat;const seats=draftScoutOrder(match,localSeat);if(!seats.includes(introViewport.scoutSeat))introViewport.scoutSeat=localSeat;return introViewport.scoutSeat;}
function renderDraftSquad(){const scoutSeat=currentDraftScout();renderSquadView({$,match,localSeat,COLORS,view,showDetails:showDraftDetails,selectFighter,inspected,chosen,pending:!!pendingDraft,scoutSeat,onScout:view==='draft'&&introBoard()?cycleDraftScout:null});}
function cycleDraftScout(){if(view!=='draft'||!introBoard())return;introViewport.scoutSeat=nextDraftScoutSeat(match,localSeat,currentDraftScout());renderDraftSquad();draw();$('squad').querySelector?.('.draft-scout')?.focus?.({preventScroll:true});}
function render(){
 maybeShowTelemetryNotice();
 performanceTelemetry.setScene(menuViewport()?'menu':mode,['fight','intro'].includes(view));
 // Both modes share the first-draft court; Solo skips the timed opening.
 if(view==='draft'&&match&&mode!=='tutorial'&&!introViewport){introNames=match.players.map(p=>p.name);startIntroViewport();}
 const openingDraftReveal=view==='draft'&&audioPhase!==view&&introBoard();const returningToMenu=view==='mode'&&(audioPhase==='start'||audioPhase==='over'||audioPhase==='results'||audioPhase==='fight');if(view!=='mode'){returnToLiveStandings=false;if(liveStandingsOpen())closeLiveStandings(false);}if(view!=='mode'&&sceneHandoff)finishHandoff();if(view!=='mode'&&(armoryScene||armoryPrepared))closeArmory(false);if(view!=='mode'&&codexPlayer?.active)closeCodex(false);if(view!=='mode'&&championSceneActive){championsUI?.dismiss();closeChampionScene(false);}if(view!=='draft'&&$('draftInfoDialog').open)$('draftInfoDialog').close();if(view!=='draft'&&$('tutorialBriefing').open)$('tutorialBriefing').close();if((!activeMatchView()||audioPhase!==view)&&$('draftRestartDialog').open)$('draftRestartDialog').close();if(!activeMatchView()&&$('matchMenuDialog').open)$('matchMenuDialog').close();if(audioPhase!==view){if(audioPhase==='fight')audio.stop('combat');if(view==='fight')audio.play('start');else if((view==='results'||view==='over')&&audioPhase==='fight')audio.play('finish');audioPhase=view;}syncAnalytics();$('layout').setAttribute('data-phase',view);$('layout').dataset.introBoard=String(introBoard());$('matchMenu').hidden=!activeMatchView();$('restart').hidden=activeMatchView()||view==='queue';syncMenuViewport();syncCombatTray();syncEventTray();$('draftFeedback').setAttribute('data-static',String(settings.reducedMotion));$('battlePanel').hidden=view==='draft';syncDraftStage();syncResultHeading();$('seedInfo').textContent=match?'Seed: '+match.seed+' · Starting fighters: '+initialTypes.join(', '):'Start a match to see reproducibility data.';$('exportMatch').disabled=!match;const root=$('choices');root.replaceChildren();const selection=$('draftSelection');selection.replaceChildren();selection.hidden=true;$('round').textContent='Round '+(view==='results'&&lastResult?lastResult.round:match?.round||1);const phase=$('phaseTitle'),info=$('phaseInfo'),status=$('status'),advance=$('advance');advance.style.display='none';advance.disabled=true;const skip=$('skipDraft');skip.style.display='none';skip.disabled=true;
 if(view==='mode'){status.textContent='Choose mode';phase.textContent='Play';info.textContent='Choose how to play.';const solo=button('Solo','Instant · 3 bots',()=>handoff(()=>{mode='solo';view='start';render()},false)),quick=button('Quick Play','Players & AI opponents',()=>connectQuick(queueChassis)),ranked=button('Champions Arena','Your winning squads',()=>{if(menuDemo?.championsActive)openLiveStandings();else handoff(()=>championsUI?.open(),false);}),armory=button('Armory','Customize fighters and arenas',()=>openArmory()),guide=button('Codex','Explore modules and live examples',()=>handoff(openCodex)),options=button('Options','Graphics, sound, accounts, history and privacy',()=>{view='options';render();historyUI?.refreshLocal();if($('historyPanel').open)historyUI?.refreshOnline();if($('accountPanel').open)accountUI?.refresh()});for(const [key,b] of [['solo',solo],['quick',quick],['ranked',ranked],['armory',armory],['guide',guide],['options',options]]){b.classList.add('mode-choice');b.setAttribute('data-art',key);root.append(b);}syncChampionsButton();}
 if(view==='options'){status.textContent='Options';phase.textContent='Options';info.textContent='Manage device settings, saved matches and optional data sharing.';if(typeof location!=='undefined'&&new URLSearchParams(location.search).has('assetQA')){const lab=button('Dungeon Lab','Developer diagnostic scene',()=>openSideScene('dungeon'));lab.classList.add('secondary');root.append(lab);}}
 if(view==='queue'){
  status.textContent='Quick Play';phase.textContent='Quick Play';info.textContent=connectionMessage||'Joining the queue…';
  const chassis=document.createElement('div');chassis.id='queueChassis';chassis.setAttribute('role','group');chassis.setAttribute('aria-label','Starting chassis');
  for(const [id,c] of Object.entries(CHASSIS)){
   const choice=button(c.name,'',async()=>{const client=online;if(!client||client.pendingPick||client.failure||onlineState?.status!=='queued'||queueChassis===id)return;for(const item of chassis.children)item.disabled=true;const vote=$('queueReady');if(vote)vote.disabled=true;await client.setReady(false,id);if(online===client&&view==='queue')updateOnlineClock();});
   choice.classList.add('mode-choice','chassis-choice','queue-chassis-choice');choice.dataset.chassis=id;choice.setAttribute('data-art',id);choice.setAttribute('aria-pressed',String(queueChassis===id));choice.disabled=true;chassis.append(choice);
  }
  const stats=document.createElement('p');stats.id='queueChassisStats';stats.setAttribute('aria-live','polite');stats.textContent=queueStats(queueChassis);
  const actions=document.createElement('div');actions.className='queue-actions';
  const ready=button('Ready','Start early when all are ready.',async()=>{const c=online;if(!c||c.pendingPick||c.failure||onlineState?.status!=='queued')return;const vote=!onlineState.ready;ready.disabled=true;for(const item of chassis.children)item.disabled=true;await c.setReady(vote);if(online===c&&view==='queue')updateOnlineClock();});
  ready.id='queueReady';ready.classList.add('mode-choice');ready.disabled=true;ready.setAttribute('aria-pressed','false');
  const leave=button('Leave queue','',()=>leaveQueue());leave.id='queueLeave';leave.classList.add('mode-choice');actions.append(ready,leave);root.append(chassis,stats,actions);
 }
 if(view==='intro'){status.textContent='Entering arena';phase.textContent='Entering arena';info.textContent='The first draft begins shortly.';}
 if(view==='start'){status.textContent='Choose a chassis';phase.textContent='Choose your starting chassis';info.textContent=(mode==='quick'?'Choose your fighter before entering Quick Play. Up to two minutes to find players. ':'Choose a fighter, then draft one upgrade each round. ')+(connectionMessage||'Combat is automatic.');if(mode==='tutorial')info.textContent='Training · four directed rounds. Choose any chassis. Your squad and match HP carry over; rival builds change between exercises. Draft to shape how your fighters act.';for(const [id,c] of Object.entries(CHASSIS)){const b=button(c.name,c.desc+' · HP '+c.hp+' · Damage '+c.damage,()=>create(id));b.setAttribute('data-art',id);b.classList.add('chassis-choice');root.append(b)}}
 renderDraftView({view,completedDraft,match,status,phase,info,online,onlineState,localSeat,root,button,choose,chosen,COLORS,advance,skip,selection,pending:!!pendingDraft,showDetails:showDraftDetails});
 if(mode==='tutorial'&&view==='draft'){const lesson=tutorialLesson(match.round);phase.textContent='Training '+match.round+'/'+TUTORIAL_ROUNDS+' · '+lesson.title;const note=document.createElement('span');note.className='tutorial-prompt';const objective=document.createElement('span');objective.textContent=lesson.draft;const briefing=document.createElement('button');briefing.type='button';briefing.className='secondary tutorial-briefing-button';briefing.textContent='Briefing';briefing.setAttribute('aria-haspopup','dialog');briefing.onclick=showTutorialBriefing;note.append(objective,briefing);info.prepend(note);if(tutorialBriefedRound!==match.round)showTutorialBriefing();}
 if(view==='draft'&&draftAssignment?.uid===chosen){const slot=$('slot');if(slot&&Array.from(slot.options).some(o=>o.value===String(draftAssignment.slot))){slot.value=String(draftAssignment.slot);slot.onchange?.();}const utility=$('passiveSlot');if(utility&&Array.from(utility.options).some(o=>o.value===String(draftAssignment.passiveSlot))){utility.value=String(draftAssignment.passiveSlot);utility.onchange?.();}}
 if(view==='fight'){status.textContent='Combat running';phase.textContent='Combat in progress';info.textContent='Round picks'}
 if(view==='results'){status.textContent='Round complete';phase.textContent='Round '+lastResult.round+' complete';info.textContent='';if(!online){advance.style.display='';advance.disabled=false;advance.textContent=mode==='tutorial'&&lastResult.round>=TUTORIAL_ROUNDS?'Finish tutorial':'Next draft'}else info.textContent='Next draft starts automatically.'}
 if(view==='over'){status.textContent='Match complete';phase.textContent='Match complete';info.textContent=match.players.find(p=>p.hp>0)?.name+' wins the match!'}
 $('restart').textContent=view==='queue'?'Leave queue':online?'Leave match':(view==='start'||view==='options')?'Back':'Restart match';renderDraftSquad();renderOpponentBuilds({root:$('draftOpponents'),view,match,localSeat,COLORS,showDetails:showDraftDetails});renderStandings();renderDraftHistory();renderInspector();if(view==='draft'){const slot=$('slot');if(!selection.hidden&&Array.from(selection.children).includes(slot)){const prior=slot.onchange;slot.onchange=()=>{prior?.();stageHighlighted();draw();};}const utility=$('passiveSlot');if(!selection.hidden&&utility&&Array.from(selection.children).includes(utility)){const prior=utility.onchange;utility.onchange=()=>{prior?.();stageHighlighted();};}draw();}menuDemo?.sync(menuViewport());if(returningToMenu)startArrival();recognitionUI?.sync(view,view==='over'&&online?onlineState?.completedMatchId:null);if(view==='options'){const r=readMenuRun(menuStorage).record;$('menuSurvivalRecord').textContent=r.seconds?'Courtyard best · '+Math.floor(r.seconds/60)+'m '+r.seconds%60+'s · '+r.kills+' challengers defeated (best)':'Courtyard survival records appear here after watching your squad.';}prepareGraphics();alignNewDraft();phaseTransitions.sync(menuViewport()||introBoard()?'mode':view,view==='results'||view==='over'?lastResult?.round:match?.round,{reducedMotion:settings.reducedMotion,systemReducedMotion:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,hidden:document.hidden});if(openingDraftReveal)phaseTransitions.revealDraftBoard({reducedMotion:settings.reducedMotion,hidden:document.hidden});}
function selectFighter(owner,slot){if(view==='fight')portraitCamera.select(owner,slot);$('fighterInfo').open=true;inspected={owner,slot};for(const row of $('squad').children){if(row.dataset.squadSlot!==undefined)row.setAttribute('aria-pressed',String(owner===localSeat&&Number(row.dataset.squadSlot)===slot));}renderInspector();draw()}
let inspectPage='stats',recentCombatEvents=[];
const combatLogUI=createCombatLogView({$,renderEvents:refreshCombatEvents,request:path=>new QuickClient().request(path,'GET',undefined,null)});
$('reviewCombatLog').onclick=()=>combatLogUI.open();$('reviewCombatLogAdvanced').onclick=()=>combatLogUI.open();
function clearFighter(){inspected=null;$('fighterInfo').open=false;for(const row of $('squad').children){if(row.dataset.squadSlot!==undefined)row.setAttribute('aria-pressed','false');}renderInspector();draw();}
function renderInspector(){
 if(view==='fight'&&!combatTrayOpen)return;
 renderPortraitFighters({root:$('portraitFighters'),match,view,inspected,battle,localSeat,COLORS,selectFighter,clearFighter,events:recentCombatEvents});
 renderInspectorView({$,match,inspected,view,battle,advancedOpen,onAdvancedOpen:value=>{advancedOpen=value;},selectFighter,COLORS,localSeat,page:inspectPage,onPageChange:page=>{inspectPage=page;for(const node of $('inspector').querySelectorAll?.('[data-inspect-page]')||[]){const selected=node.dataset.inspectPage===page;if(node.tagName==='BUTTON')node.setAttribute('aria-pressed',String(selected));else node.hidden=!selected;}}});
}
canvas.addEventListener('click',event=>{
 if(sceneHost?.active)return;
 if(championSceneActive){if(sceneHandoff)return;if(championPreview){const point=arenaPoint(canvas.getBoundingClientRect(),event.clientX,event.clientY,standeeActive?ARENA_HEADROOM:0),slot=menuDemo.selectPreviewFighter(point.x,point.y);if(slot!==null)championsUI?.selectFighter(slot);}return;}if(menuViewport()){if(!armoryBusy()&&!codexPlayer?.active&&!sceneHandoff){const point=arenaPoint(canvas.getBoundingClientRect(),event.clientX,event.clientY,standeeActive?ARENA_HEADROOM:0);menuDemo?.tap(point.x,point.y);}return;}
 if(!match||finale)return;
 if(view==='draft'){
  if(currentDraftScout()!==localSeat)return;
  const slot=$('slot'),row=$('squad').children;
  const bounds=canvas.getBoundingClientRect(),prepared=introBoard()&&introViewport.camera,point=prepared?{x:prepared.left+(event.clientX-bounds.left)*prepared.width/bounds.width,y:prepared.top+(event.clientY-bounds.top)*prepared.height/bounds.height}:draftScenePoint(bounds,event.clientX,event.clientY);
  const closest=(prepared?openingFormationForMatch().units.filter(u=>u.owner===localSeat):draftTableau(match,localSeat).units).find(u=>Math.hypot(u.x-point.x,u.y-point.y)<=radiusOf(u)+30);
  if(closest){const button=Array.from(row).find(n=>n.dataset.draftSlot===String(closest.id%100)&&n.dataset.selectable==='true');button?.onclick?.();}
  return;
 }
 if(!battle)return;
 if(finale||view==='results'&&!confirmedResultScene(battle,lastResult).confirmed)return;const bounds=canvas.getBoundingClientRect();const {x,y}=portraitCamera.point(bounds,event.clientX,event.clientY)||arenaPoint(bounds,event.clientX,event.clientY,standeeActive?ARENA_HEADROOM:0);
 let closest=null,d=Infinity;
 for(const u of battle.units){const r=radiusOf(u)+13,dist=Math.hypot(u.x-x,u.y-y);if(dist<=r&&dist<d){closest=u;d=dist}}
 if(closest&&closest.summonedBy==null&&match?.players[closest.owner])selectFighter(closest.owner,closest.id%100);
});
function renderDraftHistory(){drawDraftHistory({$,view,completedDraft,match,COLORS});}
function renderStandings(){
 const panel=$('standings').parentElement,stage=$('arenaSurface'),layout=$('layout');
 // One semantic standings view: mount over the arena only during combat.
 if(view==='fight'){if(panel.parentElement!==stage)stage.prepend(panel);}
 else if(panel.parentElement!==layout)layout.insertBefore(panel,$('decision'));
 drawStandings({$,match,COLORS,online,updateOnlineClock});
}
// Damage and impact animations are generated by authoritative combat events.
// Live projectiles are rendered directly from the engine, never faked as hitscan.
function collectEffects(flush=false){
 if(!battle)return;
 const now=battle.time;
 effects=effects.filter(e=>e.kind!=='defeat'||now-e.born<e.duration);
 const defeated=defeatTracker.sync(battle);effects.push(...defeated);
 standees.setAppearanceSeed(match?.seed);particles.sync(visualBattle||battle,profile,{battleIdentity:battle,appearance:appearanceFor,cosmetics:cosmeticFor,reducedMotion:settings.reducedMotion,standeeActive,animate:!settings.reducedMotion&&profile.qualityFps>20,resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
 if(!document.hidden&&Number($('speed').value||1)===1&&(!online||Math.floor((estimatedServerTime()-onlineState.startedAt)/(STEP*1000))-battle.tick<=3))audio.events(battle.visualEvents);
 for(const e of battle.visualEvents||[]){
  if(!profile.damageNumbers&&(e.kind==='dotDamage'||e.kind==='damage'))continue;
  if(!profile.afterimages&&e.kind==='mobility')continue;
  if(profile.qualityFps===20&&e.kind==='wallImpact')continue;
  if(e.kind==='dotDamage'){
   // Gather fractional ticks per victim into readable, infrequent totals.
   const previous=dotReadouts.get(e.targetId);
   const entry=previous||{value:0,x:e.x,y:e.y,owner:e.owner,lastShown:now};
   entry.value+=e.value;entry.x=e.x;entry.y=e.y;
   dotReadouts.set(e.targetId,entry);
  }else if(e.kind==='moduleCue'){
   // DoT absorption can occur every tick; retain a single visible ripple per target.
   if(e.cue==='shieldAbsorb'&&effects.some(v=>v.kind==='moduleCue'&&v.targetId===e.targetId&&v.cue==='shieldAbsorb'&&now-v.born<.15))continue;
   const cue=visualCue(e,now,{...profile,reducedMotion:settings.reducedMotion});if(cue)effects.push(cue);
  }else if(e.kind!=='heal'){const cue=visualCue(e,now,{...profile,reducedMotion:settings.reducedMotion});if(cue)effects.push(cue);}
 }
 for(const [id,entry] of dotReadouts){
  if(now-entry.lastShown<.4)continue;
  if(entry.value>0){
   effects.push({kind:'damage',dot:true,targetId:id,x:entry.x,y:entry.y,
    value:entry.value,owner:entry.owner,born:now,duration:1.1});
  }
  dotReadouts.delete(id);
 }
 effects.push(...healingReadouts.collect(battle,{enabled:profile.damageNumbers,flush}));
 if(effects.length>profile.effectLimit){const defeats=effects.filter(e=>e.kind==='defeat');effects=[...effects.filter(e=>e.kind!=='defeat').slice(-Math.max(1,profile.effectLimit-defeats.length)),...defeats];}
}
function drawEffects(renderBattle=battle){if(battle&&view==='fight'&&particles.active.length){if(!particleGPU.draw(ctx,particles.active,profile.scale,standeeActive?ARENA_HEADROOM:0))drawParticles2D(ctx,particles.active);}effects=drawCombatEffects({battle:renderBattle,ctx,effects,standeeActive,standees,COLORS,appearance:appearanceFor,cosmetics:cosmeticFor,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20});}
function drawMovement(renderBattle=battle){drawMovementEffects({battle:renderBattle,ctx,effects,standeeActive,standees,COLORS,cosmetics:cosmeticFor,animate:!settings.reducedMotion&&profile.qualityFps>20});}
function syncPortraitCamera(renderBattle,enabled,externalBacking=false){const entrance=enabled?entranceElapsed():null;return portraitCamera.update({enabled,battle:renderBattle,localSeat,headroom:standeeActive?ARENA_HEADROOM:0,scale:profile.scale,reducedMotion:settings.reducedMotion,colors:COLORS,now:performance.now(),externalBacking,entryProgress:entrance===null?null:Math.min(1,entrance/950)});}
// Presentation-only opening tableau: all four initial fighters, no RNG or simulation.
function startIntroViewport(){
 const rect=canvas.getBoundingClientRect();
 introViewport={from:rect.width>0&&rect.height>0?{left:rect.left,top:rect.top,width:rect.width,height:rect.height}:null,target:null,geometryKey:null,startedAt:null};
}
// Anchor the presentation clock once to the authoritative intro timestamp.
// Polling can change the network clock estimate, but must not rewind a sweep.
function openingElapsed(now=performance.now()){
 if(introViewport.startedAt===null)introViewport.startedAt=now-Math.max(0,estimatedServerTime()-(onlineState.openingAt??onlineState.serverNow));
 return Math.max(0,Math.min(MATCH_INTRO_MS,now-introViewport.startedAt));
}
function updateIntroViewport(elapsed,reduced,headroom,preparation=false){
 if(!introViewport)startIntroViewport();
 const surface=$('arenaSurface'),board=$('decision');
 if(!introViewport.target||preparation){
  const bounds=board.getBoundingClientRect();
  introViewport.target={left:bounds.left+board.clientLeft,top:bounds.top+board.clientTop,width:Math.max(1,board.clientWidth),height:Math.max(1,board.clientHeight)};
 }
 const target=introViewport.target,staticBoard=preparation||reduced;
 const t=staticBoard?1:Math.max(0,Math.min(1,(elapsed-INTRO_BANNER_MS)/(4*INTRO_ACTOR_MS)));
 const v=openingViewportGeometry(introViewport.from,target,t,staticBoard);
 const key=JSON.stringify([v.surface,profile.scale,headroom]);
 if(introViewport.geometryKey!==key){
  for(const k of ['left','top','width','height'])surface.style.setProperty('--intro-'+k,v.surface[k]+'px');
  introViewport.geometryKey=key;
 }
 const dims=portraitBacking(v.surface.width/v.surface.height,profile.scale,headroom);
 resizeBacking(canvas,dims.width,dims.height);
 const clip=v.clip.map(n=>n.toFixed(3)+'px').join(' ');
 if(clip!==introViewport.clip){surface.style.setProperty('--intro-clip','inset('+clip+' round 5px)');introViewport.clip=clip;}
 if(!preparation&&elapsed<=INTRO_BANNER_MS){
  const banner=$('arenaHostBanner');
  banner.style.setProperty('--host-left',(v.rect.left-v.surface.left)+'px');
  banner.style.setProperty('--host-width',v.rect.width+'px');
  banner.style.setProperty('--host-top',(v.rect.top-v.surface.top+v.rect.height/2)+'px');
 }
 canvas.dataset.openingVisibleRect=JSON.stringify([v.rect.left,v.rect.top,v.rect.width,v.rect.height]);
 return {...v,backingWidth:canvas.width*v.rect.width/v.surface.width};
}
function openingFormationForMatch(){
 const roster=JSON.stringify([match.round,match.players.map(p=>[p.hp,p.squad])]);
 if(introViewport.formationMatch!==match||introViewport.formationRoster!==roster){introViewport.formationMatch=match;introViewport.formationRoster=roster;introViewport.formation=openingFormation(match);}
 return introViewport.formation;
}
function drawOpeningArena(elapsed=openingElapsed(),viewport=null){
 if(!match||!onlineState||document.hidden)return;
 const headroom=standeeActive?ARENA_HEADROOM:0;
 standees.setAppearanceSeed(match.seed);
 const reduced=settings.reducedMotion;
 viewport??=updateIntroViewport(elapsed,reduced,headroom);
 const {frame,scene,camera,summons}=openingScene(match,localSeat,elapsed,{reduced,headroom,aspect:viewport.aspect,boardAspect:viewport.boardAspect,backingWidth:viewport.backingWidth,scale:profile.scale,saver:profile.qualityFps<=20,formation:openingFormationForMatch(),emoteFor:u=>standees.emoteFor(u,'entrance',match.round,0)});
 const banner=$('arenaHostBanner');banner.hidden=frame.banner<=0&&elapsed>0;banner.style.opacity=String(frame.banner);
 canvas.dataset.openingProgress=String(elapsed);canvas.dataset.openingSeat=String(frame.seat);canvas.dataset.openingIndex=String(frame.index);canvas.dataset.openingSummoned=String(scene.units.length);canvas.dataset.openingCamera=JSON.stringify([camera.left,camera.top,camera.width,camera.height]);canvas.dataset.openingMotion=reduced?'reduced':'full';canvas.dataset.openingPositions=JSON.stringify(scene.units.map(u=>[u.id,u.x,u.y]));introViewport.camera=camera;delete canvas.dataset.openingEmote;
 const surfaceCamera=openingSurfaceCamera(camera,viewport);
 drawArena({ctx,profile,standeeActive,standees,battle:scene,COLORS,localSeat,inspected:null,settings:{...settings,reducedMotion:reduced},camera:surfaceCamera,unitSummons:summons,showLabels:false,localMarkerOnly:true,animatePieces:true,presentationTime:elapsed/1000,appearance:appearanceFor,onPieceRendered:(p,animated)=>{if(animated&&p.visualEmote?.id)canvas.dataset.openingEmote=JSON.stringify([p.id,p.visualEmote.id,p.visualEmote.progress]);},drawEffects:()=>{}});
 drawCourtNames(ctx,scene,surfaceCamera,profile.scale,introNames,COLORS,viewport.rect.width,frame,localSeat);
}
function drawOpeningDraft(){
 const headroom=standeeActive?ARENA_HEADROOM:0,viewport=updateIntroViewport(MATCH_INTRO_MS,true,headroom,true);
 syncPortraitCamera(null,false,true);standees.setAppearanceSeed(match.seed);
 const {frame,scene,camera:ownCamera}=openingScene(match,localSeat,MATCH_INTRO_MS,{reduced:true,headroom,aspect:viewport.aspect,boardAspect:viewport.boardAspect,backingWidth:canvas.width,scale:profile.scale,saver:profile.qualityFps<=20,formation:openingFormationForMatch(),emoteFor:()=>null,preparation:true});
 const scout=currentDraftScout(),rect=scout===localSeat?null:preparationBoardCamera(scene,scout,viewport.aspect,viewport.boardAspect,headroom),camera=rect?{...rect,zoom:canvas.width/(profile.scale*rect.width)}:ownCamera;
 drawArena({ctx,profile,standeeActive,standees,battle:scene,COLORS,localSeat,inspected:null,settings:{...settings,reducedMotion:true},camera,showLabels:false,localMarkerOnly:true,animatePieces:false,appearance:appearanceFor,drawEffects:()=>{}});
 drawCourtNames(ctx,scene,camera,profile.scale,introNames,COLORS,viewport.rect.width,frame,localSeat);
 introViewport.camera=ownCamera;canvas.dataset.scoutSeat=String(scout);canvas.dataset.preparationCamera=JSON.stringify([camera.left,camera.top,camera.width,camera.height]);canvas.dataset.preparationPositions=JSON.stringify(scene.units.map(u=>[u.id,u.x,u.y]));
}
function drawChampionStable(sceneSummon=null){const entry=championPreview,headroom=standeeActive?ARENA_HEADROOM:0;fullFieldBacking(canvas,profile.scale,headroom);const tableau=draftTableau({round:1,players:[{hp:1,squad:entry?.squad||[]}]},0);const seed=entry?Array.from(entry.id).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,1):1;standees.setAppearanceSeed(seed);tableau.units=tableau.units.map(u=>({...u,y:265,menuOutfitOverride:entry?.outfit?resolveArmoryOutfit([entry.outfit],seed,0,u.type):undefined}));const camera=null;drawArena({ctx,profile,standeeActive,standees,battle:tableau,COLORS,localSeat:0,inspected:entry?{owner:0,slot:championFighter}:null,settings:{...settings,reducedMotion:true},camera,sceneSummon,animatePieces:false,showLabels:false,drawEffects:()=>{}});canvas.dataset.championPreview=String(tableau.units.length);}
function draw(alpha=1){if(!championSceneActive)delete canvas.dataset.championPreview;if(sceneHost?.active){sceneHost.draw();return;}if(view==='draft'&&introBoard()){drawOpeningDraft();return;}if(view==='intro'){drawOpeningArena();return;}if(menuViewport()){if(sceneHandoff){drawHandoff(Math.min(1,Math.max(0,(performance.now()-sceneHandoff.started)/sceneHandoff.duration)));return;}currentMenuScene()?.draw(alpha);return;}if(finale)return;if(view==='results'){syncPortraitCamera(null,false);standees.setAppearanceSeed(match?.seed);const scene=confirmedResultScene(battle,lastResult);drawArena({ctx,profile,standeeActive,standees,battle:scene.battle,COLORS,localSeat,inspected:scene.confirmed?inspected:null,settings:{...settings,reducedMotion:true},animatePieces:false,appearance:appearanceFor,drawEffects:()=>{}});return;}if(view==='draft'){syncPortraitCamera(null,false,true);standees.setAppearanceSeed(match?.seed);const tableau=draftTableau(match,localSeat),camera=draftSceneCamera(canvas,profile.scale);const recipient=Array.from($('squad').children).find(n=>n.dataset.recipient==='true');const selection=recipient?{owner:localSeat,slot:Number(recipient.dataset.draftSlot)}:null;drawArena({ctx,profile,standeeActive,standees,battle:tableau,COLORS,localSeat,inspected:selection,settings:{...settings,reducedMotion:true},animatePieces:false,appearance:appearanceFor,camera,drawEffects:()=>{}});drawDraftSlotLabels(ctx,tableau,camera,profile.scale,selection,COLORS);return;}standees.setAppearanceSeed(match?.seed);const artBattle=battle&&visualBattle?.tick===battle.tick?visualBattle:battle;const renderBattle=view==='fight'&&!replayDone?liveRenderBattle(previousMotion,artBattle,alpha):artBattle;const camera=syncPortraitCamera(renderBattle,view==='fight'&&!replayDone);drawArena({ctx,profile,standeeActive,standees,battle:renderBattle,COLORS,localSeat,inspected:camera?.focus||inspected,settings,camera,entrance:entranceElapsed(),summoning:view==='fight'&&!replayDone&&(!battle||battle.tick===0||battle.time<.35)&&(!online?localCombatStart===0||settings.reducedMotion||entranceElapsed()!==null:entranceElapsed()!==null),appearance:appearanceFor,healthTrails:healthTrails.poses,defeats:effects,drawEffects:()=>drawEffects(renderBattle),drawMovementEffects:()=>drawMovement(renderBattle)});}
function step(){if(view!=='fight'||replayDone||finale)return;previousMotion=motionSnapshot(visualBattle||battle);const result=tick(battle,STEP);visualBattle=animationMotion.decorate(battle);healthTrails.sync(battle);collectEffects(result!==null);if(!settings.reducedMotion||result!==null)finishBuffer.capture(visualBattle,settings.reducedMotion?effects.filter(e=>e.kind==='defeat'):effects,settings.reducedMotion?[]:particles.active,result!==null,healthTrails.poses);for(const event of battle.events.splice(0)){log(event);recentCombatEvents.unshift(battle.time.toFixed(1)+'s · '+event);if(recentCombatEvents.length>24)recentCombatEvents.pop();}if(result!==null){$('timer').textContent=battle.time.toFixed(1)+'s';}if(result!==null){if(online)replayDone=true;else endCombat();}else if(battle.tick%6===0){if(eventTrayOpen)refreshCombatEvents($('combatEventFeed'),combatLogUI.live(battle,recentCombatEvents));if(combatTrayOpen){refreshPortraitDashboard({root:$('portraitFighters'),match,inspected,battle,events:recentCombatEvents});if(inspected&&$('fighterInfo').open)refreshInspectorLive({root:$('inspector'),match,inspected,battle});}}}
function loop(now){if(sceneHost?.active){last=now;if(!document.hidden){sceneHost.frame(now);scheduleFrame();}return;}if(view==='intro'){if(!document.hidden){const elapsed=openingElapsed(now),viewport=updateIntroViewport(elapsed,settings.reducedMotion,standeeActive?ARENA_HEADROOM:0);if(frameGate.due(now,profile.fps))drawOpeningArena(elapsed,viewport);if(estimatedServerTime()<onlineState?.deadline)scheduleFrame();}return;}if(menuViewport()){if(sceneHandoff&&!document.hidden){updateHandoff(now);return;}last=now;const scene=currentMenuScene();if(scene?.playing&&!document.hidden){try{scene.frame(now);}finally{scheduleFrame();}}return;}if(document.hidden||view!=='fight'||replayDone)return;const elapsed=Math.max(0,now-last),dt=Math.min(.08,elapsed/1000),workStart=performance.now();last=now;if(entranceElapsed()!==null){$('round').textContent='Round '+match.round+' · Ready';if(frameGate.due(now,profile.fps))draw();scheduleFrame();return;}if(battle?.tick===0)$('round').textContent='Round '+match.round;if(view==='fight'&&!replayDone){if(online){const target=Math.max(0,Math.floor((estimatedServerTime()-onlineState.startedAt)/(STEP*1000)));let count=0;while(battle.tick<target&&count++<30&&!replayDone&&view==='fight')step();}else{acc+=dt*Number($('speed').value||1);let count=0;while(acc>=STEP&&count++<12&&view==='fight'){step();acc-=STEP}}}const drawDue=view!=='fight'||replayDone||frameGate.due(now,profile.fps);if(drawDue){const timer=$('timer'),value=battle.time.toFixed(1)+'s';if(timer.textContent!==value)timer.textContent=value;const alpha=online?(estimatedServerTime()-onlineState.startedAt)/(STEP*1000)-battle.tick:acc/STEP;draw(alpha);}if(view==='fight'&&!replayDone&&!finale){if(drawDue&&Number($('speed').value||1)===1){const work=performance.now()-workStart;if(combatGovernor.observe({now,work,fps:profile.fps,preset:settings.preset}))profile=combatProfile(false);if(settingsUI)settingsUI.recommend(advisor.observe({elapsed:1000/profile.fps,work,fps:profile.fps,preset:settings.preset}));}scheduleFrame();}}
$('exportMatch').onclick=()=>{if(!match)return;const data={version:'6.0.4',seed:match.seed,initialTypes,drafts:draftArchive, currentDraft:view==='draft'||view==='fight'?match.draft:null,results:match.history,players:match.players};const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='autobattler-'+match.seed+'.json';link.click();URL.revokeObjectURL(url);};$('advance').onclick=()=>view==='draft'?takePick():next();$('skipDraft').onclick=()=>{if(view==='draft'&&!pendingDraft&&(!online||onlineState?.turn===localSeat)){chosen=chosen==='skip'?null:'skip';draftAssignment=null;render();stageHighlighted();}};$('restart').onclick=requestRestart;$('matchMenu').onclick=openMatchMenu;$('matchMenuExit').onclick=requestRestart;$('matchMenuSelf').onclick=()=>{$('matchMenuDialog').close();$('guestName').click();};$('matchMenuDialog').addEventListener('close',()=>{matchMenuRequest++;});$('draftRestartConfirm').onclick=()=>{if(activeMatchView()&&$('draftRestartDialog').open){$('draftRestartDialog').close();reset();}};
const menuMount=document.createElement('div');menuMount.id='menuArena';menuMount.hidden=true;$('layout').prepend(menuMount);
const championGuide=document.createElement('div');championGuide.id='championsViewportGuide';championGuide.hidden=true;const championGuideDetails=document.createElement('details');championGuideDetails.id='championsGuideDetails';const championGuideTitle=document.createElement('summary');championGuideTitle.textContent='Champions Day';const championGuideText=document.createElement('p');championGuideText.textContent='Win Quick Play, then nominate a saved squad. Sunday’s public replays show every team facing every other team in best-of-three battles. All squads return intact; human top-three finishers earn one extra module draft.';championGuideDetails.append(championGuideTitle,championGuideText);const championEmptyGuide=document.createElement('p');championEmptyGuide.id='championsEmptyGuide';championEmptyGuide.hidden=true;championEmptyGuide.textContent='Win in Quick Play to promote a squad to the Champions Arena.';championGuide.append(championGuideDetails,championEmptyGuide);menuMount.append(championGuide);
function syncChampionsButton(){if(liveStandingsOpen()&&!menuDemo?.championsActive)closeLiveStandings();if(returnToLiveStandings&&!championSceneActive&&view==='mode'&&menuDemo?.championsActive){returnToLiveStandings=false;openLiveStandings();}const b=document.querySelector?.('#choices .mode-choice[data-art=ranked]');if(!b)return;const active=!!menuDemo?.championsActive;b.dataset.championsLive=String(active);b.querySelector('strong').textContent=active?'Standings':'Champions Arena';b.querySelector('span').textContent=active?'Champions Day · Live':'Your winning squads';}
menuDemo=createMenuScene({canvas,standees,settingsFor:()=>settings,profileFor:()=>profile,illustratedFor:()=>standeeActive,colors:COLORS,storage:menuStorage,seedFor:freshSeed,particleGPU,onMilestone:kills=>recognitionUI?.courtyard(kills),onPlaybackChange:()=>{syncChampionsButton();if(menuViewport())restartFrame();}});
assetLifecycle.register('renderer',{stats:()=>standees.resourceStats(),trim:level=>standees.trim(level)});
assetLifecycle.register('particlesGPU',{stats:()=>particleGPU.resourceStats(),trim:level=>{if(level==='pressure')particleGPU.release();}});
assetLifecycle.register('vfx',{stats:vfxCacheStats,trim:trimVfxCaches});
assetLifecycle.register('surface',{stats:()=>({...backingStats(),estimatedBytes:rgbaBytes(canvas)})});
assetLifecycle.register('menu',{stats:()=>menuDemo.resourceStats()});
assetLifecycle.register('governor',{stats:()=>combatGovernor.stats()});
assetLifecycle.register('scene',{stats:()=>armoryScene?{active:true,ownedCanvases:3}:sceneHost?.resourceStats()||{active:false,ownedCanvases:0}});
if(typeof window!=='undefined'&&typeof location!=='undefined'&&new URLSearchParams(location.search).has('assetQA')){
 window.gameAssetQA=gameAssets;
 // Accelerated stepping is limited to the loopback test server, never online play.
 if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)){
  window.gameAssetQA={...gameAssets,endurance:{
   stepSeconds:STEP,
   begin(seed=8127){if(online||sceneHost?.pending||armoryBusy()||view!=='mode'||codexPlayer?.active)throw Error('Endurance requires an offline menu');enduranceStepping=true;enduranceSeed=seed>>>0;stopFrame();prewarmer.stop();menuDemo.beginEndurance(enduranceSeed++);},
   advance(scene,ticks,drawEvery=15){
    if(!enduranceStepping||online||sceneHost?.pending)throw Error('Endurance is not active');
    if(!Number.isSafeInteger(ticks)||ticks<1||ticks>1800||!Number.isSafeInteger(drawEvery)||drawEvery<1)throw Error('Invalid endurance batch');
    if(scene==='menu'){if(view!=='mode')throw Error('Return to menu first');return menuDemo.advanceEndurance(ticks,drawEvery);}
    if(scene!=='solo')throw Error('Unknown endurance workload');
    let count=0,rounds=0,matches=0,draws=0;
    while(count<ticks){
     if(finale)finishFinale();
     if(view==='over'){matches++;reset();}
     if(view==='mode'){mode='solo';create(['bruiser','rogue','ranged'][enduranceSeed%3],enduranceSeed++);}
     if(view==='results')next();
     if(view==='draft'){
      if(match.draft.order[match.draft.turn]!==localSeat)processBots();
      if(view==='draft'){
       const choice=chooseCpuDraft(match,localSeat);
       if(choice)assign(match,localSeat,choice.card.uid,choice.chassisIndex,choice.passiveSlot,choice);
       else skipDraft(match,localSeat);
       chosen=null;processBots();render();
      }
     }
     if(view!=='fight'||!battle||replayDone)throw Error('Endurance did not enter combat: '+view);
     localCombatStart=0;
     const round=match.round;step();count++;
     if(finale||view==='results'||view==='over'||match.round!==round)rounds++;
     if(finale)finishFinale();
     if(count%drawEvery===0&&view==='fight'){draw(1);draws++;}
    }
    return {ticks:count,rounds,matches,draws,phase:view,round:match?.round??0};
   },
   end(){if(online)throw Error('Cannot reset an online match');reset();menuDemo.endEndurance();enduranceStepping=false;restartFrame();}
  }};
 }
}

globalThis.addEventListener?.('pagehide',()=>{if(menuViewport()){menuDemo.flushRecord();stopFrame();}});
globalThis.addEventListener?.('pageshow',()=>{if(menuViewport()){if(championSceneActive){championScene.refresh();restartFrame();}else if(codexPlayer?.active){codexPlayer.refresh();restartFrame();}else menuDemo.refresh();}});
$('tutorialStart').onclick=startTutorial;$('replayTutorial').onclick=startTutorial;
$('codexClose').onclick=()=>handoff(()=>closeCodex());document.addEventListener?.('keydown',event=>{if(event.key==='Escape'&&liveStandingsOpen()){event.preventDefault();closeLiveStandings();return;}if(event.key==='Escape'&&armoryScene){event.preventDefault();requestArmoryExit();return;}if(event.key==='Escape'&&championSceneActive){event.preventDefault();handoff(()=>championsUI?.close());return;}if(event.key==='Escape'&&codexPlayer?.active){event.preventDefault();handoff(()=>closeCodex());}});
applyGraphics(settings);reset();if(typeof window!=='undefined'){championsUI=createChampionsUI({prepare:loadGuest,onOpen:openChampionScene,onClose:closeChampionScene,onRequestClose:()=>handoff(()=>championsUI.close()),onPreview:(entry,slot)=>{championPreview=entry;championFighter=slot;if(championSceneActive){$('championsEmptyGuide').hidden=!!entry;if(!entry)$('championsGuideDetails').open=false;menuDemo.preview(entry,slot);if(entry)menuDemo.resumePreview();if(championArriving){championArriving=false;startArrival();}draw();restartFrame();}}});const setStandingsExpanded=expanded=>{$('championsStandingsPanel').hidden=!expanded;$('layout').dataset.standingsExpanded=String(expanded);$('championsToggleStandings').setAttribute('aria-pressed',String(expanded));if(expanded)menuDemo.openChampionsStandings();};$('championsStandingsBack').onclick=()=>setStandingsExpanded(false);$('championsTelemetryBack').onclick=()=>closeLiveStandings();$('championsToggleStandings').onclick=()=>setStandingsExpanded($('championsStandingsPanel').hidden);const telemetryTab=build=>{setStandingsExpanded(false);$('championsCombatStats').hidden=build;$('championsBuildStats').hidden=!build;$('championsCombatTab').setAttribute('aria-pressed',String(!build));$('championsBuildTab').setAttribute('aria-pressed',String(build));};$('championsCombatTab').onclick=()=>telemetryTab(false);$('championsBuildTab').onclick=()=>telemetryTab(true);const reviewStable=()=>{returnToLiveStandings=true;closeLiveStandings(false);handoff(()=>championsUI.open(),false);};$('championsOpenStable').onclick=reviewStable;$('championsReviewStable').onclick=reviewStable;recognitionUI=createRecognitionUI({prepare:loadGuest,reducedMotion:()=>!settings.tickerMotion});recognitionUI?.sync(view);historyUI=setupHistory({resume:resumeSolo});accountUI=setupAccounts({canChange:()=>view==='options'&&!online,onBusy:busy=>{$('restart').disabled=busy;},onBeforeChange:()=>analytics.flush(),onNameChange:p=>{$('guestName').textContent=p.name;recognitionUI?.identityChanged();},onIdentityChange:()=>{recognitionUI?.identityChanged();analytics.resetIdentity();loadGuest().then(p=>{$('guestName').textContent=p.name;}).catch(()=>{$('guestName').textContent='Local guest';});if($('historyPanel').open)historyUI?.refreshOnline();}});settingsUI=createSettingsUI({onChange:applyGraphics,onPreview:cue=>audio.preview(cue)});}const resumeToken=savedSession();let discovering=false;telemetryUIReady=typeof window!=='undefined';if(!resumeToken)maybeShowTelemetryNotice();
async function discoverQuick(){if(globalThis.rabbleBoot?.pending||$('betaStatisticsNotice').open||sceneHost?.pending||armoryBusy()||championSceneActive||liveStandingsOpen()||discovering||online||view!=='mode')return;discovering=true;try{const p=await loadGuest();$('guestName').textContent=p.name;if(online||view!=='mode')return;const token=await new QuickClient().lookup();if(token&&!online&&view==='mode'&&!sceneHost?.pending&&!armoryBusy()&&!championSceneActive&&!liveStandingsOpen())connectQuick(null,token);else offerTutorial();}catch{if(!online){$('guestName').textContent='Local guest';offerTutorial();}}finally{discovering=false;}}
if(typeof window!=='undefined'){if(resumeToken&&view==='mode'){connectQuick(null,resumeToken);loadGuest().then(p=>{$('guestName').textContent=p.name;}).catch(()=>{});}else discoverQuick();
 setInterval(checkServerHealth,30000);checkServerHealth();
 const recoverNow=()=>{if(online)online.wake();else{discoverQuick();checkServerHealth();}};globalThis.addEventListener?.('online',recoverNow);globalThis.addEventListener?.('pageshow',recoverNow);document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)recoverNow();});
}else if(resumeToken)connectQuick(null,resumeToken);

// Await the same renderer-owned promises that populate the first menu scene.
// Later match cosmetics remain lazy and reconnect/network clocks stay independent.
if(globalThis.rabbleBoot){
 const armory=standees.armoryRenderer;
 const fits=[localOutfit,readMenuRun(menuStorage).outfit,...(onlineState?.outfits||[])];
 const bodies=new Set(['withered',...fits.flatMap(fit=>Object.values(fit||{}).map(value=>value?.bodyMod)).filter(id=>id&&id!=='default')]);
 const tasks=standeeActive?[()=>armory.prepare(),()=>armory.prepareFaces(),...Array.from(bodies,id=>()=>armory.prepareBody(id)),async()=>{for(let n=0;n<3;n++){const skin=currentArenaSkin().skin;if(skin==='courtyard')return true;const ready=await loadArenaSkin();if(currentArenaSkin().skin===skin)return ready;}return false;}]:[];
 // Prepare the first Armory controls during the loading screen, not on tap.
 // An optional submenu failure must never block entry to the main game.
 tasks.push(()=>warmArmory().then(()=>true,()=>true));
 globalThis.rabbleBoot.start(tasks,()=>new Promise(resolve=>{
  if(view==='fight'||document.hidden||sceneHost?.active){resolve(true);return;}
  splashWarmDone=resolve;prepareGraphics(true);
 }),()=>{draw();},()=>{if(!resumeToken){maybeShowTelemetryNotice();discoverQuick();}});
}else if(typeof DOMParser!=='undefined')warmArmoryIdle();

function estimatedServerTime(){return (onlineState?.serverNow||0)+Math.max(0,performance.now()-onlineObserved);}
function queueStats(type){const c=CHASSIS[type]||CHASSIS.bruiser;return c.desc+' · HP '+c.hp+' · Damage '+c.damage;}
function updateOnlineClock(){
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
 if(view==='draft'){const clock=document.getElementById('draftTurnClock'),ms=onlineState.clocks?.[onlineState.turn];if(clock)clock.textContent=ms==null?'Bot':(Math.max(0,ms-Math.max(0,performance.now()-onlineObserved))/1000).toFixed(1)+'s';}
 for(let i=0;i<4;i++){
  const el=document.getElementById('clock-'+i);if(!el)continue;
  let ms=onlineState.clocks?.[i];
  if(ms===null||ms===undefined){el.textContent='Bot';continue;}
  if(onlineState.phase==='draft'&&onlineState.turn===i)ms=Math.max(0,ms-Math.max(0,performance.now()-onlineObserved));
  el.textContent=(ms/1000).toFixed(1)+'s';const missed=onlineState.missed?.[i]||0;el.title=missed?missed+' consecutive missed picks · next manual pick restores 20s':'20 seconds per turn';el.style.color=onlineState.turn===i?'#f4d16f':'#a4b5ce';
 }
}
function clearHostBanner(keepBoard=false){const el=$('arenaHostBanner');if(el){el.hidden=true;el.style.opacity='';}if(introViewport&&!keepBoard){const stage=$('arenaSurface');for(const k of ['left','top','width','height','clip'])stage.style.removeProperty('--intro-'+k);for(const k of ['left','width','top'])el?.style.removeProperty('--host-'+k);delete canvas.dataset.openingVisibleRect;delete canvas.dataset.scoutSeat;introViewport=null;}for(const key of ['openingProgress','openingSeat','openingIndex','openingSummoned','openingCamera','openingEmote','openingMotion','openingPositions'])delete canvas.dataset[key];}
function showHostBanner(host){
 const el=$('arenaHostBanner');if(!el||!host)return;
 $('arenaHostName').hidden=true;$('arenaHostPlayer').textContent='Hosted by '+host.name;el.hidden=false;
}

function leaveQueue(message=''){
 if(online)online.stop();online=null;onlineState=null;clearInterval(onlineClock);onlineClock=null;healthGeneration++;mode='solo';view='mode';connectionMessage=message;setConnectionNotice(message);render();syncArmory();menuDemo?.refresh();if(typeof window!=='undefined')checkServerHealth();
}
function connectQuick(type,resume=null){
 if(Object.hasOwn(CHASSIS,type))queueChassis=type;
 if(view==='mode')finishHandoff();
 clearHostBanner();
 healthGeneration++;setHudConnection('checking',null,true);
 if($('tutorialInvite').open)$('tutorialInvite').close();if(online)online.stop();clearInterval(onlineClock);onlineState=null;mode='quick';view='queue';syncArmory();connectionMessage='';setConnectionNotice('');render();
 const client=new QuickClient({shareDraftStats:draftStatsPreference,prepare:async()=>{const p=await loadGuest();if(online===client)$('guestName').textContent=p.name;},onState:s=>{
  if(online!==client)return;
  setHudConnection('online',client.lastLatencyMs);
  const previous=onlineState,hadError=!!connectionMessage;onlineState=s;syncArmory();onlineObserved=performance.now();connectionMessage='';setConnectionNotice('');
  if(s.status==='queued'){if(Object.hasOwn(CHASSIS,s.type))queueChassis=s.type;if(view!=='queue'){view='queue';render();}updateOnlineClock();return;}
  if(!s.match){if(hadError&&view==='draft')$('phaseInfo').textContent=s.turn===localSeat?'Your turn · choose one upgrade.':'Waiting for '+(match.players[s.turn]?.name||'other players')+'.';updateOnlineClock();return;}
  localSeat=s.seat;initialTypes=s.types;const oldView=view;match=s.match;
  if(s.phase==='intro')introNames=match.players.map(p=>p.name);
  match.players[localSeat].name='You';
  if(s.phase==='intro'){
   if(oldView!=='intro'){startIntroViewport();cancelFinale();stopFrame();battle=null;chosen=null;view='intro';render();syncPortraitCamera(null,false,true);showHostBanner(s.arenaHost);drawOpeningArena();restartFrame();}
  }else if(s.phase==='draft'){
   clearHostBanner(oldView==='intro'||oldView==='draft');cancelFinale();stopFrame();battle=null;view='draft';if(previous?.revision!==s.revision){draftAssignment=s.turn===localSeat?s.draftIntent||null:null;chosen=draftAssignment?.uid||null;}render();
  }else if(s.phase==='combat'){
   const openingCamera=oldView==='draft'?introViewport?.camera:null;
   clearHostBanner();
   if(oldView!=='fight'||previous?.startedAt!==s.startedAt){chosen=null;startCombat(openingCamera);}
  }else if(s.phase==='results'||s.phase==='finished'){
   clearHostBanner();stopFrame();chosen=null;if(oldView!=='fight'&&!(oldView==='results'&&confirmedResultScene(battle,s.result).confirmed))battle=null;
   // A results poll may arrive just before the local playback's final tick.
   // Catch up only a small gap using the existing deterministic replay.
   if(oldView==='fight'&&battle&&!finale&&s.result?.round===battle.round&&!replayDone){
    let count=0;while(battle.time+1e-6<s.result.time&&count++<24&&!replayDone)step();
   }
   showResult(s.result,s.completedDraft);
  }
  updateOnlineClock();
 },onError:(error,terminal)=>{
  if(online!==client)return;
  if(client.failure||terminal)setHudConnection(terminal?'unavailable':'reconnecting',null,true);
  const ref=onlineState?.connectionRef,withRef=message=>ref?message+' · Ref '+ref:message;
  if(terminal){const message=withRef(error.message||'Quick Play session ended.');if(view==='queue'){leaveQueue(message);return;}online=null;reset();connectionMessage=message;setConnectionNotice(message);render();draw();}
  else{connectionMessage=client.failure?'Connection interrupted — reconnecting automatically…':(error.message||'Please try again.');setConnectionNotice(withRef(connectionMessage));if(view==='queue'||view==='draft')$('phaseInfo').textContent=connectionMessage;}
 }});
 online=client;onlineClock=setInterval(updateOnlineClock,100);if(resume)client.resume(resume);else client.start(queueChassis);
}


