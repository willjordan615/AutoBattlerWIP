import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,draftPool,assign,skipDraft,fight} from '../src/headless.js';
import {TUTORIAL_SEED,TUTORIAL_ROUNDS,prepareTutorialRound,tutorialBotPick,tutorialLesson,tutorialResult} from '../src/tutorial.js';

function start(type){const m=createMatch([type,'bruiser','rogue','ranged'],TUTORIAL_SEED);draftPool(m);prepareTutorialRound(m);return m;}
function bots(m){while(m.phase==='draft'&&m.draft.order[m.draft.turn]!==0){const seat=m.draft.order[m.draft.turn],pick=tutorialBotPick(m,seat);if(pick)assign(m,seat,pick.card.uid,pick.chassisIndex,pick.passiveSlot);else skipDraft(m,seat);}}
function pick(m,card){if(card)assign(m,0,card.uid,0,0);else skipDraft(m,0);bots(m);assert.equal(m.phase,'combat');return fight(m);}
test('opening exhibition is a genuine, survivable loss for every offered pick and chassis',()=>{
 for(const type of ['bruiser','rogue','ranged']){
  for(const id of [null,...start(type).draft.pool.map(c=>c.uid)]){
   const m=start(type),result=pick(m,m.draft.pool.find(c=>c.uid===id));
   assert.ok(result.ranking.indexOf(0)>0,type+' '+id+' must lose');
   assert.ok(result.damage[0]>0&&m.players[0].hp>0);
   assert.match(tutorialResult(result),/A round loss is not a match loss/);
  }
 }
});
test('directed match keeps recruitment available, preserves human builds and uses normal round progression',()=>{
 const m=start('bruiser');
 const first=pick(m,m.draft.pool[0]);
 assert.equal(m.round,2);
 const previous=m.players[0].squad[0];
 const hp=m.players[0].hp,order=m.draft.order.slice();
 prepareTutorialRound(m);bots(m);
 assert.equal(m.players[0].hp,hp);assert.deepEqual(m.draft.order,order);
 const recruit=m.draft.pool.find(c=>c.kind==='unit');assert.ok(recruit);
 pick(m,recruit);assert.equal(m.players[0].squad.length,2);assert.equal(m.players[0].squad[0],previous);
 for(let round=3;round<=TUTORIAL_ROUNDS;round++){assert.equal(m.round,round);prepareTutorialRound(m);bots(m);assert.ok(tutorialLesson(round));pick(m,null);}
 assert.equal(m.history.length,TUTORIAL_ROUNDS);assert.ok(m.players[0].hp>0);
});
test('ordinary match has no scripted opponents or draft overrides',()=>{
 const m=createMatch(undefined,TUTORIAL_SEED);draftPool(m);
 assert.ok(m.players.every(p=>p.squad.length===1));assert.equal(m.draft.pool.length,6);
});

test('recaps explain actual match HP, draft priority, recruitment and completion',()=>{
 const result={round:1,ranking:[1,2,3,0],damage:[9,0,3,6],remaining:[91,100,97,94]};
 assert.match(tutorialResult(result,null,{draft:{order:[0,3,2,1]}}),/9 match HP.*91 left.*draft first/);
 const recruit={picks:[{player:0,uid:'2-0'}],originalPool:[{uid:'2-0',kind:'unit',name:'Recruit Ranged'}]};
 assert.match(tutorialResult({...result,round:2},recruit),/You recruited Ranged/);
 assert.match(tutorialResult({...result,round:2},{picks:[{player:0,skipped:true}],originalPool:[]}),/kept your current squad/);
 assert.match(tutorialResult({...result,round:3,combatReport:[{owner:0,prevented:12,evaded:2},{owner:1,prevented:99}]}),/12 damage blocked · 2 attacks evaded/);
 assert.match(tutorialResult({...result,round:4,ranking:[0,1,2,3]}),/won the final exercise.*Solo or Quick Play/);
});

test('all four lessons retain a full objective, rules and observation section',()=>{
 for(let i=1;i<=TUTORIAL_ROUNDS;i++){
  const l=tutorialLesson(i);
  assert.ok(l.objective.length>60&&l.rules.length>90&&l.observe.length>60);
 }
 assert.match(tutorialLesson(2).rules,/85%.*70%.*two slots/);
 assert.match(tutorialLesson(4).rules,/Piercing.*does not reduce defense/);
});
