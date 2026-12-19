// tutorial flow for the persistent game controller.
import {TUTORIAL_ROUNDS,tutorialLesson} from '../tutorial.js?v=2026-12-18-movement-efficiency-6114';
export function createGameTutorialFlow(game){
function showTutorialBriefing(){
 if(game.mode!=='tutorial'||game.view!=='draft'||!game.match)return;
 const lesson=tutorialLesson(game.match.round),dialog=game.$('tutorialBriefing');
 game.$('tutorialBriefingTitle').textContent=lesson.title;game.$('tutorialBriefingStep').textContent='Training · '+game.match.round+' of '+TUTORIAL_ROUNDS;
 game.$('tutorialBriefingObjective').textContent=lesson.objective;game.$('tutorialBriefingRules').textContent=lesson.rules;game.$('tutorialBriefingObserve').textContent=lesson.observe;
 const steps=game.$('tutorialBriefingSteps');steps.replaceChildren();
 for(let i=1;i<=TUTORIAL_ROUNDS;i++){const step=document.createElement('span');step.textContent=String(i);step.setAttribute('data-state',i<game.match.round?'done':i===game.match.round?'current':'upcoming');if(i===game.match.round)step.setAttribute('aria-current','step');steps.append(step);}
 game.tutorialBriefedRound=game.match.round;if(!dialog.open)dialog.showModal();game.$('tutorialBriefingContinue').focus();
}
function rememberTutorialOffer(){game.tutorialOffered=true;try{localStorage.setItem(game.tutorialOfferKey,'yes');}catch{}}
function offerTutorial(){if(globalThis.rabbleBoot?.pending||game.$('betaStatisticsNotice').open||game.sceneHost?.pending||game.armoryBusy()||game.championSceneActive||game.liveStandingsOpen()||game.view!=='mode'||game.online||game.tutorialOffered)return;try{if(localStorage.getItem(game.tutorialOfferKey)==='yes'){game.tutorialOffered=true;return;}}catch{}const dialog=game.$('tutorialInvite');if(dialog.open)return;rememberTutorialOffer();dialog.showModal();}
function startTutorial(){if(game.online||!['mode','options'].includes(game.view))return;rememberTutorialOffer();if(game.$('tutorialInvite').open)game.$('tutorialInvite').close();game.mode='tutorial';game.view='start';game.render();}

return {showTutorialBriefing,rememberTutorialOffer,offerTutorial,startTutorial};
}
