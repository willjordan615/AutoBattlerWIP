// match lifecycle for the persistent game controller.
import {defaultArmoryProfile} from '../armory-outfit.js?v=portrait-fit-644';
import {CHASSIS,rng} from '../simulation.js?v=engine-360-r16';
import {createMatch,draftPool,assign,skipDraft,beginCombat,completeCombat} from '../headless.js?v=engine-360-r16';
import {chooseCpuDraft} from '../draft-ai.js?v=engine-360-r16';
import {tutorialRecapLabel} from '../browser/tutorial-cues.js?v=b11-625';
import {TUTORIAL_SEED,TUTORIAL_ROUNDS,prepareTutorialRound,tutorialBotPick,tutorialLesson,tutorialResult} from '../tutorial.js?v=2026-12-20-population-rate-6122';
import {attachRandom,saveSolo,loadSolo,clearSolo,recordSolo} from '../solo-storage.js?v=2026-12-20-population-rate-6122';
import {renderProfile} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {renderRoundResults} from '../browser/results-view.js?v=2026-12-20-population-rate-6122';
import {ENTRANCE_MS} from '../armory-emotes.js?v=2026-12-20-population-rate-6122';
import {saveMenuSquad} from '../browser/menu-encounter.js?v=b3-621';
export function createGameMatchLifecycle(game){
function checkpoint(){if(!game.online&&game.mode==='solo'&&game.match&&['draft','combat'].includes(game.match.phase))saveSolo(game.match,game.initialTypes,game.draftArchive);}
function resumeSolo(){const saved=loadSolo();if(!saved||game.view!=='mode')return;game.mode='solo';game.match=saved.match;game.initialTypes=saved.initialTypes;game.draftArchive=saved.draftArchive;game.view='draft';game.chosen=null;try{processBots();game.render();}catch{clearSolo();reset();game.$('historyStatus').textContent='Saved match could not be restored.';}}
function reset(){game.tutorialScoutedRound=0;game.returnToLiveStandings=false;game.closeLiveStandings(false);if(game.championSceneActive){game.championsUI?.dismiss();game.closeChampionScene(false);}game.combatScale=null;game.profile=renderProfile(game.settings);game.combatGovernor.suspend();game.clearHostBanner();game.tutorialBriefedRound=0;if(game.$('tutorialBriefing').open)game.$('tutorialBriefing').close();game.draftAssignment=null;if(game.$('draftRestartDialog').open)game.$('draftRestartDialog').close();game.pendingDraft=null;game.clearDraftFeedback();game.previousMotion=null;game.visualBattle=null;game.animationMotion.reset();game.cancelFinale();game.finishBuffer.reset(null);game.defeatTracker.reset();game.healthTrails.reset(null);game.connectionHud.invalidate();game.setConnectionNotice('');if(game.match&&game.mode==='solo')clearSolo();if(game.online)game.online.stop();game.online=null;game.onlineState=null;clearInterval(game.onlineClock);game.onlineClock=null;game.localSeat=0;game.mode='solo';game.syncArmory();game.connectionMessage='';game.replayDone=false;game.$('speed').disabled=false;game.$('fighterInfo').open=false;game.initialTypes=[];game.draftArchive=[];game.advancedOpen=false;game.$('resultHeadline').replaceChildren();game.$('roundSummary').replaceChildren();game.effects=[];game.particles.clear();game.dotReadouts.clear();game.healingReadouts.clear();game.stopFrame();game.match=null;game.battle=null;game.chosen=null;game.lastResult=null;game.completedDraft=null;game.inspected=null;game.view='mode';game.acc=0;game.$('log').replaceChildren();game.$('results').textContent='Choose a starting chassis.';game.$('timer').textContent='0.0s';game.render();game.draw();game.historyUI?.refreshLocal();if(typeof window!=='undefined')game.checkServerHealth();}
function activeMatchView(){return ['intro','draft','fight','results'].includes(game.view);}
function requestRestart(){
 if(game.championSceneActive){game.handoff(()=>game.championsUI?.close());return;}
 if(game.view==='queue'){game.leaveQueue();return;}
 if(!activeMatchView()){reset();return;}
 const dialog=game.$('draftRestartDialog'),leaving=!!game.online;
 if(dialog.open)return;
 if(game.$('matchMenuDialog').open)game.$('matchMenuDialog').close();
 game.$('draftRestartTitle').textContent=leaving?'Leave match?':'Restart match?';
 game.$('draftRestartBody').textContent=leaving?(game.view==='draft'?'You will leave this match. Your draft timer continues while this message is open.':'You will leave this match. Online play continues while this message is open.'):'Your current match and draft progress will be lost.';
 game.$('draftRestartConfirm').textContent=leaving?'Leave match':'Restart match';
 if(game.mode==='tutorial'){game.$('draftRestartTitle').textContent='Leave tutorial?';game.$('draftRestartBody').textContent='Your training progress will be lost. You can replay anytime in Options. Your normal matches are unchanged.';game.$('draftRestartConfirm').textContent='Leave tutorial';}
 dialog.showModal();
 game.$('draftRestartCancel').focus();
}
function playAgain(){if(game.view!=='over')return;const previousMode=game.mode,previousType=game.initialTypes[game.localSeat];reset();game.mode=previousMode;if(game.mode==='quick'&&Object.hasOwn(CHASSIS,previousType)){game.connectQuick(previousType);}else{game.view='start';game.render();}game.$('decision').scrollIntoView?.({block:'start',behavior:'instant'});}
function freshSeed(){if(globalThis.crypto?.getRandomValues){const values=new Uint32Array(1);globalThis.crypto.getRandomValues(values);return values[0]}return (Date.now()^Math.floor(Math.random()*0x100000000))>>>0}
function create(type,seedOverride=null){if(game.mode==='quick'){game.connectQuick(type);return;}game.$('roundSummary').replaceChildren();const seed=game.mode==='tutorial'?TUTORIAL_SEED:seedOverride??freshSeed(),random=rng(seed),bots=['bruiser','rogue','ranged'];for(let i=game.mode==='tutorial'?0:bots.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bots[i],bots[j]]=[bots[j],bots[i]]}game.initialTypes=[type,...bots];game.match=attachRandom(createMatch(game.initialTypes,seed));game.match.localMatchId=String(Date.now())+'-'+seed;draftPool(game.match);if(game.mode==='tutorial')prepareTutorialRound(game.match);game.view='draft';game.chosen=null;game.log('Match seed: '+seed+' · Bot chassis: '+bots.join(', '));game.log('Match created. First draft precedes combat.');processBots();game.render()}
function processBots(){while(game.match.phase==='draft'&&game.match.draft.order[game.match.draft.turn]!==0){const index=game.match.draft.order[game.match.draft.turn],choice=game.mode==='tutorial'?tutorialBotPick(game.match,index):chooseCpuDraft(game.match,index);if(!choice){skipDraft(game.match,index);continue;}assign(game.match,index,choice.card.uid,choice.chassisIndex,choice.passiveSlot,game.mode==='tutorial'?null:choice);game.log(game.match.players[index].name+' drafts '+choice.card.name)}checkpoint();if(game.match.phase==='combat')startCombat()}
function startCombat(openingCamera=null){game.profile=game.combatProfile(true);if(game.opening.viewport){openingCamera??=game.opening.viewport.camera;game.clearHostBanner();}game.cancelFinale();game.prewarmer.stop();game.warmKey='';game.replayDone=false;game.$('fighterInfo').open=false;game.inspectPage='stats';game.advancedOpen=false;game.inspected=null;game.portraitCamera.reset(game.localSeat,game.settings.reducedMotion,game.view==='draft'&&(!!openingCamera||!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches),openingCamera);game.recentCombatEvents=[];game.effects=[];game.particles.clear();game.dotReadouts.clear();game.healingReadouts.clear();game.battle=beginCombat(game.match,{roundLedger:true,combatLog:true});game.canvas.dataset.combatSpawn=JSON.stringify(game.battle.units.map(u=>[u.id,u.x,u.y]));game.previousMotion=null;game.animationMotion.reset();game.visualBattle=game.animationMotion.decorate(game.battle);game.finishBuffer.reset(game.match);game.defeatTracker.reset();game.healthTrails.reset(game.battle);game.view='fight';game.last=performance.now();game.localCombatStart=game.last+ENTRANCE_MS;game.acc=0;game.$('speed').disabled=!!game.online;if(game.online)game.$('speed').value='1';game.log('Round '+game.match.round+' begins: '+game.battle.arena.name);game.restartFrame();game.render();game.draw();const roundBattle=game.battle;requestAnimationFrame(()=>{if(game.view==='fight'&&game.battle===roundBattle){window.scrollTo({top:0,left:0,behavior:'instant'});}})}
function endCombat(){
 game.completedDraft=game.match.draft;game.combatLogUI.remember(game.battle);const result=completeCombat(game.match,game.battle);showResult(result,game.completedDraft);
}
function showResult(result,draft){
 if(game.finale||((game.view==='over'||game.view==='results')&&game.lastResult?.round===result.round))return;
 if(game.view==='fight'&&!document.hidden){
  // Leave at least 400ms of the server's results window for the next phase.
  const budget=game.online&&game.onlineState?.phase==='results'?Math.max(0,game.onlineState.deadline-game.estimatedServerTime()-400):Infinity;
  const sequence=game.finishBuffer.read(result,{matchFinal:game.match.phase==='finished',reducedMotion:game.settings.reducedMotion,budget});
  if(sequence){game.startFinale(sequence,result,draft);return;}
 }
 presentResult(result,draft);
}
function presentResult(result,draft){
 game.completedDraft=draft;if(!game.draftArchive.some(d=>d.originalPool[0]?.uid===draft.originalPool[0]?.uid))game.draftArchive.push(JSON.parse(JSON.stringify(draft)));game.lastResult=result;
 if(game.mode!=='tutorial'&&(game.match.phase==='finished'||game.match.players[game.localSeat]?.hp<=0)){const fit=game.onlineState?.outfits?.[game.localSeat]||game.localOutfit||defaultArmoryProfile();saveMenuSquad(game.menuStorage,game.match.players[game.localSeat]?.squad,fit);}
 game.view=game.match.phase==='finished'?'over':'results';game.$('speed').disabled=true;if(!game.online&&game.mode==='solo'){if(game.view==='over'){recordSolo(game.match);clearSolo();}else checkpoint();}
 renderRoundResults({$:game.$,result,match:game.match,localSeat:game.localSeat,COLORS:game.COLORS,view:game.view,log:game.log,reset,playAgain});
 if(game.view==='over'){
  const feedback=document.createElement('button');
  feedback.type='button';feedback.className='secondary';feedback.textContent='Send feedback';
  feedback.onclick=()=>window.dispatchEvent(new Event('open-feedback'));
  game.$('roundSummary').append(feedback);
 }
 if(game.view==='over'&&game.online&&game.match.players[game.localSeat]?.hp>0){const b=document.createElement('button');b.type='button';b.className='secondary champion-victory-action';b.textContent='Save / nominate squad';b.title='Save your winner to enter Champions Day';b.onclick=()=>{reset();game.handoff(()=>game.championsUI?.open({victory:true}),false);};game.$('matchActions').querySelector('.match-actions')?.append(b);}
 if(game.mode==='tutorial'){const recap=document.createElement('div');recap.className='tutorial-recap';const title=document.createElement('strong');title.textContent=result.round>=TUTORIAL_ROUNDS?'Tutorial complete':'Lesson '+result.round+'/'+TUTORIAL_ROUNDS+' · '+tutorialLesson(result.round).title;const short=document.createElement('p');short.textContent=tutorialRecapLabel(result);const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Details';const note=document.createElement('p');note.textContent=tutorialResult(result,draft,game.match);details.append(summary,note);recap.append(title,short,details);game.$('results').append(recap);}
 game.render();
 if(game.view==='over')game.$('resultsPanel').scrollIntoView?.({block:'start',behavior:'instant'});
 else if(game.view==='results')requestAnimationFrame(()=>{if(game.view==='results'&&game.lastResult===result)globalThis.window?.scrollTo?.({top:0,left:0,behavior:'instant'});});
 game.draw();
}
function next(){if(game.online||game.view!=='results')return;if(game.mode==='tutorial'&&game.lastResult.round>=TUTORIAL_ROUNDS){reset();return;}if(game.mode==='tutorial')prepareTutorialRound(game.match);game.view='draft';game.chosen=null;processBots();game.render()}

return {checkpoint,resumeSolo,reset,activeMatchView,requestRestart,playAgain,freshSeed,create,processBots,startCombat,endCombat,showResult,presentResult,next};
}
