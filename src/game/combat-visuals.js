// combat visuals for the persistent game controller.
import {visualCue} from '../browser/visual-cues.js?v=2026-12-18-movement-efficiency-6114';
import {fullFieldBacking} from '../browser/render-surface.js?v=2026-12-18-movement-efficiency-6114';
import {resolveArmoryOutfit} from '../armory-outfit.js?v=2026-12-18-movement-efficiency-6114';
import {STEP,tick} from '../simulation.js?v=engine-360-r16';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
import {confirmedResultScene} from '../browser/results-view.js?v=2026-12-18-movement-efficiency-6114';
import {drawCombatEffects,drawMovementEffects} from '../browser/effects-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {drawParticles2D} from '../browser/vfx-particles.js?v=2026-12-18-movement-efficiency-6114';
import {liveRenderBattle} from '../browser/render-interpolation.js?v=2026-12-18-movement-efficiency-6114';
import {drawArena} from '../browser/arena-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {draftTableau,draftSceneCamera,drawDraftSlotLabels} from '../browser/draft-scene.js?v=2026-12-18-movement-efficiency-6114';
export function createGameCombatVisuals(game){
function collectEffects(flush=false){
 if(!game.battle)return;
 const now=game.battle.time;
 game.effects=game.effects.filter(e=>e.kind!=='defeat'||now-e.born<e.duration);
 const defeated=game.defeatTracker.sync(game.battle);game.effects.push(...defeated);
 game.standees.setAppearanceSeed(game.match?.seed);game.particles.sync(game.visualBattle||game.battle,game.profile,{battleIdentity:game.battle,appearance:game.appearanceFor,cosmetics:game.cosmeticFor,reducedMotion:game.settings.reducedMotion,standeeActive:game.standeeActive,animate:!game.settings.reducedMotion&&game.profile.qualityFps>20,resolveWeapon:game.standees.weaponPoint,resolveProjectile:game.standees.projectileSocket});
 if(!document.hidden&&Number(game.$('speed').value||1)===1&&(!game.online||Math.floor((game.estimatedServerTime()-game.onlineState.startedAt)/(STEP*1000))-game.battle.tick<=3))game.audio.events(game.battle.visualEvents);
 for(const e of game.battle.visualEvents||[]){
  if(!game.profile.damageNumbers&&(e.kind==='dotDamage'||e.kind==='damage'))continue;
  if(!game.profile.afterimages&&e.kind==='mobility')continue;
  if(game.profile.qualityFps===20&&e.kind==='wallImpact')continue;
  if(e.kind==='dotDamage'){
   // Gather fractional ticks per victim into readable, infrequent totals.
   const previous=game.dotReadouts.get(e.targetId);
   const entry=previous||{value:0,x:e.x,y:e.y,owner:e.owner,lastShown:now};
   entry.value+=e.value;entry.x=e.x;entry.y=e.y;
   game.dotReadouts.set(e.targetId,entry);
  }else if(e.kind==='moduleCue'){
   // DoT absorption can occur every tick; retain a single visible ripple per target.
   if(e.cue==='shieldAbsorb'&&game.effects.some(v=>v.kind==='moduleCue'&&v.targetId===e.targetId&&v.cue==='shieldAbsorb'&&now-v.born<.15))continue;
   const cue=visualCue(e,now,{...game.profile,reducedMotion:game.settings.reducedMotion});if(cue)game.effects.push(cue);
  }else if(e.kind!=='heal'){const cue=visualCue(e,now,{...game.profile,reducedMotion:game.settings.reducedMotion});if(cue)game.effects.push(cue);}
 }
 for(const [id,entry] of game.dotReadouts){
  if(now-entry.lastShown<.4)continue;
  if(entry.value>0){
   game.effects.push({kind:'damage',dot:true,targetId:id,x:entry.x,y:entry.y,
    value:entry.value,owner:entry.owner,born:now,duration:1.1});
  }
  game.dotReadouts.delete(id);
 }
 game.effects.push(...game.healingReadouts.collect(game.battle,{enabled:game.profile.damageNumbers,flush}));
 if(game.effects.length>game.profile.effectLimit){const defeats=game.effects.filter(e=>e.kind==='defeat');game.effects=[...game.effects.filter(e=>e.kind!=='defeat').slice(-Math.max(1,game.profile.effectLimit-defeats.length)),...defeats];}
}
function drawEffects(renderBattle=game.battle){if(game.battle&&game.view==='fight'&&game.particles.active.length){if(!game.particleGPU.draw(game.ctx,game.particles.active,game.profile.scale,game.standeeActive?ARENA_HEADROOM:0))drawParticles2D(game.ctx,game.particles.active);}game.effects=drawCombatEffects({battle:renderBattle,ctx:game.ctx,effects:game.effects,standeeActive:game.standeeActive,standees:game.standees,COLORS:game.COLORS,appearance:game.appearanceFor,cosmetics:game.cosmeticFor,reducedMotion:game.settings.reducedMotion,animate:!game.settings.reducedMotion&&game.profile.qualityFps>20});}
function drawMovement(renderBattle=game.battle){drawMovementEffects({battle:renderBattle,ctx:game.ctx,effects:game.effects,standeeActive:game.standeeActive,standees:game.standees,COLORS:game.COLORS,cosmetics:game.cosmeticFor,animate:!game.settings.reducedMotion&&game.profile.qualityFps>20});}
function syncPortraitCamera(renderBattle,enabled,externalBacking=false){const entrance=enabled?game.entranceElapsed():null;return game.portraitCamera.update({enabled,battle:renderBattle,localSeat:game.localSeat,headroom:game.standeeActive?ARENA_HEADROOM:0,scale:game.profile.scale,reducedMotion:game.settings.reducedMotion,colors:game.COLORS,now:performance.now(),externalBacking,entryProgress:entrance===null?null:Math.min(1,entrance/950)});}
// Presentation-only opening tableau: all four initial fighters, no RNG or simulation.
function drawChampionStable(sceneSummon=null){const entry=game.championPreview,headroom=game.standeeActive?ARENA_HEADROOM:0;fullFieldBacking(game.canvas,game.profile.scale,headroom);const tableau=draftTableau({round:1,players:[{hp:1,squad:entry?.squad||[]}]},0);const seed=entry?Array.from(entry.id).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,1):1;game.standees.setAppearanceSeed(seed);tableau.units=tableau.units.map(u=>({...u,y:265,menuOutfitOverride:entry?.outfit?resolveArmoryOutfit([entry.outfit],seed,0,u.type):undefined}));const camera=null;drawArena({ctx:game.ctx,profile:game.profile,standeeActive:game.standeeActive,standees:game.standees,battle:tableau,COLORS:game.COLORS,localSeat:0,inspected:entry?{owner:0,slot:game.championFighter}:null,settings:{...game.settings,reducedMotion:true},camera,sceneSummon,animatePieces:false,showLabels:false,drawEffects:()=>{}});game.canvas.dataset.championPreview=String(tableau.units.length);}
function draw(alpha=1){if(!game.championSceneActive)delete game.canvas.dataset.championPreview;if(game.sceneHost?.active){game.sceneHost.draw();return;}if(game.view==='draft'&&game.introBoard()){game.drawOpeningDraft();return;}if(game.view==='intro'){game.drawOpeningArena();return;}if(game.menuViewport()){if(game.sceneHandoff){game.drawHandoff(Math.min(1,Math.max(0,(performance.now()-game.sceneHandoff.started)/game.sceneHandoff.duration)));return;}game.currentMenuScene()?.draw(alpha);return;}if(game.finale)return;if(game.view==='results'){syncPortraitCamera(null,false);game.standees.setAppearanceSeed(game.match?.seed);const scene=confirmedResultScene(game.battle,game.lastResult);drawArena({ctx:game.ctx,profile:game.profile,standeeActive:game.standeeActive,standees:game.standees,battle:scene.battle,COLORS:game.COLORS,localSeat:game.localSeat,inspected:scene.confirmed?game.inspected:null,settings:{...game.settings,reducedMotion:true},animatePieces:false,appearance:game.appearanceFor,drawEffects:()=>{}});return;}if(game.view==='draft'){syncPortraitCamera(null,false,true);game.standees.setAppearanceSeed(game.match?.seed);const tableau=draftTableau(game.match,game.localSeat),camera=draftSceneCamera(game.canvas,game.profile.scale);const recipient=Array.from(game.$('squad').children).find(n=>n.dataset.recipient==='true');const selection=recipient?{owner:game.localSeat,slot:Number(recipient.dataset.draftSlot)}:null;drawArena({ctx:game.ctx,profile:game.profile,standeeActive:game.standeeActive,standees:game.standees,battle:tableau,COLORS:game.COLORS,localSeat:game.localSeat,inspected:selection,settings:{...game.settings,reducedMotion:true},animatePieces:false,appearance:game.appearanceFor,camera,drawEffects:()=>{}});drawDraftSlotLabels(game.ctx,tableau,camera,game.profile.scale,selection,game.COLORS);return;}game.standees.setAppearanceSeed(game.match?.seed);const artBattle=game.battle&&game.visualBattle?.tick===game.battle.tick?game.visualBattle:game.battle;const renderBattle=game.view==='fight'&&!game.replayDone?liveRenderBattle(game.previousMotion,artBattle,alpha):artBattle;const camera=syncPortraitCamera(renderBattle,game.view==='fight'&&!game.replayDone);drawArena({ctx:game.ctx,profile:game.profile,standeeActive:game.standeeActive,standees:game.standees,battle:renderBattle,COLORS:game.COLORS,localSeat:game.localSeat,inspected:camera?.focus||game.inspected,settings:game.settings,camera,entrance:game.entranceElapsed(),summoning:game.view==='fight'&&!game.replayDone&&(!game.battle||game.battle.tick===0||game.battle.time<.35)&&(!game.online?game.localCombatStart===0||game.settings.reducedMotion||game.entranceElapsed()!==null:game.entranceElapsed()!==null),appearance:game.appearanceFor,healthTrails:game.healthTrails.poses,defeats:game.effects,drawEffects:()=>drawEffects(renderBattle),drawMovementEffects:()=>drawMovement(renderBattle)});}

return {collectEffects,drawEffects,drawMovement,syncPortraitCamera,drawChampionStable,draw};
}
