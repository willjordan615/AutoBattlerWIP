// developer diagnostics for the persistent game controller.
import {rgbaBytes} from '../browser/asset-lifecycle.js?v=2026-12-18-movement-efficiency-6114';
import {vfxCacheStats,trimVfxCaches} from '../browser/vfx-sprite-cache.js?v=2026-12-18-movement-efficiency-6114';
import {backingStats} from '../browser/render-surface.js?v=2026-12-18-movement-efficiency-6114';
import {STEP} from '../simulation.js?v=engine-360-r16';
import {assign,skipDraft} from '../headless.js?v=engine-360-r16';
import {chooseCpuDraft} from '../draft-ai.js?v=engine-360-r16';
export function createGameDeveloperDiagnostics(game){
function registerGameAssets(){
game.assetLifecycle.register('renderer',{stats:()=>game.standees.resourceStats(),trim:level=>game.standees.trim(level)});
game.assetLifecycle.register('particlesGPU',{stats:()=>game.particleGPU.resourceStats(),trim:level=>{if(level==='pressure')game.particleGPU.release();}});
game.assetLifecycle.register('vfx',{stats:vfxCacheStats,trim:trimVfxCaches});
game.assetLifecycle.register('surface',{stats:()=>({...backingStats(),estimatedBytes:rgbaBytes(game.canvas)})});
game.assetLifecycle.register('menu',{stats:()=>game.menuDemo.resourceStats()});
game.assetLifecycle.register('governor',{stats:()=>game.combatGovernor.stats()});
game.assetLifecycle.register('scene',{stats:()=>game.armoryScene?{active:true,ownedCanvases:3}:game.sceneHost?.resourceStats()||{active:false,ownedCanvases:0}});
}
function installAssetQA(){
if(typeof window!=='undefined'&&typeof location!=='undefined'&&new URLSearchParams(location.search).has('assetQA')){
 window.gameAssetQA=game.gameAssets;
 // Accelerated stepping is limited to the loopback test server, never online play.
 if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)){
  window.gameAssetQA={...game.gameAssets,endurance:{
   stepSeconds:STEP,
   begin(seed=8127){if(game.online||game.sceneHost?.pending||game.armoryBusy()||game.view!=='mode'||game.codexPlayer?.active)throw Error('Endurance requires an offline menu');game.enduranceStepping=true;game.enduranceSeed=seed>>>0;game.stopFrame();game.prewarmer.stop();game.menuDemo.beginEndurance(game.enduranceSeed++);},
   advance(scene,ticks,drawEvery=15){
    if(!game.enduranceStepping||game.online||game.sceneHost?.pending)throw Error('Endurance is not active');
    if(!Number.isSafeInteger(ticks)||ticks<1||ticks>1800||!Number.isSafeInteger(drawEvery)||drawEvery<1)throw Error('Invalid endurance batch');
    if(scene==='menu'){if(game.view!=='mode')throw Error('Return to menu first');return game.menuDemo.advanceEndurance(ticks,drawEvery);}
    if(scene!=='solo')throw Error('Unknown endurance workload');
    let count=0,rounds=0,matches=0,draws=0;
    while(count<ticks){
     if(game.finale)game.finishFinale();
     if(game.view==='over'){matches++;game.reset();}
     if(game.view==='mode'){game.mode='solo';game.create(['bruiser','rogue','ranged'][game.enduranceSeed%3],game.enduranceSeed++);}
     if(game.view==='results')game.next();
     if(game.view==='draft'){
      if(game.match.draft.order[game.match.draft.turn]!==game.localSeat)game.processBots();
      if(game.view==='draft'){
       const choice=chooseCpuDraft(game.match,game.localSeat);
       if(choice)assign(game.match,game.localSeat,choice.card.uid,choice.chassisIndex,choice.passiveSlot,choice);
       else skipDraft(game.match,game.localSeat);
       game.chosen=null;game.processBots();game.render();
      }
     }
     if(game.view!=='fight'||!game.battle||game.replayDone)throw Error('Endurance did not enter combat: '+game.view);
     game.localCombatStart=0;
     const round=game.match.round;game.step();count++;
     if(game.finale||game.view==='results'||game.view==='over'||game.match.round!==round)rounds++;
     if(game.finale)game.finishFinale();
     if(count%drawEvery===0&&game.view==='fight'){game.draw(1);draws++;}
    }
    return {ticks:count,rounds,matches,draws,phase:game.view,round:game.match?.round??0};
   },
   end(){if(game.online)throw Error('Cannot reset an online match');game.reset();game.menuDemo.endEndurance();game.enduranceStepping=false;game.restartFrame();}
  }};
 }
}
}

return {registerGameAssets,installAssetQA};
}
