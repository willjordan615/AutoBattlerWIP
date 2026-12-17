// One shared-memory barrier per stationary action-phase frame, not per actor.
import {workerData} from 'node:worker_threads';
import {createSharedMovementReader} from './movement-score-shared-frame.js';
import {buildHeadingPlans} from './batched-movement-kernel.js';
const {buffer,metadata,arena,eligibleBuffer,planBuffer,controlBuffer,timeBuffer,index,total}=workerData;
const read=createSharedMovementReader(buffer,metadata),eligible=new Uint8Array(eligibleBuffer),plans=new Float64Array(planBuffer),control=new Int32Array(controlBuffer),time=new Float64Array(timeBuffer);
let last=0;
Atomics.store(control,total+index,1);Atomics.notify(control,total+index);
while(true){
 const seq=Atomics.load(control,0);
 if(seq<0)break;
 if(seq===last){Atomics.wait(control,0,last);continue;}
 last=seq;
 try{
  const state=read({time:time[0],arena,zones:[]});
  buildHeadingPlans(state,eligible,plans,Math.floor(state.units.length*index/total),Math.floor(state.units.length*(index+1)/total));
  Atomics.store(control,index,seq);Atomics.notify(control,index);
 }catch(error){Atomics.store(control,index,-seq);Atomics.notify(control,index);throw error;}
}
