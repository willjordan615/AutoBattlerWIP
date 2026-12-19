// viewport layout for the persistent game controller.
import {confirmedResultScene} from '../browser/results-view.js?v=2026-12-18-movement-efficiency-6114';
import {drawDraftHistory,drawStandings} from '../browser/standings-view.js?v=2026-12-18-movement-efficiency-6114';
export function createGameViewportLayout(game){
function alignNewDraft(){
 const key=game.view==='draft'&&game.match?String(game.match.seed)+':'+game.match.round:null;
 if(key===game.draftScrollKey)return;
 game.draftScrollKey=key;
 if(key===null)return;
 requestAnimationFrame(()=>{
  if(game.view!=='draft'||game.draftScrollKey!==key)return;
  const hud=game.$('gameHud'),decision=game.$('decision');
  const height=window.visualViewport?.height||window.innerHeight;
  // Keep the HUD and clocks in view when possible, but prioritize the whole
  // pick panel on shorter screens. Never anchor to the inactive arena.
  const fits=decision.getBoundingClientRect().bottom-hud.getBoundingClientRect().top<=height-4;
  const anchor=fits?hud:decision;
  anchor.scrollIntoView?.({block:'start',inline:'nearest',behavior:'instant'});
 });
}
function installOrientationLayout(){
// Rotation can change the fitting anchor, but ordinary card selections and
// polling updates must not repeatedly reposition the viewport.
globalThis.matchMedia?.('(orientation: landscape)')?.addEventListener?.('change',()=>{
 if(game.view==='draft'){game.draftScrollKey=null;alignNewDraft();}
 else if(game.view==='fight')requestAnimationFrame(()=>{if(game.view==='fight')window.scrollTo({top:0,left:0,behavior:'instant'});});
});
}
function installBoardResize(){
globalThis.addEventListener?.('resize',()=>{if(game.championSceneActive){game.draw();return;}if(!game.introBoard())return;game.opening.viewport.target=null;game.opening.viewport.from=null;if(game.view!=='draft'||game.boardResizeFrame)return;game.boardResizeFrame=requestAnimationFrame(()=>{game.boardResizeFrame=0;if(game.view==='draft'&&game.introBoard())game.draw();});});
}
function syncResultHeading(){
 const headline=game.$('resultHeadline'),parent=game.view==='results'?game.$('arenaHeading'):game.$('resultsPanel');
 if(headline.parentElement!==parent){if(game.view==='results')parent.append(headline);else parent.prepend(headline);}
 if(game.view==='results'){
  const scene=confirmedResultScene(game.battle,game.lastResult);
  game.$('layout').dataset.resultScene=scene.confirmed?'confirmed':'unavailable';
  game.$('arena').setAttribute('aria-label',scene.confirmed?'Final battlefield for this round':'Arena scenery; final battlefield unavailable');
 }else{
  game.$('layout').dataset.resultScene='';
  game.$('arena').setAttribute('aria-label',game.view==='draft'?'Squad preparation courtyard':'Autobattler combat arena');
 }
}
function syncMenuViewport(){
 const mount=game.$('menuArena'),surface=game.$('arenaSurface'),inMenu=game.menuViewport();
 const parent=inMenu?mount:surface;
 if(game.canvas.parentElement!==parent){parent.prepend(game.canvas);game.portraitCamera.invalidate();}
 mount.hidden=!inMenu;game.canvas.setAttribute('aria-hidden',String(inMenu));
}
function syncDraftStage(){
 const stage=game.$('arenaStage'),dock=game.$('draftScene'),panel=game.$('battlePanel');
 dock.hidden=game.view!=='draft'||game.introBoard();
 const parent=game.introBoard()?game.$('decision'):game.view==='draft'?dock:panel;
 if(stage.parentElement!==parent){
  if(game.introBoard())parent.prepend(stage);else if(game.view==='draft')parent.append(stage);else if(game.$('portraitFighters').parentElement===parent)parent.insertBefore(stage,game.$('portraitFighters'));else parent.append(stage);
  game.portraitCamera.invalidate();
 }
}
function renderDraftHistory(){drawDraftHistory({$:game.$,view:game.view,completedDraft:game.completedDraft,match:game.match,COLORS:game.COLORS});}
function renderStandings(){
 const panel=game.$('standings').parentElement,stage=game.$('arenaSurface'),layout=game.$('layout');
 // One semantic standings view: mount over the arena only during combat.
 if(game.view==='fight'){if(panel.parentElement!==stage)stage.prepend(panel);}
 else if(panel.parentElement!==layout)layout.insertBefore(panel,game.$('decision'));
 drawStandings({$:game.$,match:game.match,COLORS:game.COLORS,online:game.online,updateOnlineClock:game.updateOnlineClock});
}

return {alignNewDraft,installOrientationLayout,installBoardResize,syncResultHeading,syncMenuViewport,syncDraftStage,renderDraftHistory,renderStandings};
}
