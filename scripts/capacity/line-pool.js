import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {stats} from '../../src/engine/stats.js?v=engine-360-r16';
import {withAttackLines} from '../../src/engine/geometry.js?v=engine-360-r16';

export function lineFrame(world,metrics){
 const {arena,state}=world,ids=new Map();
 const actors=state.units.map((u,i)=>{
  ids.set(u,i);
  const {area,delivery}=stats(u);
  return {x:u.x,y:u.y,owner:u.owner,area,delivery};
 });
 const n=actors.length;
 const table=new Int32Array(new SharedArrayBuffer(4*(1+n*n)));
 const lookup=(a,b,map,st,extra,exact)=>{
  const i=ids.get(a),j=ids.get(b),p=actors[i],q=actors[j];
  if(map!==arena||extra!==0||!p||!q||p.x!==a.x||p.y!==a.y||q.x!==b.x||q.y!==b.y||
     st.area!==p.area||st.delivery!==p.delivery){
   metrics.bypass++;
   return exact(a,b,map,st,extra);
  }
  const k=1+i*n+j,value=Atomics.load(table,k);
  if(value){
   if(Math.abs(value)===1)metrics.workerHits++;
   else metrics.localHits++;
   return value>0;
  }
  // Never wait for a worker. Mark on-demand answers with magnitude two.
  const clear=exact(a,b,map,st,extra);
  Atomics.compareExchange(table,k,0,clear?2:-2);
  metrics.localChecks++;
  return clear;
 };
 return {actors,table,lookup};
}

export async function linePool(epoch,count){
 if(![0,1,2,4].includes(count))throw Error('Unsupported pool size');
 const workers=[],metrics={workerHits:0,localHits:0,localChecks:0,bypass:0,computed:0};
 let broken=false,busy=false;
 const close=async()=>{broken=true;await Promise.all(workers.map(w=>w.terminate()));};
 const message=w=>once(w,'message',{signal:AbortSignal.timeout(10000)}).then(([v])=>v);
 try{
  await Promise.all(Array.from({length:count},async()=>{
   const w=new Worker(new URL('./line-worker.js',import.meta.url),{workerData:{epoch}});
   workers.push(w);
   w.on('error',()=>{broken=true;});
   w.on('exit',()=>{broken=true;});
   if(await message(w)!=='ready')throw Error('Worker startup failed');
  }));
 }catch(e){await close();throw e;}
 async function step(world,run){
  if(busy||broken||world.epoch!==epoch||world.state.units.length>256)throw Error('Invalid benchmark state');
  busy=true;
  try{
   const {actors,table,lookup}=lineFrame(world,metrics);
   const pending=workers.map(async w=>{
    w.postMessage({actors,table});
    const computed=await message(w);
    metrics.computed+=computed;
   });
   // Drain outstanding work for timing and to bound the queue to one frame.
   try{return withAttackLines(lookup,run);}
   finally{await Promise.all(pending);}
  }finally{busy=false;}
 }
 return {step,metrics,close};
}
