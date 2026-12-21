// Composition root: one authoritative browser match and persistent arena. Feature controllers receive live references, never copies of match state.
import {createResourceGovernor,createSceneClock} from './browser/resource-governor.js?v=2026-12-20-population-rate-6122';
import {createAssetLifecycle} from './browser/asset-lifecycle.js?v=2026-12-20-population-rate-6122';
import {TEAM_COLORS} from './browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {readArmoryProfile} from './armory-outfit.js?v=2026-12-20-population-rate-6122';
import {createChassisPortraits} from './browser/chassis-portraits.js?v=2026-12-20-population-rate-6122';
import {QuickClient,savedSession} from './quick-client.js?v=arena-hosting-1';
import {createOpeningPresentation} from './browser/opening-presentation.js?v=2026-12-20-population-rate-6122&screen=2';
import {createGameTelemetry} from './browser/game-telemetry.js?v=2026-12-20-population-rate-6122';
import {loadSettings,renderProfile,createFrameGate,createPerformanceAdvisor} from './performance-settings.js?v=2026-12-20-population-rate-6122';
import {createAmbientIdle} from './browser/ambient-idle.js?v=2026-12-20-population-rate-6122';
import {createScreenWakeLock} from './wake-lock.js?v=2026-12-20-population-rate-6122';
import {createStandeeRenderer} from './standee-renderer.js?v=2026-12-20-population-rate-6122&wall=1';
import {createAudioManager} from './audio-manager.js?v=2026-12-20-population-rate-6122';
import {createMusicManager} from './music-manager.js?v=2026-12-20-population-rate-6122';
import {createCombatLogView} from './browser/combat-log-view.js?v=combat-log-1';
import {refreshCombatEvents} from './browser/fighter-inspector.js?v=2026-12-20-population-rate-6122';
import {createGraphicsPrewarmer} from './browser/graphics-prewarm.js?v=2026-12-20-population-rate-6122';
import {createParticles} from './browser/vfx-particles.js?v=2026-12-20-population-rate-6122';
import {createParticleGPU} from './browser/vfx-webgl.js?v=2026-12-20-population-rate-6122';
import {createAnimationMotion} from './browser/animation-motion.js?v=2026-12-20-population-rate-6122';
import {createPhaseTransitions} from './browser/phase-transition.js?v=2026-12-20-population-rate-6122';
import {createHealingReadouts} from './browser/healing-readouts.js?v=2026-12-20-population-rate-6122';
import {createHealthTrails} from './browser/health-trail.js?v=2026-12-20-population-rate-6122';
import {createDefeatTracker} from './browser/defeat-visual.js?v=2026-12-20-population-rate-6122';
import {createFinishBuffer} from './browser/victory-replay.js?v=2026-12-20-population-rate-6122';
import {createPortraitCamera} from './browser/portrait-camera.js?v=2026-12-20-population-rate-6122&screen=1';
import {createDraftFeedback} from './browser/draft-feedback.js?v=2026-12-20-population-rate-6122';
import {createMenuScene} from './browser/menu-scene.js?v=2026-12-20-population-rate-6122&follow=1';
import {createCombatTrays,createConnectionHud,createMatchMenu} from './browser/match-hud.js?v=2026-12-20-population-rate-6122';
import {createGameSceneNavigation} from './game/scene-navigation.js?v=2026-12-20-population-rate-6122&dungeon=2&screen=1';
import {createGameGraphicsLifecycle} from './game/graphics-lifecycle.js?v=2026-12-20-population-rate-6122';
import {createGameTutorialFlow} from './game/tutorial-flow.js?v=2026-12-20-population-rate-6122';
import {createGameMatchLifecycle} from './game/match-lifecycle.js?v=2026-12-20-population-rate-6122';
import {createGameDraftController} from './game/draft-controller.js?v=2026-12-20-population-rate-6122';
import {createGameRoundFinale} from './game/round-finale.js?v=2026-12-20-population-rate-6122';
import {createGameViewportLayout} from './game/viewport-layout.js?v=2026-12-20-population-rate-6122&screen=1';
import {createGameMatchScreen} from './game/match-screen.js?v=2026-12-20-population-rate-6122&menu=extraction1';
import {createGameFighterInteraction} from './game/fighter-interaction.js?v=2026-12-20-population-rate-6122';
import {createGameCombatVisuals} from './game/combat-visuals.js?v=2026-12-20-population-rate-6122';
import {createGameFrameLoop} from './game/frame-loop.js?v=2026-12-20-population-rate-6122';
import {createGameQuickSession} from './game/quick-session.js?v=2026-12-20-population-rate-6122';
import {createGameDeveloperDiagnostics} from './game/developer-diagnostics.js?v=2026-12-20-population-rate-6122';
import {createGameUiBindings} from './game/ui-bindings.js?v=2026-12-20-population-rate-6122&finish=1';
import {createGameBoot} from './game/boot.js?v=2026-12-20-population-rate-6122';
import {createGameUiSetup} from './game/ui-setup.js?v=2026-12-20-population-rate-6122&finish=1';
// Live match state and feature operations share this explicit context. State is initialized
// in the original startup order below; services are accessed lazily during composition.
const game={
 get $(){return $;},
 get COLORS(){return COLORS;},
 get MENU_HANDOFF_MS(){return MENU_HANDOFF_MS;},
 get advisor(){return advisor;},
 get ambient(){return ambient;},
 get analytics(){return analytics;},
 get animationMotion(){return animationMotion;},
 get appearanceFor(){return appearanceFor;},
 get armoryBusy(){return armoryBusy;},
 get assetLifecycle(){return assetLifecycle;},
 get audio(){return audio;},
 get canvas(){return canvas;},
 get championScene(){return championScene;},
 get chassisPortraits(){return chassisPortraits;},
 get checkServerHealth(){return checkServerHealth;},
 get clearDraftFeedback(){return clearDraftFeedback;},
 get clearHostBanner(){return clearHostBanner;},
 get combatGovernor(){return combatGovernor;},
 get combatLogUI(){return combatLogUI;},
 get combatTrays(){return combatTrays;},
 get connectionHud(){return connectionHud;},
 get cosmeticFor(){return cosmeticFor;},
 get ctx(){return ctx;},
 get defeatTracker(){return defeatTracker;},
 get draftConfirmed(){return draftConfirmed;},
 get draftStatsPreference(){return draftStatsPreference;},
 get draftTransfer(){return draftTransfer;},
 get drawOpeningArena(){return drawOpeningArena;},
 get drawOpeningDraft(){return drawOpeningDraft;},
 get finishBuffer(){return finishBuffer;},
 get frameGate(){return frameGate;},
 get gameAssets(){return gameAssets;},
 get healingReadouts(){return healingReadouts;},
 get healthTrails(){return healthTrails;},
 get introBoard(){return introBoard;},
 get log(){return log;},
 get matchMenu(){return matchMenu;},
 get maybeShowTelemetryNotice(){return maybeShowTelemetryNotice;},
 get menuStorage(){return menuStorage;},
 get menuViewport(){return menuViewport;},
 get music(){return music;},
 get openMatchMenu(){return openMatchMenu;},
 get opening(){return opening;},
 get openingElapsed(){return openingElapsed;},
 get openingFormationForMatch(){return openingFormationForMatch;},
 get particleGPU(){return particleGPU;},
 get particles(){return particles;},
 get phaseTransitions(){return phaseTransitions;},
 get portraitCamera(){return portraitCamera;},
 get prewarmer(){return prewarmer;},
 get resumeToken(){return resumeToken;},
 get sceneClock(){return sceneClock;},
 get setConnectionNotice(){return setConnectionNotice;},
 get setHudConnection(){return setHudConnection;},
 get showHostBanner(){return showHostBanner;},
 get standees(){return standees;},
 get startIntroViewport(){return startIntroViewport;},
 get syncAnalytics(){return syncAnalytics;},
 get syncCombatTray(){return syncCombatTray;},
 get syncEventTray(){return syncEventTray;},
 get tutorialOfferKey(){return tutorialOfferKey;},
 get updateIntroViewport(){return updateIntroViewport;},
 get wakeLock(){return wakeLock;},
};
Object.assign(game,createGameSceneNavigation(game));
Object.assign(game,createGameGraphicsLifecycle(game));
Object.assign(game,createGameTutorialFlow(game));
Object.assign(game,createGameMatchLifecycle(game));
Object.assign(game,createGameDraftController(game));
Object.assign(game,createGameRoundFinale(game));
Object.assign(game,createGameViewportLayout(game));
Object.assign(game,createGameMatchScreen(game));
Object.assign(game,createGameFighterInteraction(game));
Object.assign(game,createGameCombatVisuals(game));
Object.assign(game,createGameFrameLoop(game));
Object.assign(game,createGameQuickSession(game));
Object.assign(game,createGameDeveloperDiagnostics(game));
Object.assign(game,createGameUiBindings(game));
Object.assign(game,createGameBoot(game));
Object.assign(game,createGameUiSetup(game));
const $=id=>document.getElementById(id),canvas=$('arena'),ctx=canvas.getContext('2d');
game.menuDemo=null;game.recognitionUI=null;game.codexPlayer=null;game.codexFocus=null;game.sceneHandoff=null;
const introBoard=()=>!!opening.viewport&&(game.view==='intro'||game.view==='draft'&&game.mode!=='tutorial');
const menuStorage={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)};
const COLORS=TEAM_COLORS;
const opening=createOpeningPresentation({$,canvas,ctx,COLORS,getState:()=>({match:game.match,onlineState:game.onlineState,localSeat:game.localSeat,standeeActive:game.standeeActive,standees,settings:game.settings,profile:game.profile}),
 estimatedServerTime:game.estimatedServerTime,syncPortraitCamera:game.syncPortraitCamera,currentDraftScout:game.currentDraftScout,appearanceFor:unit=>appearanceFor(unit)});
