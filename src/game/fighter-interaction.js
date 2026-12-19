// fighter interaction for the persistent game controller.
import {radiusOf} from '../simulation.js?v=engine-360-r16';
import {ARENA_HEADROOM,arenaPoint} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
import {confirmedResultScene} from '../browser/results-view.js?v=2026-12-18-movement-efficiency-6114';
import {renderInspectorView,renderPortraitFighters} from '../browser/fighter-inspector.js?v=2026-12-18-movement-efficiency-6114';
import {draftTableau,draftScenePoint} from '../browser/draft-scene.js?v=2026-12-18-movement-efficiency-6114';
export function createGameFighterInteraction(game){
function selectFighter(owner,slot){if(game.view==='fight')game.portraitCamera.select(owner,slot);game.$('fighterInfo').open=true;game.inspected={owner,slot};for(const row of game.$('squad').children){if(row.dataset.squadSlot!==undefined)row.setAttribute('aria-pressed',String(owner===game.localSeat&&Number(row.dataset.squadSlot)===slot));}renderInspector();game.draw()}
function clearFighter(){game.inspected=null;game.$('fighterInfo').open=false;for(const row of game.$('squad').children){if(row.dataset.squadSlot!==undefined)row.setAttribute('aria-pressed','false');}renderInspector();game.draw();}
function renderInspector(){
 if(game.view==='fight'&&!game.combatTrays.combatOpen)return;
 renderPortraitFighters({root:game.$('portraitFighters'),match:game.match,view:game.view,inspected:game.inspected,battle:game.battle,localSeat:game.localSeat,COLORS:game.COLORS,selectFighter,clearFighter,events:game.recentCombatEvents});
 renderInspectorView({$:game.$,match:game.match,inspected:game.inspected,view:game.view,battle:game.battle,advancedOpen:game.advancedOpen,onAdvancedOpen:value=>{game.advancedOpen=value;},selectFighter,COLORS:game.COLORS,localSeat:game.localSeat,page:game.inspectPage,onPageChange:page=>{game.inspectPage=page;for(const node of game.$('inspector').querySelectorAll?.('[data-inspect-page]')||[]){const selected=node.dataset.inspectPage===page;if(node.tagName==='BUTTON')node.setAttribute('aria-pressed',String(selected));else node.hidden=!selected;}}});
}
function installArenaInteraction(){
game.canvas.addEventListener('click',event=>{
 if(game.sceneHost?.active)return;
 if(game.championSceneActive){if(game.sceneHandoff)return;if(game.championPreview){const point=arenaPoint(game.canvas.getBoundingClientRect(),event.clientX,event.clientY,game.standeeActive?ARENA_HEADROOM:0),slot=game.menuDemo.selectPreviewFighter(point.x,point.y);if(slot!==null)game.championsUI?.selectFighter(slot);}return;}if(game.menuViewport()){if(!game.armoryBusy()&&!game.codexPlayer?.active&&!game.sceneHandoff){const point=arenaPoint(game.canvas.getBoundingClientRect(),event.clientX,event.clientY,game.standeeActive?ARENA_HEADROOM:0);game.menuDemo?.tap(point.x,point.y);}return;}
 if(!game.match||game.finale)return;
 if(game.view==='draft'){
  if(game.currentDraftScout()!==game.localSeat)return;
  const slot=game.$('slot'),row=game.$('squad').children;
  const bounds=game.canvas.getBoundingClientRect(),prepared=game.introBoard()&&game.opening.viewport.camera,point=prepared?{x:prepared.left+(event.clientX-bounds.left)*prepared.width/bounds.width,y:prepared.top+(event.clientY-bounds.top)*prepared.height/bounds.height}:draftScenePoint(bounds,event.clientX,event.clientY);
  const closest=(prepared?game.openingFormationForMatch().units.filter(u=>u.owner===game.localSeat):draftTableau(game.match,game.localSeat).units).find(u=>Math.hypot(u.x-point.x,u.y-point.y)<=radiusOf(u)+30);
  if(closest){const button=Array.from(row).find(n=>n.dataset.draftSlot===String(closest.id%100)&&n.dataset.selectable==='true');button?.onclick?.();}
  return;
 }
 if(!game.battle)return;
 if(game.finale||game.view==='results'&&!confirmedResultScene(game.battle,game.lastResult).confirmed)return;const bounds=game.canvas.getBoundingClientRect();const {x,y}=game.portraitCamera.point(bounds,event.clientX,event.clientY)||arenaPoint(bounds,event.clientX,event.clientY,game.standeeActive?ARENA_HEADROOM:0);
 let closest=null,d=Infinity;
 for(const u of game.battle.units){const r=radiusOf(u)+13,dist=Math.hypot(u.x-x,u.y-y);if(dist<=r&&dist<d){closest=u;d=dist}}
 if(closest&&closest.summonedBy==null&&game.match?.players[closest.owner])selectFighter(closest.owner,closest.id%100);
});
}

return {selectFighter,clearFighter,renderInspector,installArenaInteraction};
}
