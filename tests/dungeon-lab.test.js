import test from 'node:test';
import assert from 'node:assert/strict';
import {DUNGEON_ROOMS,CONNECTED_ROOMS,corridorGoal,createExpedition,startRoom,stepExpedition,advanceRoom} from '../src/dungeon-lab.js';
import {STEP,bound,radiusOf,distance,stats} from '../src/simulation.js';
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
 assert.equal(advanceRoom(run,1,'precision'),false);
 assert.equal(advanceRoom(run,0,'invalid'),false);
 assert.equal(advanceRoom(run,0,'vanguard'),true);assert.equal(run.room,1);
 assert.equal(run.squad[0].mods.hp,.35);
 assert.equal(run.squad[0].tactics.vanguard,1);
 const next=run.battle.units.filter(u=>u.owner===0);
 assert.ok(Math.abs(next[0].hp/next[0].maxHp-.6)<1e-9);
 assert.equal(next[1].hp,0);
});
test('timeout is not misreported as a room clear',()=>{
 const run=createExpedition(1,2);startRoom(run);run.battle.time=30;
 stepExpedition(run);assert.equal(run.status,'failed');
});

test('connected expedition physically traverses the corridor before the next encounter',()=>{
 const run=createExpedition(8127,0,{connected:true});assert.ok(startRoom(run));
 assert.equal(run.battle.arena.obstacles,CONNECTED_ROOMS[0].obstacles);
 const party=run.battle.units.filter(u=>u.owner===0);
 party[0].hp=party[0].maxHp*.6;
 for(const e of run.battle.units.filter(u=>u.owner===1))e.hp=0;
 stepExpedition(run);assert.equal(run.status,'reward');
 assert.ok(advanceRoom(run,0,'precision'));assert.equal(run.status,'traveling');
 const before=party.map(u=>({x:u.x,y:u.y}));
 const crossed=new Set(),maxStep=15;
 let ticks=0;
 for(;ticks<1800&&run.status==='traveling';ticks++){
  const old=party.map(u=>({x:u.x,y:u.y}));
  stepExpedition(run);
  for(const [i,u] of party.entries()){
   if(u.x>325&&u.x<395)crossed.add(i);
   assert.ok(distance(old[i],u)<maxStep,'no transition teleport');
   const copy={...u};bound(copy,run.battle.arena);
   assert.ok(distance(copy,u)<1e-6,'physical position is legal');
  }
 }
 assert.equal(run.status,'fighting');assert.equal(run.room,1);
 assert.equal(crossed.size,3);assert.ok(ticks>30&&ticks<1800);
 const next=run.battle.units.filter(u=>u.owner===0);
 for(const [i,u] of next.entries()){
  assert.ok(distance(u,party[i])<1e-7,'next encounter retains arrival position');
  assert.ok(distance(u,corridorGoal(i))<=2);
  assert.ok(distance(u,before[i])>250);
 }
 assert.ok(Math.abs(next[0].hp/next[0].maxHp-.6)<1e-9);
 assert.equal(run.squad[0].mods.precision,1);
 assert.ok(run.squad[0].modules.some(m=>m.key==='precision'));
});
test('connected expedition does not move or revive defeated party members',()=>{
 const run=createExpedition(8127,0,{connected:true});startRoom(run);
 const party=run.battle.units.filter(u=>u.owner===0);
 party[1].hp=0;const dead={x:party[1].x,y:party[1].y};
 for(const e of run.battle.units.filter(u=>u.owner===1))e.hp=0;
 stepExpedition(run);assert.ok(advanceRoom(run,0,'vanguard'));
 for(let i=0;i<1800&&run.status==='traveling';i++)stepExpedition(run);
 assert.equal(run.status,'fighting');assert.equal(distance(party[1],dead),0);
 assert.equal(run.battle.units.find(u=>u.id===1).hp,0);
});

test('all dungeon enemies use weak menu-style stats without reducing party stats',()=>{
 for(const connected of [false,true])for(let i=0;i<(connected?CONNECTED_ROOMS:DUNGEON_ROOMS).length;i++){
  const run=createExpedition(8127,i,{connected});startRoom(run);
  for(const u of run.battle.units){
   const st=stats(u);
   if(u.owner===1){
    assert.ok(Math.abs(st.hp-10)<1e-8);
    assert.ok(Math.abs(st.damage-1)<1e-8);
    assert.ok(Math.abs(st.speed-24)<1e-8);
    assert.ok(Math.abs(u.hp-10)<1e-8);
    assert.equal(u.bodyModOverride,'withered');
   }else{
    assert.ok(st.hp>50);
    assert.ok(st.damage>8);
    assert.ok(st.speed>40);
   }
  }
 }
});