const {startIntroViewport,openingElapsed,updateIntroViewport,openingFormationForMatch,drawOpeningArena,drawOpeningDraft,clearHostBanner,showHostBanner}=opening;
const portraitCamera=createPortraitCamera({canvas,layout:$('layout'),button:$('cameraToggle'),map:$('cameraMap'),label:$('cameraLabel')});
$('cameraToggle').onclick=()=>{portraitCamera.toggle();game.draw();};
const combatTrays=createCombatTrays({$,getView:()=>game.view,getReducedMotion:()=>game.settings.reducedMotion,
 refreshEvents:()=>refreshCombatEvents($('combatEventFeed'),combatLogUI.live(game.battle,game.recentCombatEvents)),
 refreshInspector:game.renderInspector,onLayoutChange:()=>{portraitCamera.invalidate();game.draw();}});
const {syncEventTray,syncCombatTray}=combatTrays;
game.queueChassis='bruiser';
const menuViewport=()=>game.view==='mode'||game.view==='queue';
game.sceneHost=null;game.armoryScene=null;game.armoryPrepared=null;game.armoryLoading=false;game.armoryWarm=null;
const MENU_HANDOFF_MS=150;
const armoryBusy=()=>!!(game.armoryScene||game.armoryPrepared||game.armoryLoading);
const assetLifecycle=createAssetLifecycle({canTrim:()=>!game.sceneHost?.pending&&!armoryBusy()&&!game.sceneHandoff&&!game.codexPlayer?.active&&['mode','options'].includes(game.view)});
export const gameAssets={snapshot:()=>assetLifecycle.snapshot(),cleanup:(level='warm',reason='manual')=>assetLifecycle.cleanup(level,reason)};
game.championsUI=null;game.championSceneActive=false;game.championFocus=null;game.championPreview=null;game.championFighter=0;game.championArriving=false;
game.mode='solo';game.localSeat=0;game.online=null;game.onlineState=null;game.onlineObserved=0;game.onlineClock=null;game.replayDone=false;game.connectionMessage='';
const phaseTransitions=createPhaseTransitions($);
const finishBuffer=createFinishBuffer(),defeatTracker=createDefeatTracker(),healthTrails=createHealthTrails(),healingReadouts=createHealingReadouts(); game.finale=null;game.finaleFrame=0;game.previousMotion=null;game.visualBattle=null;
game.localCombatStart=0;
const animationMotion=createAnimationMotion({chooseEmote:(u,group,n)=>standees.emoteFor(u,group,game.match?.round,n)});
game.draftAssignment=null;
game.initialTypes=[];game.draftArchive=[];game.advancedOpen=false;game.effects=[];game.dotReadouts=new Map();game.match=null;game.battle=null;game.chosen=null;game.last=0;game.acc=0;game.view='mode';game.lastResult=null;game.completedDraft=null;game.inspected=null;
game.pendingDraft=null;
game.historyUI=null;game.accountUI=null;game.settingsUI=null;game.settings=loadSettings();game.profile=renderProfile(game.settings);
const particles=createParticles(),particleGPU=createParticleGPU();
// Future vanity loadout adapter: owner/fighter/effect lookup, independent of engine and team colors.
const cosmeticFor=(_owner,_fighter,_effect)=>null;
const appearanceFor=unit=>unit&&game.standeeActive?(standees.projectileAppearance(unit)??5):0;
const frameGate=createFrameGate(),advisor=createPerformanceAdvisor(),combatGovernor=createResourceGovernor(),sceneClock=createSceneClock();
game.combatScale=null;
const chassisPortraits=createChassisPortraits();
const standees=createStandeeRenderer({
 onWallColor:color=>$('gameHud').parentElement.style.setProperty('--wall-color',color),
 onReady:()=>{chassisPortraits.refresh(standees,{force:true});if(game.standeeActive){standees.preview($('standeePreview'));game.draw();}if(game.view!=='fight')game.prepareGraphics(true);}}); game.standeeActive=false;
