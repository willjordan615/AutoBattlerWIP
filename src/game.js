// Composition root: one authoritative browser match and persistent arena. Feature controllers receive live references, never copies of match state.
import {createResourceGovernor,createSceneClock} from './browser/resource-governor.js?v=2026-12-13-recruit-catchup-614';
import {createAssetLifecycle} from './browser/asset-lifecycle.js?v=2026-12-13-recruit-catchup-614';
import {TEAM_COLORS} from './browser/render-surface.js?v=2026-12-13-recruit-catchup-614';
import {readArmoryProfile} from './armory-outfit.js?v=2026-12-13-recruit-catchup-614';
import {createChassisPortraits} from './browser/chassis-portraits.js?v=2026-12-13-recruit-catchup-614';
import {QuickClient,savedSession} from './quick-client.js?v=arena-hosting-1';
import {createOpeningPresentation} from './browser/opening-presentation.js?v=2026-12-13-recruit-catchup-614';
import {createGameTelemetry} from './browser/game-telemetry.js?v=2026-12-13-recruit-catchup-614';
import {loadSettings,renderProfile,createFrameGate,createPerformanceAdvisor} from './performance-settings.js?v=2026-12-13-recruit-catchup-614';
import {createAmbientIdle} from './browser/ambient-idle.js?v=2026-12-13-recruit-catchup-614';
import {createScreenWakeLock} from './wake-lock.js?v=2026-12-13-recruit-catchup-614';
import {createStandeeRenderer} from './standee-renderer.js?v=2026-12-13-recruit-catchup-614';
import {createAudioManager} from './audio-manager.js?v=2026-12-13-recruit-catchup-614';
import {createMusicManager} from './music-manager.js?v=2026-12-13-recruit-catchup-614';
import {createCombatLogView} from './browser/combat-log-view.js?v=combat-log-1';
import {refreshCombatEvents} from './browser/fighter-inspector.js?v=2026-12-13-recruit-catchup-614';
import {createGraphicsPrewarmer} from './browser/graphics-prewarm.js?v=2026-12-13-recruit-catchup-614';
import {createParticles} from './browser/vfx-particles.js?v=2026-12-13-recruit-catchup-614';
import {createParticleGPU} from './browser/vfx-webgl.js?v=2026-12-13-recruit-catchup-614';
import {createAnimationMotion} from './browser/animation-motion.js?v=2026-12-13-recruit-catchup-614';
import {createPhaseTransitions} from './browser/phase-transition.js?v=2026-12-13-recruit-catchup-614';
import {createHealingReadouts} from './browser/healing-readouts.js?v=2026-12-13-recruit-catchup-614';
import {createHealthTrails} from './browser/health-trail.js?v=2026-12-13-recruit-catchup-614';
import {createDefeatTracker} from './browser/defeat-visual.js?v=2026-12-13-recruit-catchup-614';
import {createFinishBuffer} from './browser/victory-replay.js?v=2026-12-13-recruit-catchup-614';
import {createPortraitCamera} from './browser/portrait-camera.js?v=2026-12-13-recruit-catchup-614';
import {createDraftFeedback} from './browser/draft-feedback.js?v=2026-12-13-recruit-catchup-614';
import {createMenuScene} from './browser/menu-scene.js?v=2026-12-13-recruit-catchup-614';
import {createCombatTrays,createConnectionHud,createMatchMenu} from './browser/match-hud.js?v=2026-12-13-recruit-catchup-614';
import {createGameSceneNavigation} from './game/scene-navigation.js?v=2026-12-13-recruit-catchup-614';
import {createGameGraphicsLifecycle} from './game/graphics-lifecycle.js?v=2026-12-13-recruit-catchup-614';
import {createGameTutorialFlow} from './game/tutorial-flow.js?v=2026-12-13-recruit-catchup-614';
import {createGameMatchLifecycle} from './game/match-lifecycle.js?v=2026-12-13-recruit-catchup-614';
import {createGameDraftController} from './game/draft-controller.js?v=2026-12-13-recruit-catchup-614';
import {createGameRoundFinale} from './game/round-finale.js?v=2026-12-13-recruit-catchup-614';
import {createGameViewportLayout} from './game/viewport-layout.js?v=2026-12-13-recruit-catchup-614';
import {createGameMatchScreen} from './game/match-screen.js?v=2026-12-13-recruit-catchup-614';
import {createGameFighterInteraction} from './game/fighter-interaction.js?v=2026-12-13-recruit-catchup-614';
import {createGameCombatVisuals} from './game/combat-visuals.js?v=2026-12-13-recruit-catchup-614';
import {createGameFrameLoop} from './game/frame-loop.js?v=2026-12-13-recruit-catchup-614';
import {createGameQuickSession} from './game/quick-session.js?v=2026-12-13-recruit-catchup-614';
import {createGameDeveloperDiagnostics} from './game/developer-diagnostics.js?v=2026-12-13-recruit-catchup-614';
import {createGameUiBindings} from './game/ui-bindings.js?v=2026-12-13-recruit-catchup-614';
import {createGameBoot} from './game/boot.js?v=2026-12-13-recruit-catchup-614';
import {createGameUiSetup} from './game/ui-setup.js?v=2026-12-13-recruit-catchup-614';
const game={
 get $(){return $;},
 get COLORS(){return COLORS;},
 get MENU_HANDOFF_MS(){return MENU_HANDOFF_MS;},
 get acc(){return acc;},set acc(value){acc=value;},
 get accountUI(){return accountUI;},set accountUI(value){accountUI=value;},
 get activeMatchView(){return activeMatchView;},
 get advancedOpen(){return advancedOpen;},set advancedOpen(value){advancedOpen=value;},
 get advisor(){return advisor;},
 get alignNewDraft(){return alignNewDraft;},
 get ambient(){return ambient;},
 get analytics(){return analytics;},
 get animationMotion(){return animationMotion;},
 get appearanceFor(){return appearanceFor;},
 get applyGraphics(){return applyGraphics;},
 get armoryBusy(){return armoryBusy;},
 get armoryLoading(){return armoryLoading;},set armoryLoading(value){armoryLoading=value;},
 get armoryPrepared(){return armoryPrepared;},set armoryPrepared(value){armoryPrepared=value;},
 get armoryScene(){return armoryScene;},set armoryScene(value){armoryScene=value;},
 get armoryWarm(){return armoryWarm;},set armoryWarm(value){armoryWarm=value;},
 get assetLifecycle(){return assetLifecycle;},
 get audio(){return audio;},
 get audioPhase(){return audioPhase;},set audioPhase(value){audioPhase=value;},
 get battle(){return battle;},set battle(value){battle=value;},
 get boardResizeFrame(){return boardResizeFrame;},set boardResizeFrame(value){boardResizeFrame=value;},
 get cancelFinale(){return cancelFinale;},
 get canvas(){return canvas;},
 get championArriving(){return championArriving;},set championArriving(value){championArriving=value;},
 get championFighter(){return championFighter;},set championFighter(value){championFighter=value;},
 get championFocus(){return championFocus;},set championFocus(value){championFocus=value;},
 get championPreview(){return championPreview;},set championPreview(value){championPreview=value;},
 get championScene(){return championScene;},
 get championSceneActive(){return championSceneActive;},set championSceneActive(value){championSceneActive=value;},
 get championsUI(){return championsUI;},set championsUI(value){championsUI=value;},
 get chassisPortraits(){return chassisPortraits;},
 get checkServerHealth(){return checkServerHealth;},
 get choose(){return choose;},
 get chosen(){return chosen;},set chosen(value){chosen=value;},
 get clearDraftFeedback(){return clearDraftFeedback;},
 get clearHostBanner(){return clearHostBanner;},
 get closeArmory(){return closeArmory;},
 get closeChampionScene(){return closeChampionScene;},
 get closeCodex(){return closeCodex;},
 get closeLiveStandings(){return closeLiveStandings;},
 get codexFocus(){return codexFocus;},set codexFocus(value){codexFocus=value;},
 get codexPlayer(){return codexPlayer;},set codexPlayer(value){codexPlayer=value;},
 get collectEffects(){return collectEffects;},
 get combatGovernor(){return combatGovernor;},
 get combatLogUI(){return combatLogUI;},
 get combatProfile(){return combatProfile;},
 get combatScale(){return combatScale;},set combatScale(value){combatScale=value;},
 get combatTrays(){return combatTrays;},
 get completedDraft(){return completedDraft;},set completedDraft(value){completedDraft=value;},
 get connectQuick(){return connectQuick;},
 get connectionHud(){return connectionHud;},
 get connectionMessage(){return connectionMessage;},set connectionMessage(value){connectionMessage=value;},
 get cosmeticFor(){return cosmeticFor;},
 get create(){return create;},
 get ctx(){return ctx;},
 get currentDraftScout(){return currentDraftScout;},
 get currentMenuScene(){return currentMenuScene;},
 get defeatTracker(){return defeatTracker;},
 get discoverQuick(){return discoverQuick;},
 get discovering(){return discovering;},set discovering(value){discovering=value;},
 get dotReadouts(){return dotReadouts;},set dotReadouts(value){dotReadouts=value;},
 get draftArchive(){return draftArchive;},set draftArchive(value){draftArchive=value;},
 get draftAssignment(){return draftAssignment;},set draftAssignment(value){draftAssignment=value;},
 get draftConfirmed(){return draftConfirmed;},
 get draftScrollKey(){return draftScrollKey;},set draftScrollKey(value){draftScrollKey=value;},
 get draftStatsPreference(){return draftStatsPreference;},
 get draftTransfer(){return draftTransfer;},
 get draw(){return draw;},
 get drawHandoff(){return drawHandoff;},
 get drawOpeningArena(){return drawOpeningArena;},
 get drawOpeningDraft(){return drawOpeningDraft;},
 get effects(){return effects;},set effects(value){effects=value;},
 get endCombat(){return endCombat;},
 get enduranceSeed(){return enduranceSeed;},set enduranceSeed(value){enduranceSeed=value;},
 get enduranceStepping(){return enduranceStepping;},set enduranceStepping(value){enduranceStepping=value;},
 get entranceElapsed(){return entranceElapsed;},
 get estimatedServerTime(){return estimatedServerTime;},
 get finale(){return finale;},set finale(value){finale=value;},
 get finaleFrame(){return finaleFrame;},set finaleFrame(value){finaleFrame=value;},
 get finishBuffer(){return finishBuffer;},
 get finishFinale(){return finishFinale;},
 get finishHandoff(){return finishHandoff;},
 get frameGate(){return frameGate;},
 get gameAssets(){return gameAssets;},
 get handoff(){return handoff;},
 get healingReadouts(){return healingReadouts;},
 get healthTrails(){return healthTrails;},
 get historyUI(){return historyUI;},set historyUI(value){historyUI=value;},
 get initialTypes(){return initialTypes;},set initialTypes(value){initialTypes=value;},
 get inspectPage(){return inspectPage;},set inspectPage(value){inspectPage=value;},
 get inspected(){return inspected;},set inspected(value){inspected=value;},
 get introBoard(){return introBoard;},
 get last(){return last;},set last(value){last=value;},
 get lastResult(){return lastResult;},set lastResult(value){lastResult=value;},
 get leaveQueue(){return leaveQueue;},
 get liveStandingsFocus(){return liveStandingsFocus;},set liveStandingsFocus(value){liveStandingsFocus=value;},
 get liveStandingsOpen(){return liveStandingsOpen;},
 get localCombatStart(){return localCombatStart;},set localCombatStart(value){localCombatStart=value;},
 get localOutfit(){return localOutfit;},set localOutfit(value){localOutfit=value;},
 get localSeat(){return localSeat;},set localSeat(value){localSeat=value;},
 get log(){return log;},
 get loop(){return loop;},
 get match(){return match;},set match(value){match=value;},
 get matchMenu(){return matchMenu;},
 get maybeShowTelemetryNotice(){return maybeShowTelemetryNotice;},
 get menuDemo(){return menuDemo;},set menuDemo(value){menuDemo=value;},
 get menuStorage(){return menuStorage;},
 get menuViewport(){return menuViewport;},
 get mode(){return mode;},set mode(value){mode=value;},
 get music(){return music;},
 get next(){return next;},
 get offerTutorial(){return offerTutorial;},
 get online(){return online;},set online(value){online=value;},
 get onlineClock(){return onlineClock;},set onlineClock(value){onlineClock=value;},
 get onlineObserved(){return onlineObserved;},set onlineObserved(value){onlineObserved=value;},
 get onlineState(){return onlineState;},set onlineState(value){onlineState=value;},
 get openArmory(){return openArmory;},
 get openChampionScene(){return openChampionScene;},
 get openCodex(){return openCodex;},
 get openLiveStandings(){return openLiveStandings;},
 get openMatchMenu(){return openMatchMenu;},
 get openSideScene(){return openSideScene;},
 get opening(){return opening;},
 get openingElapsed(){return openingElapsed;},
 get openingFormationForMatch(){return openingFormationForMatch;},
 get particleGPU(){return particleGPU;},
 get particles(){return particles;},
 get pendingDraft(){return pendingDraft;},set pendingDraft(value){pendingDraft=value;},
 get phaseTransitions(){return phaseTransitions;},
 get portraitCamera(){return portraitCamera;},
 get prepareGraphics(){return prepareGraphics;},
 get presentResult(){return presentResult;},
 get previousMotion(){return previousMotion;},set previousMotion(value){previousMotion=value;},
 get prewarmer(){return prewarmer;},
 get processBots(){return processBots;},
 get profile(){return profile;},set profile(value){profile=value;},
 get queueChassis(){return queueChassis;},set queueChassis(value){queueChassis=value;},
 get queueStats(){return queueStats;},
 get recentCombatEvents(){return recentCombatEvents;},set recentCombatEvents(value){recentCombatEvents=value;},
 get recognitionUI(){return recognitionUI;},set recognitionUI(value){recognitionUI=value;},
 get render(){return render;},
 get renderDraftHistory(){return renderDraftHistory;},
 get renderDraftSquad(){return renderDraftSquad;},
 get renderInspector(){return renderInspector;},
 get renderStandings(){return renderStandings;},
 get replayDone(){return replayDone;},set replayDone(value){replayDone=value;},
 get requestArmoryExit(){return requestArmoryExit;},
 get requestRestart(){return requestRestart;},
 get reset(){return reset;},
 get restartFrame(){return restartFrame;},
 get resumeSolo(){return resumeSolo;},
 get resumeToken(){return resumeToken;},
 get returnToLiveStandings(){return returnToLiveStandings;},set returnToLiveStandings(value){returnToLiveStandings=value;},
 get sceneClock(){return sceneClock;},
 get sceneHandoff(){return sceneHandoff;},set sceneHandoff(value){sceneHandoff=value;},
 get sceneHost(){return sceneHost;},set sceneHost(value){sceneHost=value;},
 get scheduleFrame(){return scheduleFrame;},
 get selectFighter(){return selectFighter;},
 get setConnectionNotice(){return setConnectionNotice;},
 get setHudConnection(){return setHudConnection;},
 get settings(){return settings;},set settings(value){settings=value;},
 get settingsUI(){return settingsUI;},set settingsUI(value){settingsUI=value;},
 get showDraftDetails(){return showDraftDetails;},
 get showHostBanner(){return showHostBanner;},
 get showResult(){return showResult;},
 get showTutorialBriefing(){return showTutorialBriefing;},
 get splashWarmDone(){return splashWarmDone;},set splashWarmDone(value){splashWarmDone=value;},
 get stageHighlighted(){return stageHighlighted;},
 get standeeActive(){return standeeActive;},set standeeActive(value){standeeActive=value;},
 get standees(){return standees;},
 get startArrival(){return startArrival;},
 get startCombat(){return startCombat;},
 get startFinale(){return startFinale;},
 get startIntroViewport(){return startIntroViewport;},
 get startTutorial(){return startTutorial;},
 get step(){return step;},
 get stopFrame(){return stopFrame;},
 get syncAnalytics(){return syncAnalytics;},
 get syncArmory(){return syncArmory;},
 get syncChampionsButton(){return syncChampionsButton;},
 get syncCombatTray(){return syncCombatTray;},
 get syncDraftStage(){return syncDraftStage;},
 get syncEventTray(){return syncEventTray;},
 get syncMenuViewport(){return syncMenuViewport;},
 get syncPortraitCamera(){return syncPortraitCamera;},
 get syncResultHeading(){return syncResultHeading;},
 get syncWake(){return syncWake;},
 get takePick(){return takePick;},
 get tutorialBriefedRound(){return tutorialBriefedRound;},set tutorialBriefedRound(value){tutorialBriefedRound=value;},
 get tutorialOfferKey(){return tutorialOfferKey;},
 get tutorialOffered(){return tutorialOffered;},set tutorialOffered(value){tutorialOffered=value;},
 get updateHandoff(){return updateHandoff;},
 get updateIntroViewport(){return updateIntroViewport;},
 get updateOnlineClock(){return updateOnlineClock;},
 get view(){return view;},set view(value){view=value;},
 get visualBattle(){return visualBattle;},set visualBattle(value){visualBattle=value;},
 get wakeLock(){return wakeLock;},
 get warmArmory(){return warmArmory;},
 get warmArmoryIdle(){return warmArmoryIdle;},
 get warmKey(){return warmKey;},set warmKey(value){warmKey=value;},
};
const {warmArmory,warmArmoryIdle,openArmory,requestArmoryExit,closeArmory,openSideScene,currentMenuScene,handoffPose,drawHandoff,finishHandoff,startArrival,handoff,updateHandoff,openChampionScene,closeChampionScene,liveStandingsOpen,openLiveStandings,closeLiveStandings,openCodex,closeCodex,syncChampionsButton}=createGameSceneNavigation(game);
const {combatProfile,syncArmory,prepareGraphics,installAudioLifecycle,syncWake,installWakeLifecycle,applyGraphics,stopFrame,scheduleFrame,restartFrame,installGraphicsRecovery}=createGameGraphicsLifecycle(game);
const {showTutorialBriefing,rememberTutorialOffer,offerTutorial,startTutorial}=createGameTutorialFlow(game);
const {checkpoint,resumeSolo,reset,activeMatchView,requestRestart,playAgain,freshSeed,create,processBots,startCombat,endCombat,showResult,presentResult,next}=createGameMatchLifecycle(game);
const {stageHighlighted,choose,submitOnlineDraft,takePick,showDraftDetails,currentDraftScout,renderDraftSquad,cycleDraftScout}=createGameDraftController(game);
const {cancelFinale,finishFinale,startFinale}=createGameRoundFinale(game);
const {alignNewDraft,installOrientationLayout,installBoardResize,syncResultHeading,syncMenuViewport,syncDraftStage,renderDraftHistory,renderStandings}=createGameViewportLayout(game);
const {button,render}=createGameMatchScreen(game);
const {selectFighter,clearFighter,renderInspector,installArenaInteraction}=createGameFighterInteraction(game);
const {collectEffects,drawEffects,drawMovement,syncPortraitCamera,drawChampionStable,draw}=createGameCombatVisuals(game);
const {entranceElapsed,step,loop}=createGameFrameLoop(game);
const {discoverQuick,installNetworkRecovery,estimatedServerTime,queueStats,updateOnlineClock,leaveQueue,connectQuick}=createGameQuickSession(game);
const {registerGameAssets,installAssetQA}=createGameDeveloperDiagnostics(game);
const {installMatchBindings,mountMenuSurfaces,installMenuVisibility,installNavigationBindings}=createGameUiBindings(game);
const {startBoot}=createGameBoot(game);
const {installGameUI}=createGameUiSetup(game);
const $=id=>document.getElementById(id),canvas=$('arena'),ctx=canvas.getContext('2d');
let menuDemo=null,recognitionUI=null,codexPlayer=null,codexFocus=null,sceneHandoff=null;
const introBoard=()=>!!opening.viewport&&(view==='intro'||view==='draft'&&mode!=='tutorial');
const menuStorage={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)};
const COLORS=TEAM_COLORS;
const opening=createOpeningPresentation({$,canvas,ctx,COLORS,getState:()=>({match,onlineState,localSeat,standeeActive,standees,settings,profile}),
 estimatedServerTime,syncPortraitCamera,currentDraftScout,appearanceFor:unit=>appearanceFor(unit)});
