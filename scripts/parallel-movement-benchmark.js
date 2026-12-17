// Research diagnostic: production scoring kernels, not a full engine tick.
// Compare optimistic actor-batched execution with per-actor barriers.
// Shared-frame publication, worker messages and completion checks are timed.
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {performance} from 'node:perf_hooks';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
import {tick} from '../src/engine/loop.js?v=engine-360-r16';
import {STEP} from '../src/engine/config.js?v=engine-360-r16';
import {createSharedMovementFrame,createSharedMovementReader} from './movement-score-shared-frame.js';
import {scoreBatch,CANDIDATES,SCORE_STRIDE} from './movement-score-kernel.js';

function createPool(frame,total,count){
 const output=new SharedArrayBuffer(count*CANDIDATES*SCORE_STRIDE*8),out=new Float64Array(output);
 const control=new SharedArrayBuffer((total+1)*4),signals=new Int32Array(control);
 const workers=[],ready=[];
 let pending=null,sequence=0,failure=null;
 function fail(error){
  failure=error;
  if(pending){clearTimeout(pending.timer);const p=pending;pending=null;p.reject(error);}
 }
 for(let i=0;i<total;i++){
  const w=new Worker(new URL('./movement-score-thread.js',import.meta.url),{workerData:{buffer:frame.buffer,metadata:frame.metadata,output,control,index:i,total}});
  workers.push(w);
  ready.push(new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Movement worker startup timeout')),30000);
   w.on('message',m=>{
    if(m.ready){clearTimeout(timer);resolve();return;}
    if(m.error){fail(Error(m.error));return;}
    if(!pending||m.sequence!==pending.sequence||Atomics.load(signals,i)!==m.sequence)return;
    pending.remaining.delete(i);
    if(!pending.remaining.size){const p=pending;pending=null;clearTimeout(p.timer);p.resolve();}
   });
   w.on('error',error=>{clearTimeout(timer);reject(error);fail(error);});
   w.on('exit',code=>{if(code!==0)fail(Error('Movement worker exited: '+code));});
  }));
 }
 return {ready:Promise.all(ready),out,dispatch(kind,fields={}){
  return new Promise((resolve,reject)=>{
   if(failure){reject(failure);return;}
   if(pending){reject(Error('Overlapping movement jobs'));return;}
   const seq=++sequence;
   const timer=setTimeout(()=>fail(Error('Movement barrier timeout')),30000);
   pending={sequence:seq,remaining:new Set(workers.map((_,i)=>i)),resolve,reject,timer};
   Atomics.store(signals,total,seq);
   try{for(const w of workers)w.postMessage({kind,sequence:seq,...fields});}
   catch(error){fail(error);}
  });
 },async close(){await Promise.all(workers.map(w=>w.terminate()));}};
}
const timing=values=>{
 const sorted=values.slice().sort((a,b)=>a-b);
 return {meanMs:values.reduce((a,b)=>a+b,0)/values.length,p95Ms:sorted[Math.ceil(sorted.length*.95)-1],samples:values.length};
};
console.log('MOVEMENT_PARALLEL_HOST '+JSON.stringify({availableParallelism:availableParallelism(),node:process.version}));
for(const count of [12,60,120,240])for(const seed of [17,71]){
 const state=makeScalingState(count,seed),frame=createSharedMovementFrame(state);
 const pools=[2,4].map(n=>createPool(frame,n,count));
 const baseline=new Float64Array(count*CANDIDATES*SCORE_STRIDE),decoded=new Float64Array(baseline.length);
 const read=createSharedMovementReader(frame.buffer,frame.metadata);
 const serial=[],pack=[],batch=[[],[]],actor=[[],[]];
 try{
  const start=performance.now();await Promise.all(pools.map(p=>p.ready));
  const startupMs=performance.now()-start;
  for(let sample=0;sample<9;sample++){
   // Tick normally between samples: every score uses current live coordinates,
   // focus, HP, intents and status inputs, not a repeatedly cached frame.
   for(let j=0;j<3;j++)tick(state,STEP);
   let t=performance.now();scoreBatch(state,baseline);let elapsed=performance.now()-t;
   t=performance.now();const header=frame.write(state);const packMs=performance.now()-t;
   scoreBatch(read(structuredClone(header)),decoded);assert.deepEqual(decoded,baseline,'Shared frame fidelity');
   const order=sample%2?[1,0]:[0,1];
   if(sample>=3){serial.push(elapsed);pack.push(packMs);}
   for(const i of order){
    const p=pools[i];t=performance.now();
    await p.dispatch('batch',{header});
    elapsed=performance.now()-t+packMs;assert.deepEqual(p.out,baseline,'Batched score parity');
    if(sample>=3)batch[i].push(elapsed);
    // A barrier per actor is a lower-bound diagnostic for preserving sequential
    // actions. Actual integration must additionally publish live mutations.
    if(count===120&&sample>=3){
     t=performance.now();await p.dispatch('load',{header});
     for(let a=0;a<count;a++)await p.dispatch('actor',{actor:a});
     elapsed=performance.now()-t+packMs;assert.deepEqual(p.out,baseline,'Actor barrier score parity');
     actor[i].push(elapsed);
    }
   }
  }
  console.log('MOVEMENT_PARALLEL '+JSON.stringify({count,seed,mode:'serial',workers:0,...timing(serial),exact:true}));
  console.log('MOVEMENT_PACK '+JSON.stringify({count,seed,...timing(pack),sharedInputBytes:frame.buffer.byteLength}));
  for(let i=0;i<pools.length;i++){
   console.log('MOVEMENT_PARALLEL '+JSON.stringify({count,seed,mode:'frozen-batch',workers:i?4:2,startupMs,...timing(batch[i]),exact:true}));
   if(actor[i].length)console.log('MOVEMENT_PARALLEL '+JSON.stringify({count,seed,mode:'actor-barrier-lower-bound',workers:i?4:2,...timing(actor[i]),exact:true}));
  }
 }finally{await Promise.all(pools.map(p=>p.close()));}
}