chassisPortraits.refresh(standees);
game.localOutfit=null;try{game.localOutfit=readArmoryProfile(localStorage);}catch{}
game.warmKey='';game.splashWarmDone=null;
const prewarmer=createGraphicsPrewarmer({onProgress:(done,total)=>{
 if(game.splashWarmDone&&((total>0&&done>=total)||(total===0&&(game.view==='fight'||document.hidden||game.sceneHost?.active)))){const resolve=game.splashWarmDone;game.splashWarmDone=null;resolve(true);}
 const el=$('graphicsLoading');if(!el)return;
 const show=total>0&&done<total&&game.view!=='fight';el.hidden=!show;
 if(show){$('graphicsProgress').max=total;$('graphicsProgress').value=done;}
}});
const audio=createAudioManager({onStatus:message=>{const el=$('audioStatus');if(el)el.textContent=message;}}); game.audioPhase=null;
const music=createMusicManager({onStatus:message=>{const el=$('musicStatus');if(el)el.textContent=message;}});
game.installAudioLifecycle();
const ambient=createAmbientIdle({onDim:dimmed=>{document.documentElement.dataset.ambientDim=String(dimmed);}});
const wakeLock=createScreenWakeLock({onStatus:state=>{$('wakeStatus').textContent=({active:'Screen is being kept awake.',idle:'Active during matches and matchmaking, or in fullscreen Ambient Mode.',unsupported:'Screen wake lock is not supported by this browser.',unavailable:'Screen wake lock unavailable; your device sleep settings apply.'})[state];}});
game.installWakeLifecycle();
game.enduranceStepping=false;game.enduranceSeed=8127;
game.installGraphicsRecovery();
const telemetryUI=createGameTelemetry({$,getActivity:()=>({mode:game.mode,view:game.view,match:game.match,localSeat:game.localSeat}),getOnline:()=>game.online,
 scenePending:()=>game.sceneHost?.pending,isArmoryBusy:armoryBusy,discoverQuick:()=>game.discoverQuick(),syncWake:game.syncWake});
