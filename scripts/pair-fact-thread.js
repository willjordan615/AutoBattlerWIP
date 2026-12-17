import {workerData} from 'node:worker_threads';
import {fillPairFacts} from './pair-fact-kernel.js';
const {pointsBuffer,distanceBuffer,sightBuffer,obstacles,controlBuffer,index,total}=workerData;
const points=new Float64Array(pointsBuffer),distances=new Float64Array(distanceBuffer),sight=new Uint8Array(sightBuffer),control=new Int32Array(controlBuffer);
let last=0;
Atomics.store(control,total+index,1);Atomics.notify(control,total+index);
while(true){
 const generation=Atomics.load(control,0);
 if(generation<0)break;
 if(generation===last){Atomics.wait(control,0,last);continue;}
 last=generation;
 try{
  fillPairFacts(points,distances,sight,obstacles,index,total);
  Atomics.store(control,index,generation);Atomics.notify(control,index);
 }catch(error){Atomics.store(control,index,-generation);Atomics.notify(control,index);throw error;}
}
