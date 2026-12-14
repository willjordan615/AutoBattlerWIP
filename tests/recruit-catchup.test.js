import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,draftPool,assign,legal} from '../src/headless.js';
function setup({winner=3,loser=1,eliminate=false,roll=.5,recruitRoll=.5}={}){
 const m=createMatch();m.round=2;m.lastRanking=[0,1,2,3];
 while(m.players[0].squad.length<winner)m.players[0].squad.push(structuredClone(m.players[0].squad[0]));
 const seat=eliminate?2:3;if(eliminate)m.players[3].hp=0;
 while(m.players[seat].squad.length<loser)m.players[seat].squad.push(structuredClone(m.players[seat].squad[0]));
 const poolSize=m.players.filter(p=>p.hp>0).length+2;let draws=0;
 m.random=()=>++draws<=poolSize?roll:recruitRoll;
 return {m,seat,poolSize,draws:()=>draws};
}
test('a smaller lowest-ranked living squad gets first refusal on one random recruit',()=>{
 const keys=[];
 for(const r of [.01,.4,.9]){
  const {m,seat,poolSize,draws}=setup({recruitRoll:r});draftPool(m);
  const recruits=m.draft.pool.filter(c=>c.kind==='unit');
  assert.equal(recruits.length,1);assert.equal(m.draft.pool.length,poolSize);
  assert.equal(draws(),poolSize+1);assert.equal(m.draft.order[0],seat);
  assert.deepEqual(m.draft.pool,m.draft.originalPool);assert.equal(new Set(m.draft.pool.map(c=>c.uid)).size,poolSize);
  const card=recruits[0];keys.push(card.key);assert.ok(legal(m.players[seat],card));
  assert.equal(m.players[seat].squad.length,1);assign(m,seat,card.uid);assert.equal(m.players[seat].squad.length,2);
 }
 assert.equal(new Set(keys).size,3);
});
test('catch-up also applies to two versus three, and skips eliminated players',()=>{
 for(const config of [{winner:3,loser:2},{winner:2,loser:1,eliminate:true}]){
  const {m,seat,poolSize}=setup(config);draftPool(m);
  assert.equal(m.draft.order[0],seat);assert.equal(m.draft.pool.length,poolSize);assert.equal(m.draft.pool.filter(c=>c.kind==='unit').length,1);
 }
});
test('equal or larger losing squad and opening draft do not alter natural offer draws',()=>{
 for(const config of [{winner:2,loser:2},{winner:1,loser:3},{winner:1,loser:1}]){
  const {m,poolSize,draws}=setup(config);draftPool(m);assert.equal(m.draft.pool.filter(c=>c.kind==='unit').length,0);assert.equal(draws(),poolSize);
 }
 const {m,poolSize,draws}=setup();m.lastRanking=[];m.round=1;draftPool(m);assert.equal(draws(),poolSize);assert.equal(m.draft.pool.filter(c=>c.kind==='unit').length,0);
});
test('natural recruitment remains unchanged when catch-up condition is met',()=>{
 const {m,poolSize}=setup({roll:.01,recruitRoll:.5});draftPool(m);
 assert.equal(m.draft.pool.length,poolSize);assert.equal(m.draft.pool.filter(c=>c.kind==='unit').length,2);
});