const {startIntroViewport,openingElapsed,updateIntroViewport,openingFormationForMatch,drawOpeningArena,drawOpeningDraft,clearHostBanner,showHostBanner}=opening;
const portraitCamera=createPortraitCamera({canvas,layout:$('layout'),button:$('cameraToggle'),map:$('cameraMap'),label:$('cameraLabel')});
$('cameraToggle').onclick=()=>{portraitCamera.toggle();draw();};
const combatTrays=createCombatTrays({$,getView:()=>view,getReducedMotion:()=>settings.reducedMotion,
 refreshEvents:()=>refreshCombatEvents($('combatEventFeed'),combatLogUI.live(battle,recentCombatEvents)),
 refreshInspector:renderInspector,onLayoutChange:()=>{portraitCamera.invalidate();draw();}});
const {syncEventTray,syncCombatTray}=combatTrays;
let queueChassis='bruiser';
const menuViewport=()=>view==='mode'||view==='queue';
let sceneHost=null,armoryScene=null,armoryPrepared=null,armoryLoading=false,armoryWarm=null;
const MENU_HANDOFF_MS=150;
const armoryBusy=()=>!!(armoryScene||armoryPrepared||armoryLoading);
const assetLifecycle=createAssetLifecycle({canTrim:()=>!sceneHost?.pending&&!armoryBusy()&&!sceneHandoff&&!codexPlayer?.active&&['mode','options'].includes(view)});
export const gameAssets={snapshot:()=>assetLifecycle.snapshot(),cleanup:(level='warm',reason='manual')=>assetLifecycle.cleanup(level,reason)};
let championsUI=null,championSceneActive=false,championFocus=null,championPreview=null,championFighter=0,championArriving=false;
let mode='solo',localSeat=0,online=null,onlineState=null,onlineObserved=0,onlineClock=null,replayDone=false,connectionMessage='';
const phaseTransitions=createPhaseTransitions($);
const finishBuffer=createFinishBuffer(),defeatTracker=createDefeatTracker(),healthTrails=createHealthTrails(),healingReadouts=createHealingReadouts();let finale=null,finaleFrame=0,previousMotion=null,visualBattle=null;
let localCombatStart=0;
const animationMotion=createAnimationMotion({chooseEmote:(u,group,n)=>standees.emoteFor(u,group,match?.round,n)});
let draftAssignment=null;
let initialTypes=[],draftArchive=[],advancedOpen=false,effects=[],dotReadouts=new Map(),match=null,battle=null,chosen=null,last=0,acc=0,view='mode',lastResult=null,completedDraft=null,inspected=null;
let pendingDraft=null;
let historyUI=null,accountUI=null,settingsUI=null,settings=loadSettings(),profile=renderProfile(settings);
const particles=createParticles(),particleGPU=createParticleGPU();
// Future vanity loadout adapter: owner/fighter/effect lookup, independent of engine and team colors.
const cosmeticFor=(_owner,_fighter,_effect)=>null;
const appearanceFor=unit=>unit&&standeeActive?(standees.projectileAppearance(unit)??5):0;
const frameGate=createFrameGate(),advisor=createPerformanceAdvisor(),combatGovernor=createResourceGovernor(),sceneClock=createSceneClock();
let combatScale=null;
const chassisPortraits=createChassisPortraits();
const standees=createStandeeRenderer({onReady:()=>{chassisPortraits.refresh(standees,{force:true});if(standeeActive){standees.preview($('standeePreview'));draw();}if(view!=='fight')prepareGraphics(true);}});let standeeActive=false;
chassisPortraits.refresh(standees);
let localOutfit=null;try{localOutfit=readArmoryProfile(localStorage);}catch{}
let warmKey='',splashWarmDone=null;
const prewarmer=createGraphicsPrewarmer({onProgress:(done,total)=>{
 if(splashWarmDone&&((total>0&&done>=total)||(total===0&&(view==='fight'||document.hidden||sceneHost?.active)))){const resolve=splashWarmDone;splashWarmDone=null;resolve(true);}
 const el=$('graphicsLoading');if(!el)return;
 const show=total>0&&done<total&&view!=='fight';el.hidden=!show;
 if(show){$('graphicsProgress').max=total;$('graphicsProgress').value=done;}
}});
const audio=createAudioManager({onStatus:message=>{const el=$('audioStatus');if(el)el.textContent=message;}});let audioPhase=null;
const music=createMusicManager({onStatus:message=>{const el=$('musicStatus');if(el)el.textContent=message;}});
installAudioLifecycle();
const ambient=createAmbientIdle({onDim:dimmed=>{document.documentElement.dataset.ambientDim=String(dimmed);}});
const wakeLock=createScreenWakeLock({onStatus:state=>{$('wakeStatus').textContent=({active:'Screen is being kept awake.',idle:'Active during matches and matchmaking, or in fullscreen Ambient Mode.',unsupported:'Screen wake lock is not supported by this browser.',unavailable:'Screen wake lock unavailable; your device sleep settings apply.'})[state];}});
installWakeLifecycle();
let enduranceStepping=false,enduranceSeed=8127;
installGraphicsRecovery();
const telemetryUI=createGameTelemetry({$,getActivity:()=>({mode,view,match,localSeat}),getOnline:()=>online,
 scenePending:()=>sceneHost?.pending,isArmoryBusy:armoryBusy,discoverQuick:()=>discoverQuick(),syncWake});
