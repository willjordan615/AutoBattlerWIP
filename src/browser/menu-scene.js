import {createMenuCamera} from './menu-camera.js?v=1';
import {createChampionsReplay} from './champions-replay.js?v=2026-12-20-population-rate-6122';
import {createResourceGovernor} from './resource-governor.js?v=2026-12-20-population-rate-6122';
import {visualCue} from './visual-cues.js?v=2026-12-20-population-rate-6122';
import {fullFieldBacking} from './render-surface.js?v=2026-12-20-population-rate-6122';
// Menu-only encounter data. The game owns the shared canvas and frame scheduler.
import {drawMenuTerrain,drawMenuTerrainPrompt,drawMenuTerrainSelection,emitMenuTerrain} from './menu-terrain.js?v=2026-12-20-population-rate-6122&follow=1';
import {STEP} from '../simulation.js?v=engine-360-r16';
import {ARENA_HEADROOM,createFrameGate} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {createMenuEncounter,readMenuRun,recordMenuSurvival,MENU_ENEMY_BODY,menuDifficulty,menuSpawnOpacity} from './menu-encounter.js?v=2026-12-20-population-rate-6122';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-20-population-rate-6122';
import {motionSnapshot,liveRenderBattle} from './render-interpolation.js?v=2026-12-20-population-rate-6122';
import {drawArena} from './arena-renderer.js?v=2026-12-20-population-rate-6122';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-20-population-rate-6122';
import {createParticles,drawParticles2D} from './vfx-particles.js?v=2026-12-20-population-rate-6122';
import {defeatVariant,DEFEAT_DURATION} from './defeat-visual.js?v=2026-12-20-population-rate-6122';

import {createMenuShowcase} from './menu-showcase.js?v=2026-12-20-population-rate-6122';
import {highFiveHandPoint} from '../standee-renderer.js?v=2026-12-20-population-rate-6122';

