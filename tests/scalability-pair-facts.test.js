import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
import {ARENAS,STEP} from '../src/engine/config.js?v=engine-360-r16';
import {clearLine,distance} from '../src/engine/geometry.js?v=engine-360-r16';
import {activePairFacts} from '../src/engine/pair-fact-experiment.js?v=engine-360-r16';
import {tick} from '../src/engine/loop.js?v=engine-360-r16';
import {createPairFactPool} from '../scripts/pair-fact-pool.js';

function frozenArena(source){
 const arena=structuredClone(source);
 for(const o of arena.obstacles)Object.freeze(o);
 Object.freeze(arena.obstacles);return Object.freeze(arena);
}
test('parallel geometry equals original ordered queries and rejects moved endpoints',async()=>{
 const state=makeScalingState(60,17);state.arena=frozenArena(ARENAS[1]);
 for(const total of [1,2,4]){
  const pool=await createPairFactPool(state,total,{minimum:1,audit:true});
  try{
   const facts=pool.prepare(state);
   for(const a of state.units)for(const b of state.units){
    assert.equal(facts.distance(a,b),distance(a,b));
    for(const pad of [0,3])assert.equal(facts.clearLine(a,b,state.arena,pad),clearLine(a,b,state.arena,pad));
   }
   const [a,b]=state.units;
   const oldX=a.x;a.x+=1;
   assert.equal(facts.distance(a,b),undefined);
   assert.equal(facts.clearLine(a,b,state.arena,0),undefined);
   a.x=oldX;
   assert.equal(facts.distance(a,b),distance(a,b));
   assert.equal(facts.clearLine(a,b,state.arena,4),undefined);
   assert.equal(facts.clearLine(a,b,ARENAS[0],0),undefined);
   assert.equal(facts.distance({x:0,y:0},b),undefined);
   assert.ok(pool.counters.uniqueDistancePairs>0);
  }finally{await pool.close();}
 }
});
test('read-only cache preserves full ticks and does not leak outside a tick',async()=>{
 const a=makeScalingState(36,71),b=makeScalingState(36,71);
 const arena=frozenArena(ARENAS[1]);a.arena=b.arena=arena;
 const pool=await createPairFactPool(b,2,{minimum:1,audit:true});
 try{
  for(let i=0;i<12;i++){
   assert.deepEqual(tick(a,STEP),tick(b,STEP));
   assert.deepEqual(a.units,b.units);assert.deepEqual(a.projectiles,b.projectiles);
   assert.deepEqual(a.visualEvents,b.visualEvents);assert.deepEqual(a.workloadCounts,b.workloadCounts);
   assert.equal(activePairFacts,null);
  }
  assert.ok(pool.counters.distanceHits>0);assert.ok(pool.counters.stalePairs>0);
 }finally{await pool.close();}
});
