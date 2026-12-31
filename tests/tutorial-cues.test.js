import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TUTORIAL_CUES,tutorialAction,tutorialRecapLabel,renderTutorialDiagram} from '../src/browser/tutorial-cues.js';
test('tutorial cues guide choices without restricting the draft',()=>{
 assert.deepEqual([1,2,3,4].map(round=>tutorialAction({round})),['pick','recruit','scout','scout']);
 for(const round of [1,2,3,4]){
  assert.equal(tutorialAction({round,chosen:'any-legal-pick'}),'confirm');
  assert.equal(tutorialAction({round,chosen:'skip'}),'confirm');
 }
 assert.equal(tutorialAction({round:3,scouted:true}),'pick');
 assert.equal(tutorialAction({round:4,scouted:true}),'pick');
});
test('all four diagrams have a short accessible explanation and display their real glyphs',()=>{
 const doc={createElement:()=>({children:[],textContent:'',append(...nodes){this.children.push(...nodes);},setAttribute(){}})};
 for(let round=1;round<=4;round++){
  const keys=[];
  const diagram=renderTutorialDiagram(doc,round,(_,key)=>{keys.push(key);return true;});
  assert.ok(diagram.children.length>=3);
  assert.deepEqual(keys,TUTORIAL_CUES[round-1].groups.flat().filter(k=>!k.endsWith('%')));
  assert.ok(TUTORIAL_CUES[round-1].label.length<=40);
  assert.ok(tutorialRecapLabel({round}).length<=40);
 }
 assert.deepEqual(TUTORIAL_CUES[1].groups.map(g=>g.at(-1)),['100%','85%','70%']);
});
test('guide is presentation-only and full lesson briefing is optional',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const screen=read('src/game/match-screen.js'),flow=read('src/game/tutorial-flow.js'),css=read('styles/interface-polish/tutorial.css');
 assert.match(screen,/game\.renderDraftSquad\(\);game\.guideTutorialDraft\(\)/);
 assert.doesNotMatch(screen,/tutorialBriefedRound!==.*showTutorialBriefing/);
 assert.match(flow,/game\.mode!=='tutorial'\|\|game\.view!=='draft'/);
 assert.match(flow,/briefing\.onclick=showTutorialBriefing/);
 assert.match(flow,/querySelectorAll\('\.draft-card:not\(:disabled\)'\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
