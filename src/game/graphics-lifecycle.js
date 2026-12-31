import {resolveTeamTints} from '../team-tints.js?v=tints622';
// graphics lifecycle for the persistent game controller.
import {sceneFps} from '../browser/resource-governor.js?v=2026-12-20-population-rate-6122';
import {fullFieldBacking} from '../browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {reloadEquippedArena,setArenaSkin} from '../browser/arena-skin.js?v=b2-ground';
import {readArmoryProfile,showArmoryOutfits,defaultArmoryProfile} from '../armory-outfit.js?v=headwear-fit-642';
import {ARENAS} from '../simulation.js?v=engine-360-r16';
import {ARENA_HEADROOM,renderProfile} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {ambientEligible} from '../browser/ambient-idle.js?v=2026-12-20-population-rate-6122';
import {shouldKeepAwake} from '../wake-lock.js?v=2026-12-20-population-rate-6122';
import {draftWarmPieces} from '../browser/graphics-prewarm.js?v=2026-12-20-population-rate-6122';
import {buffWarmTasks} from '../browser/vfx-buff-glyphs.js?v=b3-621';
import {weaponWarmTasks} from '../browser/weapon-glow.js?v=2026-12-20-population-rate-6122';
import {particleWarmTasks} from '../browser/vfx-particles.js?v=b3-621';
import {summonWarmTasks} from '../browser/summoning.js?v=2026-12-20-population-rate-6122';
import {courtyardWarmTasks} from '../browser/courtyard-ambient.js?v=b2-decor';
import {groundWarmTasks} from '../browser/ground-lighting.js?v=b3-621';
// Canvas 2D source images survive suspension, but derived GPU-backed canvases
// can lose their pixels while their JS cache entries remain valid.
export function createArenaRecovery(game,{now=()=>Date.now(),minSuspensionMs=10000}={}){
 let suspendedAt=null,pending=false;
 function suspend(){if(suspendedAt===null)suspendedAt=now();}
 function lost(){pending=true;}
 function resume({hidden=false,force=false}={}){
  if(force)pending=true;
  if(hidden)return false;
  const prolonged=suspendedAt!==null&&now()-suspendedAt>=minSuspensionMs;
  suspendedAt=null;
  if(prolonged)pending=true;
  if(game.ctx.isContextLost?.()){pending=true;return false;}
  if(!pending)return false;
  game.prewarmer.stop();game.warmKey='';
  // The shared owner clears terrain, obstacles, tinted atlases and pose frames.
  // Source images, outfits, encounter state and particle pools stay intact.
  game.standees.trim('pressure');
  game.canvas.width=game.canvas.width;
  game.portraitCamera.invalidate();
  pending=false;
  return true;
 }
 return {suspend,lost,resume};
}
export function createGameGraphicsLifecycle(game){
function combatProfile(safe=false){const p=game.combatGovernor.profile(renderProfile(game.settings),'combat',{safeScale:safe});if(safe)game.combatScale=p.scale;else if(game.combatScale!==null)p.scale=game.combatScale;return p;}
function syncArmory(){
 // Quick Play uses the server's immutable match snapshot; never overwrite local equipment.
 if(game.mode==='quick'&&game.onlineState?.status==='matched')setArenaSkin(game.onlineState?.arenaHost?.selection||{skin:'courtyard'},{persist:false});else reloadEquippedArena();
 const shared=game.mode==='quick'&&Array.isArray(game.onlineState?.outfits)?game.onlineState.outfits:null;
 const values=shared||[game.localOutfit||defaultArmoryProfile(),null,null,null],seat=shared&&Number.isInteger(game.onlineState?.seat)?game.onlineState.seat:0;
 const palette=resolveTeamTints(values),colors=game.COLORS;
 const tintChanged=Array.isArray(colors)&&palette.some((color,i)=>color!==colors[i]);
 if(tintChanged)colors.splice(0,colors.length,...palette);
 const changed=game.standees.setArmoryOutfits(values,seat);
 const enabled=game.standees.setArmoryEnabled(showArmoryOutfits(game.settings.theme,game.menuViewport()?'solo':game.mode,shared));
 if(changed||enabled||tintChanged)game.chassisPortraits.refresh(game.standees,{force:true});
}
function prepareGraphics(force=false){
 if(game.sceneHost?.active||game.armoryScene||game.view==='fight'||document.hidden){game.prewarmer.stop();game.warmKey='';return;}
 const drafting=game.view==='draft'&&game.match, pieces=drafting?draftWarmPieces(game.match,game.COLORS):[];
 const arena=drafting?ARENAS[(game.match.round-1)%ARENAS.length]:null;
 const key=JSON.stringify([game.settings.preset,game.settings.frameRate,game.settings.theme,game.settings.reducedMotion,game.match?.seed,arena?.name,pieces]);
 if(!force&&key===game.warmKey)return;game.warmKey=key;
 game.standees.setAppearanceSeed(game.match?.seed);
 const tasks=[...buffWarmTasks(),...weaponWarmTasks(),...groundWarmTasks(),...courtyardWarmTasks(),...summonWarmTasks(game.COLORS)];
 if(!game.settings.reducedMotion){tasks.push(()=>game.particleGPU.prepare(game.profile.scale,game.standeeActive?ARENA_HEADROOM:0),...particleWarmTasks());}
 if(game.standeeActive&&drafting)tasks.push(...game.standees.warmTasks(pieces,arena,game.profile.grid,game.profile.scale,true));
 game.prewarmer.start(tasks);
}
function installAudioLifecycle(){
game.audio.configure(game.settings);game.music.configure(game.settings);
document.addEventListener?.('pointerup',()=>{game.audio.unlock();game.music.unlock();});
document.addEventListener?.('keydown',()=>{game.audio.unlock();game.music.unlock();});
document.addEventListener?.('click',()=>{game.audio.unlock();game.music.unlock();},true);
document.addEventListener?.('visibilitychange',()=>{game.audio.visibility(document.hidden);game.music.visibility(document.hidden);});
globalThis.addEventListener?.('pagehide',()=>{game.audio.visibility(true);game.music.visibility(true);});
globalThis.addEventListener?.('pageshow',()=>{game.audio.visibility(document.hidden);game.music.visibility(document.hidden);try{game.localOutfit=readArmoryProfile(localStorage);}catch{}syncArmory();});
document.addEventListener?.('click',e=>{const b=e.target?.closest?.('button');const draftAdvance=b?.id==='advance'&&game.view==='draft';if(b&&!b.disabled&&b.id!=='previewSound')game.audio.unlock().then(ok=>{if(ok)game.audio.play(b.id==='advance'&&!draftAdvance?'confirm':'click');});},true);
}
function syncWake(retry=false){if(game.sceneHost?.active||game.armoryScene){game.ambient.update(false);game.wakeLock.update(false);return;}const fullscreen=!!document.fullscreenElement,eligible=ambientEligible({enabled:game.settings.ambientMode,livingMenu:game.settings.livingMenu,fullscreen,hidden:document.hidden,phase:game.championSceneActive?'codex':game.codexPlayer?.active?'codex':game.view});game.ambient.update(eligible);game.wakeLock.update(shouldKeepAwake({enabled:game.settings.keepAwake,hidden:document.hidden,phase:game.view,paused:false,ambient:eligible}),{retry});}
function installWakeLifecycle(){
for(const event of ['pointerdown','pointermove','keydown','wheel','touchstart'])document.addEventListener?.(event,()=>game.ambient.activity(),{capture:true,passive:true});
document.addEventListener?.('pointerdown',()=>syncWake(true));
document.addEventListener?.('fullscreenchange',()=>syncWake());
 // Fullscreen is explicit, orientation-neutral, and never changes engine state.
 const fullscreenToggle=game.$('fullscreenToggle');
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
globalThis.addEventListener?.('pagehide',()=>{game.ambient.update(false);game.wakeLock.update(false);});
globalThis.addEventListener?.('pageshow',()=>syncWake());
}
function applyGraphics(value){const changed=game.settings.preset!==value.preset||game.settings.frameRate!==value.frameRate||game.settings.theme!==value.theme||game.settings.reducedMotion!==value.reducedMotion||game.settings.livingMenu!==value.livingMenu;game.settings=value;game.$('layout').dataset.staticUi=String(value.reducedMotion);if(value.reducedMotion)game.phaseTransitions.cancel();game.audio.configure(value);game.music.configure(value);if(!changed&&game.audioPhase!==null){syncWake();return;}game.combatGovernor.reset();game.combatScale=null;game.profile=renderProfile(value);syncArmory();game.standeeActive=game.settings.theme!=='classic'&&game.standees.available();if(game.standeeActive)game.standees.preview(game.$('standeePreview'));game.$('standeePreview').hidden=!game.standeeActive;fullFieldBacking(game.canvas,game.profile.scale,game.standeeActive?ARENA_HEADROOM:0);game.canvas.dataset.wall=game.standeeActive?'true':'false';game.portraitCamera.invalidate();game.effects=[];game.particles.clear();game.dotReadouts.clear();game.healingReadouts.clear();game.frameGate.reset();game.advisor.reset();game.draw();game.menuDemo?.refresh();syncWake();prepareGraphics(true);}
function stopFrame(){game.sceneClock.cancel();}
function scheduleFrame(){
 if(game.enduranceStepping||document.hidden)return;
 if(game.sceneHost?.active){game.sceneClock.schedule(game.loop,{active:game.sceneHost.playing,fps:game.sceneHost.targetFps,sleep:true});return;}
 if(game.menuViewport()){const scene=game.currentMenuScene(),spectating=scene===game.menuDemo&&game.menuDemo?.championsActive,fps=game.sceneHandoff?60:(spectating||game.codexPlayer?.active||game.armoryScene)?(scene.targetFps||game.profile.fps):sceneFps('menu',game.profile.fps);game.sceneClock.schedule(game.loop,{active:!!game.canvas.ownerDocument&&!!(game.sceneHandoff||scene?.playing),fps,sleep:!game.sceneHandoff&&(!spectating||fps===20)});return;}
 if(game.view==='intro'){game.sceneClock.schedule(game.loop,{active:!!game.canvas.ownerDocument});return;}
 if(game.view==='fight'&&!game.replayDone)game.sceneClock.schedule(game.loop,{fps:game.profile.fps,sleep:game.profile.fps===20});
}
function restartFrame(){stopFrame();game.last=performance.now();game.frameGate.reset();game.advisor.reset();game.combatGovernor.suspend();scheduleFrame();}
function installGraphicsRecovery(){
const recovery=createArenaRecovery(game);
function recoverAndDraw(force=false){
 if(recovery.resume({hidden:document.hidden,force})){game.draw();restartFrame();}
}
game.canvas.addEventListener?.('contextlost',recovery.lost);
game.canvas.addEventListener?.('contextrestored',()=>recoverAndDraw(true));
globalThis.addEventListener?.('pagehide',recovery.suspend);
globalThis.addEventListener?.('pageshow',event=>{if(event.persisted)recoverAndDraw(true);else recoverAndDraw();});
globalThis.addEventListener?.('blur',recovery.suspend);
globalThis.addEventListener?.('focus',()=>recoverAndDraw());
document.addEventListener?.('visibilitychange',()=>{syncWake();if(document.hidden)recovery.suspend();else{if(!recovery.resume())game.portraitCamera.invalidate();}if(game.sceneHost?.active){if(document.hidden)stopFrame();else{game.sceneHost.resume();game.sceneHost.draw();restartFrame();}return;}if(document.hidden){game.phaseTransitions.cancel();stopFrame();game.prewarmer.stop();game.warmKey='';if(game.finale)game.finishFinale();}else if(game.menuViewport()){if(game.armoryScene){game.armoryScene.refresh();restartFrame();}else if(game.championSceneActive){game.championScene.refresh();restartFrame();}else if(game.codexPlayer?.active){game.codexPlayer.refresh();restartFrame();}else game.menuDemo?.refresh();}else if(game.view==='fight'){game.draw();restartFrame();}else{if(game.view==='intro'){game.draw();restartFrame();}else if(game.view==='draft'||game.view==='results')game.draw();prepareGraphics();}});
}

return {combatProfile,syncArmory,prepareGraphics,installAudioLifecycle,syncWake,installWakeLifecycle,applyGraphics,stopFrame,scheduleFrame,restartFrame,installGraphicsRecovery};
}
