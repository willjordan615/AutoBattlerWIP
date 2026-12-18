// Persistent, bounded worker set. Only immutable numeric rows cross threads.
// Failure or a bad prediction leaves the same on-demand oracle available.
import {FIELD_SAMPLES} from '../engine/batched-movement-field.js';
import {predictedBatchRows} from '../engine/adaptive-batch-plan.js';
const browserFactory=()=>new Worker(new URL('./dungeon-planning-worker.js',import.meta.url),{type:'module'});
export function createDungeonPlanningPool({size=Math.min(2,Math.max(1,(globalThis.navigator?.hardwareConcurrency||2)-2)),workerFactory=browserFactory,timeoutMs=15000}={}){
 const workers=[];let serial=0,closed=false,busy=false;
 if(!Number.isInteger(size)||size<1||size>4)return null;
 try{for(let i=0;i<size;i++)workers.push(workerFactory());}
 catch{for(const w of workers)w.terminate();return null;}
 const pending=new Set();
 function dispose(){
  if(closed)return;closed=true;
  for(const cancel of [...pending])cancel(Error('Planning pool closed'));
  for(const w of workers)w.terminate();
 }
 function request(w,task){
  return new Promise((resolve,reject)=>{
   let timer;const finish=(error,value)=>{
    if(!pending.delete(cancel))return;clearTimeout(timer);w.onmessage=null;w.onerror=null;error?reject(error):resolve(value);
   };
   const cancel=error=>finish(error);pending.add(cancel);
   timer=setTimeout(()=>finish(Error('Planning worker timed out')),timeoutMs);
   w.onmessage=({data})=>{if(data.serial===task.serial)finish(data.error?Error(data.error):null,data);};
   w.onerror=e=>finish(Error(e.message||'Planning worker failed'));
   try{w.postMessage(task);}catch(error){finish(error);}
  });
 }
 async function compute(state,frame,adaptive,prior=null){
  if(closed||busy)return false;
  busy=true;
  try{
   const {targetRows,fieldRows}=predictedBatchRows(state,frame);
   const groups=workers.map(()=>({targetRows:[],fieldRows:[],masks:[]}));
   targetRows.forEach((i,j)=>groups[j%groups.length].targetRows.push(i));
   // Predict sampled cells using the *last actual consumption*, not stale
   // field values. Before a history exists the lazy path supplies the cells.
   if(prior?.cells&&prior.ids.length===frame.n){
    let j=0;for(const i of fieldRows){
     if(prior.ids[i]!==frame.units[i].id)continue;
     const mask=prior.cells.subarray(i*FIELD_SAMPLES,(i+1)*FIELD_SAMPLES);
     if(!mask.some(Boolean))continue;
     const g=groups[j++%groups.length];g.fieldRows.push(i);g.masks.push(...mask);
    }
   }
   const target={data:frame.data,n:frame.n},field=frame.movement?{data:frame.movement.data,rects:frame.movement.rects,n:frame.n}:null;
   const tasks=groups.map((g,i)=>g.targetRows.length||g.fieldRows.length?request(workers[i],{serial:++serial,target,field,targetRows:g.targetRows,fieldRows:g.fieldRows,fieldMasks:Uint8Array.from(g.masks)}):null).filter(Boolean);
   if(!tasks.length)return false;
   const results=await Promise.all(tasks);
   if(closed)return false;
   for(const row of results)adaptive.seed(row);
   return true;
  }catch{dispose();return false;}finally{busy=false;}
 }
 return {compute,dispose,get size(){return closed?0:workers.length;}};
}
