import {guidePath} from '../browser/context-guide.js?v=b13-627';
// ui bindings for the persistent game controller.

export function createGameUiBindings(game){
function installMatchBindings(){
game.$('exportMatch').onclick=()=>{if(!game.match)return;const data={version:'6.2.0',seed:game.match.seed,initialTypes:game.initialTypes,drafts:game.draftArchive, currentDraft:game.view==='draft'||game.view==='fight'?game.match.draft:null,results:game.match.history,players:game.match.players};const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='autobattler-'+game.match.seed+'.json';link.click();URL.revokeObjectURL(url);};game.$('advance').onclick=()=>game.view==='draft'?game.takePick():game.next();game.$('skipDraft').onclick=()=>{if(game.view==='draft'&&!game.pendingDraft&&(!game.online||game.onlineState?.turn===game.localSeat)){game.chosen=game.chosen==='skip'?null:'skip';game.draftAssignment=null;game.render();game.stageHighlighted();}};game.$('restart').onclick=game.requestRestart;game.$('matchMenu').onclick=game.openMatchMenu;game.$('matchMenuExit').onclick=game.requestRestart;game.$('matchMenuSelf').onclick=()=>{game.$('matchMenuDialog').close();game.$('guestName').click();};game.$('matchMenuDialog').addEventListener('close',()=>{game.matchMenu.invalidate();});game.$('draftRestartConfirm').onclick=()=>{if(game.activeMatchView()&&game.$('draftRestartDialog').open){game.$('draftRestartDialog').close();game.reset();}};
}
function mountMenuSurfaces(){
const menuMount=document.createElement('div');menuMount.id='menuArena';menuMount.hidden=true;game.$('layout').prepend(menuMount);
const championGuide=document.createElement('div');championGuide.id='championsViewportGuide';championGuide.hidden=true;const championGuideDetails=document.createElement('details');championGuideDetails.id='championsGuideDetails';const championGuideTitle=document.createElement('summary');championGuideTitle.textContent='Champions Day';const championGuideText=document.createElement('p');championGuideText.textContent='Win Quick Play, then nominate a saved squad. Sunday’s public replays show every team facing every other team in best-of-three battles. All squads return intact; human top-three finishers earn one extra module draft.';championGuideDetails.append(championGuideTitle,championGuideText);const championEmptyGuide=document.createElement('div');championEmptyGuide.id='championsEmptyGuide';championEmptyGuide.hidden=true;championEmptyGuide.append(guidePath(document,'arena'));championGuide.append(championGuideDetails,championEmptyGuide);menuMount.append(championGuide);
}
function installMenuVisibility(){
globalThis.addEventListener?.('pagehide',()=>{if(game.menuViewport()){game.menuDemo.flushRecord();game.stopFrame();}});
globalThis.addEventListener?.('pageshow',()=>{if(game.menuViewport()){if(game.championSceneActive){game.championScene.refresh();game.restartFrame();}else if(game.codexPlayer?.active){game.codexPlayer.refresh();game.restartFrame();}else game.menuDemo.refresh();}});
}
function installNavigationBindings(){
 const armoryLink=game.$('settingsPanel')?.querySelector?.('a[href="./armory.html"]');
 armoryLink?.addEventListener('click',event=>{
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||game.view!=='options')return;
  event.preventDefault();
  game.view='mode';
  game.render();
  game.$('choices').querySelector?.('[data-art="armory"]')?.focus({preventScroll:true});
  game.openArmory();
 });
game.$('tutorialStart').onclick=game.startTutorial;game.$('replayTutorial').onclick=game.startTutorial;
game.$('codexClose').onclick=()=>game.handoff(()=>game.closeCodex());document.addEventListener?.('keydown',event=>{if(event.key==='Escape'&&document.querySelector?.('dialog[open]'))return;if(event.key==='Escape'&&game.liveStandingsOpen()){event.preventDefault();game.closeLiveStandings();return;}if(event.key==='Escape'&&game.armoryScene){event.preventDefault();game.requestArmoryExit();return;}if(event.key==='Escape'&&game.championSceneActive){event.preventDefault();game.handoff(()=>game.championsUI?.close());return;}if(event.key==='Escape'&&game.codexPlayer?.active){event.preventDefault();game.handoff(()=>game.closeCodex());}});
}

return {installMatchBindings,mountMenuSurfaces,installMenuVisibility,installNavigationBindings};
}
