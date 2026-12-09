import test from 'node:test';
import assert from 'node:assert/strict';
import {DUNGEON_ROOMS,createExpedition,startRoom,stepExpedition,advanceRoom} from '../src/dungeon-lab.js';
import {STEP,bound,radiusOf} from '../src/simulation.js';
test('all dungeon diagnostic rooms spawn legal two-faction encounters',()=>{
 for(let i=0;i<DUNGEON_ROOMS.length;i++){
  const run=createExpedition(8127,i);assert.ok(startRoom(run));
  assert.equal(run.battle.units.filter(u=>u.owner===0).length,3);
  for(const u of run.battle.units){
   const copy={...u};bound(copy,run.battle.arena);
   assert.equal(copy.x,u.x);assert.equal(copy.y,u.y);
  }
  assert.equal(run.battle.arena.navigationMode,'exact');
 }
});
test('expedition uses real fixed step combat and deterministic outcomes',()=>{
 const play=()=>{
  const run=createExpedition();startRoom(run);
  for(let i=0;i<920&&run.status==='fighting';i++)stepExpedition(run);
  assert.notEqual(run.status,'fighting');assert.ok(run.history.length===1);
  assert.ok(run.battle.units.some(u=>u.combatStats.attacks>0));
  return {history:run.history,units:run.battle.units.map(u=>[u.x,u.y,u.hp])};
 };
 assert.deepEqual(play(),play());
});
test('reward applies to surviving fighter and carries health fractions and casualties across rooms',()=>{
 const run=createExpedition();startRoom(run);
 const party=run.battle.units.filter(u=>u.owner===0);
 party[0].hp=party[0].maxHp*.6;party[1].hp=0;
 for(const e of run.battle.units.filter(u=>u.owner===1))e.hp=0;
 stepExpedition(run);assert.equal(run.status,'reward');
 assert.equal(advanceRoom(run,1,'damage'),false);
 assert.equal(advanceRoom(run,0,'invalid'),false);
 assert.equal(advanceRoom(run,0,'hp'),true);assert.equal(run.room,1);
 assert.equal(run.squad[0].mods.hp,1);
 const next=run.battle.units.filter(u=>u.owner===0);
 assert.ok(Math.abs(next[0].hp/next[0].maxHp-.6)<1e-9);
 assert.equal(next[1].hp,0);
});
test('timeout is not misreported as a room clear',()=>{
 const run=createExpedition(1,2);startRoom(run);run.battle.time=30;
 stepExpedition(run);assert.equal(run.status,'failed');
});
