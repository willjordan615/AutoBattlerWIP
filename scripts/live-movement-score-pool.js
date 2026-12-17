// Headless fixture adapter only; blocking Atomics.wait is never used on the UI.
// The coordinator publishes current numerical inputs and performs its own slice
// while persistent helpers score disjoint slices. One barrier per sweep.
import {Worker} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {installMovementScoreExperiment} from '../src/engine/movement-score-experiment.js?v=engine-360-r16';
import {createSharedMovementFrame} from './movement-score-shared-frame.js';

export async function createLiveMovementScorePool(state,total=2,{shadow=false}={}){
 if(![2,4].includes(total))throw RangeError('Use two or four total scoring threads');
 const frame=createSharedMovementFrame(state),arena=state.arena;
 const jobBuffer=new SharedArrayBuffer((8+17*2)*8),job=new Float64Array(jobBuffer);
 const resultBuffer=new SharedArrayBuffer(17*4*8),results=new Float64Array(resultBuffer);
 const controlBuffer=new SharedArrayBuffer(total*2*4),control=new Int32Array(controlBuffer);
 const workers=[],counters={sweeps:0,eligibleCandidates:0,remoteCandidates:0,usedCandidates:0,packMs:0,waitMs:0,fallbacks:0};
 let seq=0,busy=false,closed=false,remove=()=>{},failure=null;
 function waitFor(slot,expected,limit=10000){
  const deadline=performance.now()+limit;
  for(;;){
   const value=Atomics.load(control,slot);
   if(value===expected)return;
   if(value===-expected||failure)throw failure||Error('Movement helper failed');
   const left=deadline-performance.now();
   if(left<=0)throw Error('Movement helper barrier timed out');
   Atomics.wait(control,slot,value,left);
  }
 }
 function begin({state:live,u,target,st,enemies,dt,r,step,currentRisk,candidates}){
  if(closed||busy||failure)throw failure||Error('Invalid live scoring pool state');
  // Research uses immutable arena/chassis metadata and the FFA opponent list.
  // Exploration, changing zones, unusual stats and small sweeps use local scoring.
  if(live!==state||live.arena!==arena||live.exploration||live.zones?.length||
   (live.aiExperiment??'production')!=='production'||candidates.length<9){
   counters.fallbacks++;return;
  }
  const actor=state.units.indexOf(u),targetIndex=state.units.indexOf(target);
  const actual=stats(u),expected=state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time));
  if(actor<0||targetIndex<0||expected.length!==enemies.length||expected.some((e,i)=>e!==enemies[i])||
   Object.keys(actual).some(k=>!Object.is(actual[k],st[k]))){counters.fallbacks++;return;}
  const start=performance.now();
  frame.writeRows(live);
  job.set([live.time,actor,targetIndex,r,step,dt,currentRisk,candidates.length]);
  for(let k=0;k<candidates.length;k++){job[8+k*2]=candidates[k].x;job[9+k*2]=candidates[k].y;}
  counters.packMs+=performance.now()-start;
  const split=Math.floor(candidates.length/total),generation=++seq;
  busy=true;counters.sweeps++;counters.eligibleCandidates+=candidates.length;counters.remoteCandidates+=candidates.length-split;
  Atomics.store(control,0,generation);Atomics.notify(control,0);
  return {split,shadow,record(){counters.usedCandidates++;},finish(){
   const start=performance.now();
   for(let i=1;i<total;i++)waitFor(i,generation);
   counters.waitMs+=performance.now()-start;
   busy=false;
   const rows=[];
   for(let k=split;k<candidates.length;k++)rows[k]=results.subarray(k*4,k*4+4);
   return rows;
  }};
 }
 async function close(){
  if(closed)return;closed=true;remove();
  Atomics.store(control,0,-1);Atomics.notify(control,0);
  await Promise.all(workers.map(w=>w.terminate()));
 }
 try{
  for(let index=1;index<total;index++){
   const worker=new Worker(new URL('./live-movement-score-thread.js',import.meta.url),{
    workerData:{buffer:frame.buffer,metadata:frame.metadata,arena,freezeTerrain:Object.isFrozen(arena.terrain),jobBuffer,resultBuffer,controlBuffer,index,total}});
   worker.on('error',error=>{failure=error;});workers.push(worker);
  }
  for(let i=1;i<total;i++)waitFor(total+i,1,30000);
  remove=installMovementScoreExperiment(state,begin);
  return {counters,validate:()=>frame.validate(state),close};
 }catch(error){await close();throw error;}
}