const {analytics,draftStatsPreference,maybeShowTelemetryNotice,syncAnalytics}=telemetryUI;
function log(s){const d=document.createElement('div');d.textContent=s;$('log').prepend(d);while($('log').children.length>60)$('log').lastChild.remove()}
const connectionHud=createConnectionHud({$,getOnline:()=>game.online});
const {setHudConnection,checkServerHealth,setConnectionNotice}=connectionHud;
const tutorialOfferKey='ab-tutorial-invited-v1';
game.tutorialOffered=false;game.tutorialBriefedRound=0;
const matchMenu=createMatchMenu({$,activeMatchView:game.activeMatchView,getOnline:()=>game.online,getMode:()=>game.mode,openProfile:publicProfile=>game.recognitionUI?.openPublic(publicProfile)});
const openMatchMenu=matchMenu.open;
const {clearDraftFeedback,draftTransfer,draftConfirmed}=createDraftFeedback({$,audio,getReducedMotion:()=>game.settings.reducedMotion});
game.draftScrollKey=null;
game.installOrientationLayout();
// Remeasure the shared board on physical viewport changes.
game.boardResizeFrame=0;
game.installBoardResize();
const championScene={get playing(){return !!game.championPreview&&!!game.menuDemo?.playing;},draw(alpha=1,summon=null){if(game.championPreview)game.menuDemo.draw(alpha,summon);else game.drawChampionStable(summon);},frame(now){if(game.championPreview)game.menuDemo.frame(now);},refresh(){if(game.championPreview)game.menuDemo.refresh();else game.drawChampionStable();}};
game.liveStandingsFocus=null;game.returnToLiveStandings=false;
game.inspectPage='stats';game.recentCombatEvents=[];
const combatLogUI=createCombatLogView({$,renderEvents:refreshCombatEvents,request:path=>new QuickClient().request(path,'GET',undefined,null)});
$('reviewCombatLog').onclick=()=>combatLogUI.open();$('reviewCombatLogAdvanced').onclick=()=>combatLogUI.open();
game.installArenaInteraction();
game.installMatchBindings();
game.mountMenuSurfaces();
game.menuDemo=createMenuScene({canvas,standees,settingsFor:()=>game.settings,profileFor:()=>game.profile,illustratedFor:()=>game.standeeActive,colors:COLORS,storage:menuStorage,seedFor:game.freshSeed,particleGPU,onMilestone:kills=>game.recognitionUI?.courtyard(kills),onPlaybackChange:()=>{game.syncChampionsButton();if(menuViewport())game.restartFrame();}});
game.registerGameAssets();
game.installAssetQA();
game.installMenuVisibility();
game.installNavigationBindings();
game.applyGraphics(game.settings);game.reset();game.installGameUI();const resumeToken=savedSession(); game.discovering=false;telemetryUI.setReady(typeof window!=='undefined');if(!resumeToken)maybeShowTelemetryNotice();
game.installNetworkRecovery();
game.startBoot();




