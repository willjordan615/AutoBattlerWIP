// Full-tick research measurement; paired independent seeded simulations.
// Shadow verifies actual legal candidate facts before relying on helper scores.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {availableParallelism} from 'node:os';
import {makeScalingState,fingerprint} from './scalability-benchmark.js';
import {tick} from '../src/engine/loop.js?v=engine-360-r16';
import {STEP} from '../src/engine/config.js?v=engine-360-r16';
import {createLiveMovementScorePool} from './live-movement-score-pool.js';

const timing=values=>{
 const sorted=values.slice().sort((a,b)=>a-b);
 return {meanMs:values.reduce((a,b)=>a+b,0)/values.length,p95Ms:sorted[Math.ceil(values.length*.95)-1],samples:values.length};
};
function check(a,b){
 assert.equal(fingerprint(a),fingerprint(b),'Full-tick fingerprint');
 for(const key of ['units','projectiles','zones','events','visualEvents','damageDealt','eliminations','workloadCounts','decisionCadenceCounts','movementCadenceCounts'])assert.deepEqual(a[key],b[key],key);
}
async function compare(count,seed,total,shadow){
 const a=makeScalingState(count,seed),b=makeScalingState(count,seed);
 const start=performance.now(),pool=await createLiveMovementScorePool(b,total,{shadow});
 const startupMs=performance.now()-start,serial=[],parallel=[];
 try{
  const warmup=shadow?0:10,samples=shadow?15:30;
  for(let i=0;i<warmup+samples;i++){
   let oldMs,newMs;
   function runOld(){const t=performance.now();tick(a,STEP);oldMs=performance.now()-t;}
   function runNew(){const t=performance.now();pool.validate();tick(b,STEP);newMs=performance.now()-t;}
   if(i%2){runNew();runOld();}else{runOld();runNew();}
   check(a,b);
   pool.validate();
   if(i>=warmup){serial.push(oldMs);parallel.push(newMs);}
  }
  assert.ok(pool.counters.usedCandidates>0,'No legal helper scores checked');
  console.log((shadow?'LIVE_MOVEMENT_SHADOW ':'LIVE_MOVEMENT_MATCHED ')+JSON.stringify({count,seed,threads:total,startupMs,serial:timing(serial),parallel:timing(parallel),...pool.counters,totalSweeps:b.workloadCounts?.movementSweeps??0,totalCandidates:b.workloadCounts?.movementCandidates??0,exact:true}));
 }finally{await pool.close();}
}
console.log('LIVE_MOVEMENT_HOST '+JSON.stringify({availableParallelism:availableParallelism(),node:process.version}));
for(const count of [120,240])await compare(count,17,2,true);
for(const count of [120,240])for(const seed of [17,71])for(const total of [2,4])await compare(count,seed,total,false);