export function createMenuScene({canvas,standees,settingsFor,profileFor,illustratedFor,colors,storage,seedFor,particleGPU,onPlaybackChange=()=>{},onMilestone=()=>{}}){
 const ctx=canvas.getContext('2d'),particles=createParticles();
 let active=false,suspended=false,encounter=null,run=null,nextRecord=10,seed=0,last=0,nextDraw=0,acc=0,visual=null,previous=null,effects=[],attacks=0,defeats=0,animatedAttackFrames=0;
 const camera=createMenuCamera();
 const motion=createAnimationMotion({chooseEmote:(u,g,n)=>standees.emoteFor(u,g,1,n)});
 const showcase=createMenuShowcase({emotesFor:(u,g)=>standees.emotesFor(u,g),handPoint:highFiveHandPoint,firstBreak:12,interval:22,maxDrain:24});
 // Use the same saved graphics preference as the regular combat renderer.
 const reduced=()=>settingsFor().reducedMotion;
 const paused=()=>settingsFor().livingMenu===false;
 const showcaseEnabled=()=>illustratedFor()&&!paused();
 const updatePlayback=()=>{canvas.dataset.paused=String(paused());};
 const governor=createResourceGovernor(),spectatorGate=createFrameGate();
 const champions=createChampionsReplay({canvas,standees,settingsFor,profileFor:()=>championsProfile(),illustratedFor,colors,particleGPU,onChange:()=>{if(active&&!suspended){if(!champions.active){reset();canvas.dataset.champions='false';}else flushRecord();draw();onPlaybackChange();}}});
 const championsProfile=()=>governor.profile(profileFor(),'combat');
 const menuProfile=()=>({...governor.profile(profileFor(),'menu'),damageNumbers:false});
 function flushRecord(){if(!preview&&run&&encounter)recordMenuSurvival(storage,run,encounter.survivalSeconds,encounter.kills);}
 let enduranceSeed=null,preview=null,previewKey='';
 function reset(){
  camera.reset();
  seed=enduranceSeed===null?seedFor():enduranceSeed++;run=preview||readMenuRun(storage);encounter=createMenuEncounter(run.squad,seed,run.outfit);nextRecord=10;
  attacks=0;defeats=0;animatedAttackFrames=0;showcase.reset();motion.reset();visual=motion.decorate(encounter.battle);previous=null;nextDraw=0;effects=[];particles.clear();acc=0;last=performance.now();
 }
 function step(p){
  previous=motionSnapshot(visual);
  const enabled=showcaseEnabled();
  const dead=encounter.step({holdSpawns:showcase.holdSpawns(encounter.battle.time,enabled)}),b=encounter.battle;
  showcase.update(b,enabled&&!encounter.finished);
  attacks+=b.visualEvents.filter(e=>e.kind==='attackRelease').length;
  const oldKills=defeats;defeats=encounter.kills;
  if(!preview&&Math.floor(defeats/60)>Math.floor(oldKills/60))onMilestone(defeats);
  if(encounter.survivalSeconds>=nextRecord){flushRecord();nextRecord+=10;}
  visual=motion.decorate(b);
  effects=effects.filter(e=>b.time-e.born<e.duration);
  for(const u of dead)effects.push({kind:'defeat',id:u.id,type:u.type,owner:u.owner,bodyModOverride:u.bodyModOverride,menuOutfitOverride:u.menuOutfitOverride,x:u.x,y:u.y,
   facing:u.facing,direction:Math.cos(u.facing||0)>=0?-1:1,variant:defeatVariant(u.id,b.tick,1),born:b.time,duration:DEFEAT_DURATION});
  for(const e of b.visualEvents){
   if(e.kind==='damage'||e.kind==='dotDamage'||e.kind==='heal')continue;
   const cue=visualCue(e,b.time,{...p,reducedMotion:reduced()});if(cue)effects.push({...cue,...(e.owner===1&&e.kind==='mobility'?{bodyModOverride:MENU_ENEMY_BODY}:{})});
  }
  if(effects.length>p.effectLimit)effects=effects.slice(-p.effectLimit);
  const standeeActive=illustratedFor();
  standees.setAppearanceSeed(seed);
  particles.sync(visual,p,{battleIdentity:b,standeeActive,reducedMotion:reduced(),
   animate:!reduced()&&p.qualityFps>20,appearance:u=>standeeActive?(standees.projectileAppearance(u)??5):0,
   resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
  emitMenuTerrain(particles,b,p,reduced());
 }
 function draw(alpha=1,sceneSummon=null){
  if(!active||suspended||!encounter||document.hidden||!ctx||!canvas.ownerDocument)return;
  if(!preview&&champions.draw(alpha,sceneSummon))return;
  const settings={...settingsFor(),reducedMotion:reduced()||paused()},profile=menuProfile(),standeeActive=illustratedFor();
  const rect=canvas.getBoundingClientRect();
  if(rect.width<1||rect.height<1)return;
  const sampled=liveRenderBattle(previous,visual,alpha),posed=showcaseEnabled()?showcase.pose(sampled):sampled,battle={...posed,units:posed.units.map(u=>({...u,menuOpacity:paused()?1:menuSpawnOpacity(u,u.poseTime??posed.time)})),...(sceneSummon?{projectiles:[],zones:[]}: {})};
  const visibleWidth=Math.min(720,720*(canvas.parentElement?.clientWidth||rect.width)/rect.width);
  const center=camera.update(battle.units,visibleWidth,performance.now(),settings.reducedMotion);
  const pan=((360-center)/7.2).toFixed(3)+'%';
  if(canvas.style.getPropertyValue('--menu-pan')!==pan)canvas.style.setProperty('--menu-pan',pan);
  const headroom=standeeActive?ARENA_HEADROOM:0;
  if(preview){canvas.dataset.championPreview=String(preview.squad.length);canvas.dataset.championPreviewTick=String(battle.tick);}canvas.dataset.tick=String(battle.tick);canvas.dataset.attacks=String(attacks);canvas.dataset.defeats=String(defeats);
  canvas.dataset.celebrations=String(showcase.started);
  canvas.dataset.menuWave=String(menuDifficulty(encounter.survivalSeconds).wave);canvas.dataset.menuSurvival=String(Math.floor(encounter.survivalSeconds));canvas.dataset.menuFinished=String(encounter.finished);
  canvas.dataset.menuEmotes=battle.units.filter(u=>u.owner===0&&u.visualEmote?.id&&u.x>=0&&u.x<=720&&u.y>=-headroom&&u.y<=520).map(u=>u.visualEmote.id).join(',');
  canvas.dataset.visibleEnemies=String(battle.units.filter(u=>u.owner===1&&u.hp>0&&u.x>=0&&u.x<=720&&u.y>=-headroom&&u.y<=520).length);
  fullFieldBacking(canvas,profile.scale,headroom);
  standees.setAppearanceSeed(seed);
  const appearance=u=>standeeActive?(standees.projectileAppearance(u)??5):0;
  const args={battle,ctx,effects,standeeActive,standees,COLORS:colors,appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20};
  const enemyBodies=[];let spikeSprites=0;
  drawArena({telemetryScene:'menu',telemetryActive:!paused(),ctx,profile,standeeActive,standees,battle,COLORS:colors,localSeat:preview?0:-1,inspected:preview?{owner:0,slot:preview.slot}:null,settings,showLabels:!!preview,animatePieces:!paused(),appearance,sceneSummon,defeats:sceneSummon?[]:effects,
   drawGroundTerrain:()=>{spikeSprites=drawMenuTerrain(ctx,battle,settings.reducedMotion);},
   onPieceRendered:(piece,animated)=>{if(animated&&piece.attackPhase) animatedAttackFrames++;if(piece.bodyModOverride===MENU_ENEMY_BODY)enemyBodies.push(standees.renderedBodyStyle(piece)||'loading');},
   drawMovementEffects:()=>{if(!sceneSummon)drawMovementEffects(args);},
   drawEffects:()=>{if(sceneSummon)return;if(particles.active.length&&!settings.reducedMotion&&!particleGPU?.draw(ctx,particles.active,profile.scale,headroom))drawParticles2D(ctx,particles.active);effects=drawCombatEffects(args);}});
  canvas.dataset.menuEnemyBodies=enemyBodies.join(',');
  canvas.dataset.menuTerrainPending=String(encounter.terrain.pending);canvas.dataset.menuTerrainCount=String(encounter.terrain.count);canvas.dataset.menuSpikeSprites=String(spikeSprites);canvas.dataset.menuTerrainParticles=String(particles.active.filter(p=>p.terrainRegion).length);
  const selection=!sceneSummon&&!paused()&&!encounter.finished?encounter.terrain.selection(performance.now()):null;
  canvas.dataset.menuTerrainSelection=selection||'';
  if(selection)drawMenuTerrainSelection(ctx,selection,center);
  else if(!sceneSummon&&!paused()&&!encounter.finished&&encounter.terrain.pending)drawMenuTerrainPrompt(ctx,battle.time,settings.reducedMotion,center+visibleWidth/2-40);
  canvas.dataset.renderedTick=String(battle.tick);canvas.dataset.animatedAttackFrames=String(animatedAttackFrames);
  canvas.dataset.poseSignature=battle.units.map(u=>[u.id,Math.round(u.x),Math.round(u.y),u.attack?.phase||'',Math.round((u.attack?.elapsed||0)*100),Math.round((u.gaitPhase||0)*10),u.visualEmote?.id||''].join(':')).join('|');
 }
 function frame(now){
  if(!active||suspended||document.hidden||paused()||!canvas.ownerDocument)return;
  if(!preview&&champions.active){const p=championsProfile();if(spectatorGate.due(now,p.fps)){const started=performance.now();champions.frame();governor.observe({now,work:performance.now()-started,fps:p.fps,preset:settingsFor().preset});}return;}
  if(now<nextDraw-1)return;
  const p=menuProfile();nextDraw=now+1000/p.fps;
  const workStart=performance.now();acc+=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
  let count=0;while(acc>=STEP&&count++<8){step(p);acc-=STEP;}
  if(encounter.restartReady){flushRecord();reset();draw();return;}
  draw(acc/STEP);governor.observe({now,work:performance.now()-workStart,fps:p.fps,preset:settingsFor().preset});
 }
 function refresh(){
  governor.suspend();spectatorGate.reset();  if(!active||suspended||document.hidden)return;
  if(!encounter)reset();if(!preview)champions.refresh();
  last=performance.now();nextDraw=0;acc=0;
  updatePlayback();draw();onPlaybackChange();
 }
 function sync(enabled){
  if(!enabled){champions.sync(false);if(active)flushRecord();active=false;suspended=false;encounter=null;visual=null;previous=null;effects=[];motion.reset();showcase.reset();particles.clear();return;}
  if(active)return;
  active=true;reset();champions.sync(true);refresh();
 }
 globalThis.addEventListener?.('resize',()=>{if(active)draw();});
 function selectPreviewFighter(x,y){if(!preview||!encounter)return null;const u=encounter.battle.units.filter(u=>u.owner===0&&u.id<100&&u.hp>0).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];return u&&Math.hypot(u.x-x,u.y-y)<60?u.id%100:null;}
 function tap(x,y,now=performance.now()){if(!active||suspended||paused()||champions.active||!encounter||encounter.finished||document.hidden)return false;const changed=encounter.terrain.tap(x,y,now);if(changed){particles.clearTerrain();visual=motion.decorate(encounter.battle);previous=null;draw();}return changed;}
 return {selectPreviewFighter,preview(entry,slot=0){if(!entry){if(preview){preview=null;previewKey='';suspended=true;reset();}delete canvas.dataset.championPreviewTick;return;}const key=JSON.stringify([entry.id,entry.squad,entry.outfit]);const changed=key!==previewKey; if(!preview)flushRecord();preview={squad:entry.squad,outfit:entry.outfit,slot};previewKey=key;if(changed){champions.sync(false);reset();}refresh();},resumePreview(){if(!preview)return;suspended=false;refresh();},endPreview(){if(!preview)return;preview=null;previewKey='';reset();delete canvas.dataset.championPreview;delete canvas.dataset.championPreviewTick;},beginEndurance(seed){enduranceSeed=seed>>>0;reset();draw();},advanceEndurance(ticks,drawEvery){if(enduranceSeed===null||!active||suspended||paused())throw Error('Menu endurance not active');let restarts=0,draws=0;for(let i=0;i<ticks;i++){step(menuProfile());if(encounter.restartReady){flushRecord();reset();restarts++;}if((i+1)%drawEvery===0){draw(1);draws++;}}return {ticks,restarts,draws,kills:encounter.kills};},endEndurance(){enduranceSeed=null;refresh();},sync,refresh,draw,frame,flushRecord,tap,suspend(){suspended=true;champions.sync(false);governor.suspend();},resume(){suspended=false;if(active)champions.sync(true);refresh();},resourceStats:()=>({active,suspended,units:encounter?.battle?.units?.length||0,effects:effects.length,particles:particles.active.length,governor:governor.stats()}),openChampionsStandings:()=>champions.openStandings(),get championsActive(){return champions.active;},get targetFps(){return champions.active&&!preview?championsProfile().fps:menuProfile().fps;},get playing(){return active&&!suspended&&!paused();}};
}
