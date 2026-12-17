import {parentPort,workerData} from 'node:worker_threads';
import {createSharedMovementReader} from './movement-score-shared-frame.js';
import {scoreSweep,scoreBatch,CANDIDATES} from './movement-score-kernel.js';
const {buffer,metadata,output,control,index,total}=workerData;
const read=createSharedMovementReader(buffer,metadata),out=new Float64Array(output),signals=new Int32Array(control);
let state=null;
// The coordinator publishes data before sending jobs. Disjoint output slices
// are complete before the atomic completion flag and reply are published.
parentPort.on('message',message=>{
 try{
  if(Atomics.load(signals,total)!==message.sequence)throw Error('Unpublished movement frame');
  if(message.header)state=read(message.header);
  if(!state)throw Error('No movement frame loaded');
  if(message.kind==='batch'){
   const start=Math.floor(state.units.length*index/total),end=Math.floor(state.units.length*(index+1)/total);
   scoreBatch(state,out,start,end);
  }else if(message.kind==='actor'){
   const start=Math.floor(CANDIDATES*index/total),end=Math.floor(CANDIDATES*(index+1)/total);
   scoreSweep(state,message.actor,out,start,end);
  }else if(message.kind!=='load')throw Error('Unknown movement job');
  Atomics.store(signals,index,message.sequence);
  parentPort.postMessage({sequence:message.sequence});
 }catch(error){parentPort.postMessage({sequence:message.sequence,error:String(error?.message||error)});}
});
parentPort.postMessage({ready:true});
