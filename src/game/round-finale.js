// round finale for the persistent game controller.
import {radiusOf} from '../simulation.js?v=engine-360-r16';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
import {highFiveHandPoint} from '../standee-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {drawCombatEffects,drawMovementEffects} from '../browser/effects-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {drawParticles2D} from '../browser/vfx-particles.js?v=2026-12-18-movement-efficiency-6114';
import {replayViewportCamera,replayFrame,pairGroupCelebrations} from '../browser/victory-replay.js?v=2026-12-18-movement-efficiency-6114';
import {drawArena} from '../browser/arena-renderer.js?v=2026-12-18-movement-efficiency-6114';
export function createGameRoundFinale(game){
function cancelFinale(){cancelAnimationFrame(game.finaleFrame);game.finaleFrame=0;game.finale=null;}
function finishFinale(){
 if(!game.finale)return;const {result,draft}=game.finale;cancelFinale();game.presentResult(result,draft);
}
function startFinale(sequence,result,draft){
 const lastBattle=sequence.frames.at(-1).battle,highFives=game.profile.qualityFps<=20||sequence.hold<650?new Map():pairGroupCelebrations(lastBattle.units,sequence.winner,(u,side)=>highFiveHandPoint({...u,r:radiusOf(u)},side),lastBattle.arena?.obstacles||[],u=>game.standees.groupEmotesFor(u),result.round||1);
 game.stopFrame();game.replayDone=true;game.finale={sequence,result,draft,started:performance.now(),lastDraw:-Infinity};
 game.$('speed').disabled=true;game.$('round').textContent='Final moments';
 // Keep the live combat slot and backing through the finale. Reframe the camera, not the DOM.
 game.$('cameraToggle').hidden=true;
 const renderFinale=now=>{
  if(!game.finale)return;
  const elapsed=now-game.finale.started,celebration=elapsed>=sequence.duration;
  if(document.hidden||elapsed>=sequence.duration+sequence.hold){finishFinale();return;}
  if(now-game.finale.lastDraw>=1000/game.profile.fps-1){
   game.finale.lastDraw=now;
   const shot=celebration?sequence.frames.at(-1):replayFrame(sequence,elapsed);
   const headroom=game.standeeActive?ARENA_HEADROOM:0;
   const fitted=(focus,p)=>replayViewportCamera(focus,p,headroom,game.canvas.width,game.canvas.height,game.profile.scale);
   let camera=fitted(sequence.focus,sequence.reducedMotion?0:elapsed/420);
   if(!sequence.reducedMotion&&camera&&celebration&&sequence.celebrate){
    const end=fitted(sequence.winnerFocus,1),p=Math.min(1,(elapsed-sequence.duration)/280),e=p*p*(3-2*p);
    // Interpolate the visible rectangle rather than moving any combat units.
    const zoom=1/((1-e)/camera.zoom+e/end.zoom);
    camera={zoom,left:camera.left+(end.left-camera.left)*e,top:camera.top+(end.top-camera.top)*e};
   }
   game.$('timer').textContent=shot.battle.time.toFixed(1)+'s';
   if(celebration){const name=game.match.players[sequence.winner]?.name||'Winner';game.$('round').textContent=sequence.winner===game.localSeat?'You win the round':name+' wins';}
   game.standees.setAppearanceSeed(game.match?.seed);
   drawArena({ctx:game.ctx,profile:game.profile,standeeActive:game.standeeActive,standees:game.standees,battle:shot.battle,COLORS:game.COLORS,localSeat:game.localSeat,inspected:null,settings:game.settings,camera,appearance:game.appearanceFor,healthTrails:shot.healthTrails,defeats:shot.effects,defeatTime:shot.battle.time+(celebration?(elapsed-sequence.duration)/1000:0),
    celebration:celebration&&sequence.celebrate?{winner:sequence.winner,elapsed:elapsed-sequence.duration,hold:sequence.hold,matchFinal:sequence.matchFinal,round:result.round,highFives}:null,
    drawMovementEffects:()=>{if(!celebration)drawMovementEffects({battle:shot.battle,ctx:game.ctx,effects:shot.effects,standeeActive:game.standeeActive,standees:game.standees,COLORS:game.COLORS,cosmetics:game.cosmeticFor,animate:game.profile.qualityFps>20});},
    drawEffects:()=>{if(celebration)return;if(shot.particles.length&&!game.particleGPU.draw(game.ctx,shot.particles,game.profile.scale,headroom))drawParticles2D(game.ctx,shot.particles);drawCombatEffects({battle:shot.battle,ctx:game.ctx,effects:shot.effects,standeeActive:game.standeeActive,standees:game.standees,COLORS:game.COLORS,appearance:game.appearanceFor,cosmetics:game.cosmeticFor,animate:game.profile.qualityFps>20});}
   });
  }
  game.finaleFrame=requestAnimationFrame(renderFinale);
 };
 game.finaleFrame=requestAnimationFrame(renderFinale);
}

return {cancelFinale,finishFinale,startFinale};
}
