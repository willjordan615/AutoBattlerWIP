import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,canEquip,COOPERATIVE_KEYS} from '../src/headless.js';
import {makeChassis} from '../src/simulation.js';
import {types,cards,builds,equip,stackOptions,moduleContext,run} from '../scripts/final-audit-builds.js';
import {moduleCases,moduleSeeds,trial} from '../scripts/final-audit-modules.js';
import {compareModules,EXPANSION} from '../scripts/module-comparison.js';
const roster=(size=3)=>[{name:'P0',hp:100,squad:Array.from({length:size},(_,i)=>makeChassis(types[i%types.length]))}];
test('paired harness manifest follows every live non-recruit offer and legal stack count',()=>{
 assert.deepEqual(cards,catalog.filter(c=>c.kind!=='unit'));
 assert.deepEqual(EXPANSION,cards.map(c=>c.key));
 const cases=moduleCases();
 assert.equal(new Set(cases.map(c=>c.card.key)).size,cards.length);
 for(const card of cards){
  const counts=stackOptions(card),players=roster(1),ch=players[0].squad[0];
  assert.ok(counts.length>0);
  for(const n of counts){assert.ok(canEquip(ch,card));equip(players,0,0,card.key);}
  if(counts.length<3)assert.equal(canEquip(ch,card),false,card.key);
  for(const c of cases.filter(c=>c.card===card))assert.equal(c.n,types.length*moduleSeeds(c.stacks).length*(COOPERATIVE_KEYS.has(card.key)?2:3));
 }
 assert.deepEqual(stackOptions(cards.find(c=>c.key==='pathfinder')),[1]);
 assert.equal(new Set(moduleSeeds(1).map(s=>s%4+':'+s%3)).size,12);
});
test('every predefined build and stress extension uses live cards and legal slots',()=>{
 for(const b of builds)for(const size of [2,3]){
  const players=roster(size);players[0].squad[0]=makeChassis(b.type);
  for(const [slot,key] of [...b.core,...b.other,...b.stress]){
   const ch=players[0].squad[slot],card=cards.find(c=>c.key===key);
   assert.ok(card&&ch&&canEquip(ch,card),b.name+': '+key);
   if(card.kind==='passive'||card.kind==='utility')assert.ok(ch.passives.length<2||ch.passives.includes(key),b.name+' evicts an earlier pick');
   if(card.kind==='morphology')assert.ok(!ch.mods.growth&&!ch.mods.shrink,b.name+' replaces earlier morphology');
   equip(players,0,slot,key);
  }
 }
});
test('Pathfinder paired controls contain the same relevant utility',()=>{
 const card=cards.find(c=>c.key==='pathfinder');
 for(const size of [1,2,3]){
  const p=roster(size),key=moduleContext(p,0,0,card);
  assert.equal(key,size===1?'dash':'intercept');
  assert.equal(p[0].squad[0].mods[key],1);
  equip(p,0,0,card.key);
  assert.equal(p[0].squad[0].tactics.pathfinder,1);
  assert.equal(p[0].squad[0].mods[key],1);
 }
});
test('both paired entry points execute the current engine',()=>{
 const card=cards.find(c=>c.key==='pathfinder');
 for(const enabled of [false,true]){
  const r=trial(card,1,1,'rogue',4200,enabled);
  assert.ok(Number.isFinite(r.hp)&&r.placement>=1&&r.placement<=4);
 }
 const r=compareModules({keys:['pathfinder'],seeds:1,sizes:[1],teams:[2],stackCounts:[1,2],backgrounds:[false]});
 assert.equal(r.pairedRounds,types.length);assert.ok(r.rows.every(x=>x.stacks===1&&Number.isFinite(x.delta.hp)));
});

test('current specialized and stress build runner smoke',()=>{
 for(const name of ['kite','formation']){
  const row=run(builds.find(b=>b.name===name),7300,2,'stressfull');
  assert.ok(Number.isFinite(row.hp)&&row.place>=1&&row.place<=4);
 }
});
