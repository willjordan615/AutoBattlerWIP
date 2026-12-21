// match screen for the persistent game controller.
import {performanceTelemetry} from '../browser/performance-telemetry.js?v=2026-12-20-population-rate-6122';
import {CHASSIS} from '../simulation.js?v=engine-360-r16';
import {TUTORIAL_ROUNDS,tutorialLesson} from '../tutorial.js?v=2026-12-20-population-rate-6122';
import {renderDraftView,renderOpponentBuilds} from '../browser/draft-view.js?v=2026-12-20-population-rate-6122';
import {readMenuRun} from '../browser/menu-encounter.js?v=2026-12-20-population-rate-6122';
export function createGameMatchScreen(game){
function button(text,detail,fn){const b=document.createElement('button');b.className='choice';const title=document.createElement('strong');title.textContent=text;const desc=document.createElement('span');desc.textContent=detail;b.append(title,desc);b.onclick=fn;return b}
// Retain the native text and previous glyph until the illustration loads.
function illustrateMode(button,key){
 const art=document.createElement('img');
 art.alt='';art.draggable=false;art.hidden=true;
 art.onload=()=>{art.hidden=false;button.classList.add('illustrated')};
 art.src='./assets/art/menu/'+key+'.webp?v=wood1';
 button.prepend(art);
}
function render(){
 const preparing=game.view==='draft'&&game.onlineState?.phase==='preparing';
 game.maybeShowTelemetryNotice();
 performanceTelemetry.setScene(game.menuViewport()?'menu':game.mode,['fight','intro'].includes(game.view));
 // Both modes share the first-draft court; Solo skips the timed opening.
 if(game.view==='draft'&&game.match&&game.mode!=='tutorial'&&!game.opening.viewport){game.opening.names=game.match.players.map(p=>p.name);game.startIntroViewport();}
 const returningToMenu=game.view==='mode'&&(game.audioPhase==='start'||game.audioPhase==='over'||game.audioPhase==='results'||game.audioPhase==='fight');if(game.view!=='mode'){game.returnToLiveStandings=false;if(game.liveStandingsOpen())game.closeLiveStandings(false);}if(game.view!=='mode'&&game.sceneHandoff)game.finishHandoff();if(game.view!=='mode'&&(game.armoryScene||game.armoryPrepared))game.closeArmory(false);if(game.view!=='mode'&&game.codexPlayer?.active)game.closeCodex(false);if(game.view!=='mode'&&game.championSceneActive){game.championsUI?.dismiss();game.closeChampionScene(false);}if(game.view!=='draft'&&game.$('draftInfoDialog').open)game.$('draftInfoDialog').close();if(game.view!=='draft'&&game.$('tutorialBriefing').open)game.$('tutorialBriefing').close();if((!game.activeMatchView()||game.audioPhase!==game.view)&&game.$('draftRestartDialog').open)game.$('draftRestartDialog').close();if(!game.activeMatchView()&&game.$('matchMenuDialog').open)game.$('matchMenuDialog').close();if(game.audioPhase!==game.view){if(game.audioPhase==='fight')game.audio.stop('combat');if(game.view==='fight')game.audio.play('start');else if((game.view==='results'||game.view==='over')&&game.audioPhase==='fight')game.audio.play('finish');game.audioPhase=game.view;}game.syncAnalytics();game.$('layout').setAttribute('data-phase',game.view);game.$('layout').dataset.introBoard=String(game.introBoard());game.$('layout').dataset.roundPreparing=String(preparing);game.$('matchMenu').hidden=!game.activeMatchView();game.$('restart').hidden=game.activeMatchView()||game.view==='queue';game.syncMenuViewport();game.syncCombatTray();game.syncEventTray();game.$('draftFeedback').setAttribute('data-static',String(game.settings.reducedMotion));game.$('battlePanel').hidden=game.view==='draft';game.syncDraftStage();game.syncResultHeading();game.$('seedInfo').textContent=game.match?'Seed: '+game.match.seed+' · Starting fighters: '+game.initialTypes.join(', '):'Start a match to see reproducibility data.';game.$('exportMatch').disabled=!game.match;const root=game.$('choices');root.replaceChildren();const selection=game.$('draftSelection');selection.replaceChildren();selection.hidden=true;game.$('round').textContent='Round '+(game.view==='results'&&game.lastResult?game.lastResult.round:game.match?.round||1);const phase=game.$('phaseTitle'),info=game.$('phaseInfo'),status=game.$('status'),advance=game.$('advance');advance.style.display='none';advance.disabled=true;const skip=game.$('skipDraft');skip.style.display='none';skip.disabled=true;
 if(game.view==='mode'){status.textContent='Choose mode';phase.textContent='Play';info.textContent='Choose how to play.';const solo=button('Solo','Arena & dungeon preview',()=>game.handoff(()=>{game.mode='solo';game.view='start';render()},false)),quick=button('Quick Play','Players & AI opponents',()=>game.connectQuick(game.queueChassis)),
 extraction=button('Extraction','Loot and escape',()=>location.assign('./expedition.html')),
 ranked=button('Champions Arena','Your winning squads',()=>{if(game.menuDemo?.championsActive)game.openLiveStandings();else game.handoff(()=>game.championsUI?.open(),false);}),armory=button('Armory','Customize fighters and arenas',()=>game.openArmory()),guide=button('Codex','Explore modules and live examples',()=>game.handoff(game.openCodex)),options=button('Options','Graphics, sound, accounts, history and privacy',()=>{game.view='options';render();game.historyUI?.refreshLocal();if(game.$('historyPanel').open)game.historyUI?.refreshOnline();if(game.$('accountPanel').open)game.accountUI?.refresh()});for(const [key,b] of [['solo',solo],['quick',quick],['extraction',extraction],['ranked',ranked],['armory',armory],['guide',guide],['options',options]]){b.classList.add('mode-choice');b.setAttribute('data-art',key);illustrateMode(b,key);root.append(b);}game.syncChampionsButton();}
 if(game.view==='options'){status.textContent='Options';phase.textContent='Options';info.textContent='Manage device settings, saved matches and optional data sharing.';if(typeof location!=='undefined'&&new URLSearchParams(location.search).has('assetQA')){const lab=button('Dungeon Lab','Developer diagnostic scene',()=>game.openSideScene('dungeon'));lab.classList.add('secondary');root.append(lab);}}
 if(game.view==='queue'){
  status.textContent='Quick Play';phase.textContent='Quick Play';info.textContent=game.connectionMessage||'Joining the queue…';
  const chassis=document.createElement('div');chassis.id='queueChassis';chassis.setAttribute('role','group');chassis.setAttribute('aria-label','Starting chassis');
  for(const [id,c] of Object.entries(CHASSIS)){
   const choice=button(c.name,'',async()=>{const client=game.online;if(!client||client.pendingPick||client.failure||game.onlineState?.status!=='queued'||game.queueChassis===id)return;for(const item of chassis.children)item.disabled=true;const vote=game.$('queueReady');if(vote)vote.disabled=true;await client.setReady(false,id);if(game.online===client&&game.view==='queue')game.updateOnlineClock();});
   choice.classList.add('mode-choice','chassis-choice','queue-chassis-choice');choice.dataset.chassis=id;choice.setAttribute('data-art',id);choice.setAttribute('aria-pressed',String(game.queueChassis===id));choice.disabled=true;chassis.append(choice);
  }
  const stats=document.createElement('p');stats.id='queueChassisStats';stats.setAttribute('aria-live','polite');stats.textContent=game.queueStats(game.queueChassis);
  const actions=document.createElement('div');actions.className='queue-actions';
  const ready=button('Ready','Start early when all are ready.',async()=>{const c=game.online;if(!c||c.pendingPick||c.failure||game.onlineState?.status!=='queued')return;const vote=!game.onlineState.ready;ready.disabled=true;for(const item of chassis.children)item.disabled=true;await c.setReady(vote);if(game.online===c&&game.view==='queue')game.updateOnlineClock();});
  ready.id='queueReady';ready.classList.add('mode-choice');ready.disabled=true;ready.setAttribute('aria-pressed','false');
  const leave=button('Leave queue','',()=>game.leaveQueue());leave.id='queueLeave';leave.classList.add('mode-choice');actions.append(ready,leave);root.append(chassis,stats,actions);
 }
 if(game.view==='intro'){status.textContent='Entering arena';phase.textContent='Entering arena';info.textContent='The first draft begins shortly.';}
 if(game.view==='start'){
  const solo=game.mode==='solo';
  status.textContent='Choose a chassis';
  phase.textContent=solo?'Choose your fighter':'Choose your starting chassis';
  info.textContent=solo?'Draft one upgrade each round. '+(game.connectionMessage||'Combat is automatic.'):(game.mode==='quick'?'Choose your fighter before entering Quick Play. Up to two minutes to find players. ':'Choose a fighter, then draft one upgrade each round. ')+(game.connectionMessage||'Combat is automatic.');if(game.mode==='tutorial')info.textContent='Training · four directed rounds. Choose any chassis. Your squad and match HP carry over; rival builds change between exercises. Draft to shape how your fighters act.';
  for(const [id,c] of Object.entries(CHASSIS)){
   const stats='HP '+c.hp+' · Damage '+c.damage;
   const b=button(c.name,solo?c.desc:c.desc+' · '+stats,()=>game.create(id));
   b.setAttribute('data-art',id);
   b.classList.add('chassis-choice');
   if(solo){
    const line=document.createElement('small');
    line.textContent=stats;
    b.append(line);
   }
   root.append(b);
  }
  if(solo){
   const preview=button('Dungeon Preview','Explore a live world with up to 1,500 actors.',()=>game.openSideScene('dungeon'));
   preview.id='dungeonPreview';
   preview.classList.add('mode-choice');
   preview.setAttribute('data-art','solo');
   root.append(preview);
  }
 }
 if(preparing){status.textContent='Draft locked';phase.textContent='Round '+game.match.round;info.textContent='Preparing combat';}
 else renderDraftView({view:game.view,completedDraft:game.completedDraft,match:game.match,status,phase,info,online:game.online,onlineState:game.onlineState,localSeat:game.localSeat,root,button,choose:game.choose,chosen:game.chosen,COLORS:game.COLORS,advance,skip,selection,pending:!!game.pendingDraft,showDetails:game.showDraftDetails});
 if(game.mode==='tutorial'&&game.view==='draft'){const lesson=tutorialLesson(game.match.round);phase.textContent='Training '+game.match.round+'/'+TUTORIAL_ROUNDS+' · '+lesson.title;const note=document.createElement('span');note.className='tutorial-prompt';const objective=document.createElement('span');objective.textContent=lesson.draft;const briefing=document.createElement('button');briefing.type='button';briefing.className='secondary tutorial-briefing-button';briefing.textContent='Briefing';briefing.setAttribute('aria-haspopup','dialog');briefing.onclick=game.showTutorialBriefing;note.append(objective,briefing);info.prepend(note);if(game.tutorialBriefedRound!==game.match.round)game.showTutorialBriefing();}
 if(game.view==='draft'&&game.draftAssignment?.uid===game.chosen){const slot=game.$('slot');if(slot&&Array.from(slot.options).some(o=>o.value===String(game.draftAssignment.slot))){slot.value=String(game.draftAssignment.slot);slot.onchange?.();}const utility=game.$('passiveSlot');if(utility&&Array.from(utility.options).some(o=>o.value===String(game.draftAssignment.passiveSlot))){utility.value=String(game.draftAssignment.passiveSlot);utility.onchange?.();}}
 if(game.view==='fight'){status.textContent='Combat running';phase.textContent='Combat in progress';info.textContent='Round picks'}
 if(game.view==='results'){status.textContent='Round complete';phase.textContent='Round '+game.lastResult.round+' complete';info.textContent='';if(!game.online){advance.style.display='';advance.disabled=false;advance.textContent=game.mode==='tutorial'&&game.lastResult.round>=TUTORIAL_ROUNDS?'Finish tutorial':'Next draft'}else info.textContent='Next draft starts automatically.'}
 if(game.view==='over'){status.textContent='Match complete';phase.textContent='Match complete';info.textContent=game.match.players.find(p=>p.hp>0)?.name+' wins the match!'}
 game.$('restart').textContent=game.view==='queue'?'Leave queue':game.online?'Leave match':(game.view==='start'||game.view==='options')?'Back':'Restart match';game.renderDraftSquad();renderOpponentBuilds({root:game.$('draftOpponents'),view:preparing?'preparing':game.view,match:game.match,localSeat:game.localSeat,COLORS:game.COLORS,showDetails:game.showDraftDetails});game.renderStandings();game.renderDraftHistory();game.renderInspector();if(game.view==='draft'){const slot=game.$('slot');if(!selection.hidden&&Array.from(selection.children).includes(slot)){const prior=slot.onchange;slot.onchange=()=>{prior?.();game.stageHighlighted();game.draw();};}const utility=game.$('passiveSlot');if(!selection.hidden&&utility&&Array.from(selection.children).includes(utility)){const prior=utility.onchange;utility.onchange=()=>{prior?.();game.stageHighlighted();};}game.draw();}game.menuDemo?.sync(game.menuViewport());if(returningToMenu)game.startArrival();game.recognitionUI?.sync(game.view,game.view==='over'&&game.online?game.onlineState?.completedMatchId:null);if(game.view==='options'){const r=readMenuRun(game.menuStorage).record;game.$('menuSurvivalRecord').textContent=r.seconds?'Courtyard best · '+Math.floor(r.seconds/60)+'m '+r.seconds%60+'s · '+r.kills+' challengers defeated (best)':'Courtyard survival records appear here after watching your squad.';}game.prepareGraphics();game.alignNewDraft();game.phaseTransitions.sync(game.menuViewport()||game.introBoard()?'mode':game.view,game.view==='results'||game.view==='over'?game.lastResult?.round:game.match?.round,{reducedMotion:game.settings.reducedMotion,systemReducedMotion:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,hidden:document.hidden,draftBoard:game.view==='draft'&&game.introBoard()});}

return {button,render};
}
