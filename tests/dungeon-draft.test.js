import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,createMatch,assign,canEquip} from '../src/headless.js?v=engine-360-r16';
import {applyDraftCard,drawEquipment,expeditionSquad,moduleCards} from '../src/dungeon-draft.js';
import {createDescent,advanceDepth} from '../src/dungeon-descent.js?v=descent-1';
import {grantKillRewards} from '../src/dungeon-progression.js';
import {makeChassis,rng,stats} from '../src/simulation.js';
test('every arena equipment card produces exactly the same chassis via expedition assignment',()=>{
 for(const card of catalog.filter(c=>c.kind!=='unit')){
  const a=createMatch(['bruiser'],1),b=[makeChassis('bruiser')];
  a.draft={pool:[{...card,uid:'arena'}],order:[0],turn:0,picks:[]};
  assign(a,0,'arena',0,0);applyDraftCard(b,0,card);
  assert.deepEqual(b[0],a.players[0].squad[0],card.name);
 }
});
test('utility presets, stack caps and replacements obey actual arena rules',()=>{
 const squad=expeditionSquad(8127,'utility');
 assert.deepEqual(squad.map(c=>c.passives),[['wake'],['dash','backstep'],['dodge']]);
 assert.deepEqual(squad.map(c=>c.modules.length),[2,2,1]);
 const card=key=>moduleCards.find(c=>c.key===key);
 applyDraftCard(squad,1,card('dash'));
 assert.equal(squad[1].mods.dash,2);assert.equal(canEquip(squad[1],card('dash')),false);
 assert.throws(()=>applyDraftCard(squad,1,card('dash')));
 applyDraftCard(squad,1,card('regen'),0);
 assert.equal(squad[1].mods.dash,0);
 assert.deepEqual(squad[1].passives,['regen','backstep']);
 assert.ok(squad[1].modules.every(m=>!m.name.includes('Dash')));
});
test('seeded loadouts and rewards use legal arena inventory rather than hidden modifiers',()=>{
 for(let seed=8127;seed<8151;seed++){
  const a=expeditionSquad(seed,'drafted'),b=expeditionSquad(seed,'drafted');
  assert.deepEqual(a,b);
  assert.equal(a.length,3);
  const random=rng(seed);
  for(let i=0;i<30;i++){
   const pick=drawEquipment(a,[0,1,2],random);
   assert.ok(pick&&moduleCards.includes(pick.card));
   for(const c of a){
    assert.ok(c.passives.length<=2);
    assert.equal(new Set(c.passives).size,c.passives.length);
    for(const key of ['dash','backstep','dodge','flank','intercept','coordinated']){
     assert.ok(c.mods[key]<=(key==='coordinated'?1:2));
     assert.equal(c.mods[key]>0,c.passives.includes(key));
    }
   }
  }
 }
});
test('procedural kill rewards are real picks and their complete chassis survives floor transition',()=>{
 const run=createDescent(8127),party=run.battle.units.filter(u=>u.owner===0);
 party[0].hp=0;for(const e of run.battle.units.filter(u=>u.owner!==0))e.hp=0;
 grantKillRewards(run);
 assert.ok(run.rewards.length);
 for(const reward of run.rewards){
  assert.ok(moduleCards.some(c=>c.key===reward.key&&c.kind===reward.kind));
  assert.notEqual(reward.fighter,party[0].id);
 }
 for(const u of party.filter(u=>u.hp>0))assert.equal(u.maxHp,stats(u).hp);
 const builds=party.map(u=>structuredClone(u.chassis));
 run.status='complete';assert.ok(advanceDepth(run));
 assert.deepEqual(run.battle.units.filter(u=>u.owner===0).map(u=>u.chassis),builds);
 assert.equal(run.battle.units[0].hp,0);
});
