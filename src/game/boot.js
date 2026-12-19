// boot for the persistent game controller.
import {loadArenaSkin,currentArenaSkin} from '../browser/arena-skin.js?v=arena-skin-stage-4';
import {readMenuRun} from '../browser/menu-encounter.js?v=2026-12-18-movement-efficiency-6114';
export function createGameBoot(game){
function startBoot(){
// Await the same renderer-owned promises that populate the first menu scene.
// Later match cosmetics remain lazy and reconnect/network clocks stay independent.
if(globalThis.rabbleBoot){
 const armory=game.standees.armoryRenderer;
 const fits=[game.localOutfit,readMenuRun(game.menuStorage).outfit,...(game.onlineState?.outfits||[])];
 const bodies=new Set(['withered',...fits.flatMap(fit=>Object.values(fit||{}).map(value=>value?.bodyMod)).filter(id=>id&&id!=='default')]);
 const tasks=game.standeeActive?[()=>armory.prepare(),()=>armory.prepareFaces(),...Array.from(bodies,id=>()=>armory.prepareBody(id)),async()=>{for(let n=0;n<3;n++){const skin=currentArenaSkin().skin;if(skin==='courtyard')return true;const ready=await loadArenaSkin();if(currentArenaSkin().skin===skin)return ready;}return false;}]:[];
 // Prepare the first Armory controls during the loading screen, not on tap.
 // An optional submenu failure must never block entry to the main game.
 tasks.push(()=>game.warmArmory().then(()=>true,()=>true));
 globalThis.rabbleBoot.start(tasks,()=>new Promise(resolve=>{
  if(game.view==='fight'||document.hidden||game.sceneHost?.active){resolve(true);return;}
  game.splashWarmDone=resolve;game.prepareGraphics(true);
 }),()=>{game.draw();},()=>{if(!game.resumeToken){game.maybeShowTelemetryNotice();game.discoverQuick();}});
}else if(typeof DOMParser!=='undefined')game.warmArmoryIdle();
}

return {startBoot};
}