const {analytics,draftStatsPreference,maybeShowTelemetryNotice,syncAnalytics}=telemetryUI;
function log(s){const d=document.createElement('div');d.textContent=s;$('log').prepend(d);while($('log').children.length>60)$('log').lastChild.remove()}
const connectionHud=createConnectionHud({$,getOnline:()=>online});
const {setHudConnection,checkServerHealth,setConnectionNotice}=connectionHud;
const tutorialOfferKey='ab-tutorial-invited-v1';
let tutorialOffered=false,tutorialBriefedRound=0;
const matchMenu=createMatchMenu({$,activeMatchView,getOnline:()=>online,getMode:()=>mode,openProfile:profile=>recognitionUI?.openPublic(profile)});
const openMatchMenu=matchMenu.open;
const {clearDraftFeedback,draftTransfer,draftConfirmed}=createDraftFeedback({$,audio,getReducedMotion:()=>settings.reducedMotion});
let draftScrollKey=null;
installOrientationLayout();
// Remeasure the shared board on physical viewport changes.
let boardResizeFrame=0;
installBoardResize();
const championScene={get playing(){return !!championPreview&&!!menuDemo?.playing;},draw(alpha=1,summon=null){if(championPreview)menuDemo.draw(alpha,summon);else drawChampionStable(summon);},frame(now){if(championPreview)menuDemo.frame(now);},refresh(){if(championPreview)menuDemo.refresh();else drawChampionStable();}};
let liveStandingsFocus=null,returnToLiveStandings=false;
let inspectPage='stats',recentCombatEvents=[];
const combatLogUI=createCombatLogView({$,renderEvents:refreshCombatEvents,request:path=>new QuickClient().request(path,'GET',undefined,null)});
$('reviewCombatLog').onclick=()=>combatLogUI.open();$('reviewCombatLogAdvanced').onclick=()=>combatLogUI.open();
installArenaInteraction();
// Damage and impact animations are generated by authoritative combat events.
// Live projectiles are rendered directly from the engine, never faked as hitscan.
installMatchBindings();
mountMenuSurfaces();
menuDemo=createMenuScene({canvas,standees,settingsFor:()=>settings,profileFor:()=>profile,illustratedFor:()=>standeeActive,colors:COLORS,storage:menuStorage,seedFor:freshSeed,particleGPU,onMilestone:kills=>recognitionUI?.courtyard(kills),onPlaybackChange:()=>{syncChampionsButton();if(menuViewport())restartFrame();}});
registerGameAssets();
installAssetQA();

installMenuVisibility();
installNavigationBindings();
applyGraphics(settings);reset();installGameUI();const resumeToken=savedSession();let discovering=false;telemetryUI.setReady(typeof window!=='undefined');if(!resumeToken)maybeShowTelemetryNotice();
installNetworkRecovery();

startBoot();



