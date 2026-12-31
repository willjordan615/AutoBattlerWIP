// tutorial flow for the persistent game controller.
import {TUTORIAL_ROUNDS,tutorialLesson} from '../tutorial.js?v=2026-12-20-population-rate-6122';
import {applyModuleGlyph} from '../browser/module-glyphs.js?v=2026-12-20-population-rate-6122';
import {TUTORIAL_CUES,tutorialAction,renderTutorialDiagram} from '../browser/tutorial-cues.js?v=b11-625';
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

// Called after the ordinary draft and squad have been rendered, so all native actions remain intact.
function guideTutorialDraft(){
 const layout=game.$('layout'),advance=game.$('advance');
 if(game.mode!=='tutorial'||game.view!=='draft'||!game.match){
  if(layout.hasAttribute('data-tutorial-motion')){
   for(const node of layout.querySelectorAll('[data-tutorial-guide]'))node.removeAttribute('data-tutorial-guide');
   layout.removeAttribute('data-tutorial-motion');
  }
  return;
 }
 const round=game.match.round,cue=TUTORIAL_CUES[round-1];
 if(!cue)return;
 layout.setAttribute('data-tutorial-motion',game.settings.reducedMotion?'static':'normal');
 const mark=node=>{if(node&&!node.disabled)node.setAttribute('data-tutorial-guide','true');};
 const cards=Array.from(game.$('choices').querySelectorAll('.draft-card:not(:disabled)'));
 const scout=game.$('squad').querySelector('.draft-squad-more');
 const apply=()=>{
  for(const node of layout.querySelectorAll('[data-tutorial-guide]'))node.removeAttribute('data-tutorial-guide');
  const action=tutorialAction({round,chosen:game.chosen,scouted:game.tutorialScoutedRound===round});
  label.textContent=action==='confirm'?'Confirm ✓':action==='scout'?'Inspect builds':cue.label;
  if(action==='confirm'){mark(advance);return;}
  if(action==='scout'&&scout){mark(scout);return;}
  const recruits=cards.filter(card=>card.dataset.kind==='unit');
  for(const card of action==='recruit'&&recruits.length?recruits:cards)mark(card);
 };
 if(scout){const open=scout.onclick;scout.onclick=()=>{game.tutorialScoutedRound=round;open?.();apply();};}
 const info=game.$('phaseInfo');for(const child of Array.from(info.childNodes))if(child.nodeType===3)child.remove();
 const note=document.createElement('span');note.className='tutorial-prompt';
 const briefing=document.createElement('button');briefing.type='button';briefing.className='secondary tutorial-briefing-button';
 briefing.textContent='ⓘ';briefing.setAttribute('aria-label','Lesson details');briefing.setAttribute('aria-haspopup','dialog');briefing.onclick=showTutorialBriefing;
 const label=document.createElement('span');label.className='tutorial-cue-label';label.textContent=cue.label;
 note.append(renderTutorialDiagram(document,round,applyModuleGlyph),label,briefing);info.prepend(note);
 apply();
}
return {guideTutorialDraft,showTutorialBriefing,rememberTutorialOffer,offerTutorial,startTutorial};
}
