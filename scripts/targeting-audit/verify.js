// Run as a standalone script to keep loader diagnostics process-local.
import assert from 'node:assert/strict';
import {patched} from './order-probe.js';
const {fixtures,start,draft}=await import('./seat-games.js');
const {createPressureObserver}=await import('./target-pressure.js');
const {previewCombatSpawn}=await import('../../src/headless.js');
const {tick,STEP}=await import('../../src/simulation.js');
assert.equal(patched.size,7);
const cases=fixtures();
assert.equal(new Set(cases.map(x=>x.seed)).size,48);
for(const mode of ['solo','quick']){
 const subset=cases.filter(x=>x.mode===mode);
 assert.equal(new Set(subset.map(x=>x.slots.join())).size,24);
 for(const type of ['bruiser','ranged','rogue'])for(let slot=0;slot<4;slot++)
  assert.equal(subset.filter(x=>x.roster[0]===type&&x.slots[0]===slot).length,2);
}
for(const f of cases){
 const m=start(f);draft(m);
 const a=previewCombatSpawn(m);
 m.players.forEach((p,i)=>{p.name=i===3?'You':'Bot '+i;p.human=i===3;p.bot=i!==3;});
 const b=previewCombatSpawn(m);
 tick(a);tick(b);
 assert.deepEqual(a.units,b.units);
 assert.deepEqual(a.spawnSlots,f.slots);
 assert.equal(a.random.checkpoint(),b.random.checkpoint());
}
const unit=(id,owner,focus)=>({id,owner,focus,hp:10,attack:{phase:'windup',targetId:focus}});
const battle={units:[unit(0,0,100),unit(1,0,100),unit(100,1,0),unit(101,1,0),unit(200,2,100)],
 players:[{},{},{}],spawnSlots:[0,1,2],combatLog:{rows:[]},tick:1,time:STEP};
const p=createPressureObserver(battle);
const hit=sourceId=>battle.combatLog.rows.push({kind:'hit',sourceId,targetId:0,value:2});
hit(100);hit(101);p.sample();
const row=p.rows[0];
assert.equal(row.opening,1);
assert.equal(row.hitPairs,0);
assert.equal(row.windupTicks,0);
battle.tick=2;
const third=battle.units.at(-1);
third.focus=1;third.attack.targetId=1;
hit(200);p.sample();
assert.equal(row.hitPairs,1);
assert.equal(row.focusTicks,1);
assert.equal(row.fighterFocusTicks,0);
assert.equal(row.windupTicks,1);
battle.tick+=Math.round(1/STEP)+1;third.focus=0;
hit(100);p.sample();
assert.equal(row.fighterFocusTicks,1);
assert.equal(row.hitPairs,1);
assert.equal(row.damage,8);
third.hp=0;battle.tick++;p.sample();
assert.equal(row.liveTicks,3);
battle.combatLog.dropped=1;
assert.throws(p.sample,/Incomplete/);
console.log('Balanced fixtures, label invariance and pressure checks passed.');
