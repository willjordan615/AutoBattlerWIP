// Measure entire tick including publication, worker computation, validation
// and fallback. Compare against both unmodified math and serial cache.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {availableParallelism} from 'node:os';
import {makeScalingState,fingerprint} from './scalability-benchmark.js';
import {tick} from '../src/engine/loop.js?v=engine-360-r16';
import {ARENAS,STEP} from '../src/engine/config.js?v=engine-360-r16';
import {createPairFactPool} from './pair-fact-pool.js';

function timing(samples){
 const sorted=samples.slice().sort((a,b)=>a-b);
 return {meanMs:samples.reduce((a,b)=>a+b,0)/samples.length,p95Ms:sorted[Math.ceil(samples.length*.95)-1],samples:samples.length};
}
function check(a,b){
 assert.equal(fingerprint(a),fingerprint(b));
 for(const key of ['units','projectiles','zones','events','visualEvents','damageDealt','eliminations','workloadCounts','decisionCadenceCounts','movementCadenceCounts'])assert.deepEqual(a[key],b[key],key);
}
function frozenArena(index){
 const arena=structuredClone(ARENAS[index]);
 for(const o of arena.obstacles)Object.freeze(o);
 Object.freeze(arena.obstacles);return Object.freeze(arena);
}
async function compare(count,seed,arenaIndex){
 const arena=frozenArena(arenaIndex);
 const arms=[0,1,2,4].map(threads=>{
  const state=makeScalingState(count,seed);state.arena=arena;
  return {threads,state,pool:null,samples:[]};
 });
 try{
  for(const arm of arms.slice(1))arm.pool=await createPairFactPool(arm.state,arm.threads);
  const warmup=8,samples=40;
  for(let frame=0;frame<warmup+samples;frame++){
   for(let j=0;j<arms.length;j++){
    const arm=arms[(j+frame)%arms.length],t=performance.now();
    assert.equal(tick(arm.state,STEP),null);
    const elapsed=performance.now()-t;
    if(frame>=warmup)arm.samples.push(elapsed);
   }
   for(const arm of arms.slice(1))check(arms[0].state,arm.state);
  }
  for(const arm of arms)console.log('PAIR_FACT_TICK '+JSON.stringify({count,seed,arena:arena.name,threads:arm.threads,...timing(arm.samples),...arm.pool?.counters,exact:true}));
 }finally{await Promise.all(arms.map(a=>a.pool?.close()));}
 // Untimed reuse audit: count distinct published facts actually consumed.
 // Avoid per-read instrumentation skewing the full-tick comparison.
 const state=makeScalingState(count,seed);state.arena=arena;
 const audit=await createPairFactPool(state,2,{audit:true});
 try{
  for(let i=0;i<16;i++)tick(state,STEP);
  console.log('PAIR_FACT_REUSE '+JSON.stringify({count,seed,arena:arena.name,...audit.counters}));
 }finally{await audit.close();}
}
console.log('PAIR_FACT_HOST '+JSON.stringify({availableParallelism:availableParallelism(),node:process.version}));
for(const count of [120,240])for(const seed of [17,71])await compare(count,seed,seed===17?0:1);
