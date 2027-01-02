import {Worker} from 'node:worker_threads';
import {withMovementSweep} from '../src/engine/workload-movement.js?v=engine-360-r16';

const shared=n=>new Float64Array(new SharedArrayBuffer(n*8));
const spawn=workerData=>new Worker(new URL('./movement-worker.js',import.meta.url),{workerData});

// Speculative forecasts never block the simulation. Missing rows are
// evaluated locally. Only the worker can release a generation for reuse.
export function movementWorker(world,start=spawn,now=()=>performance.now()){
 let dispatched=0;
 const {arena,epoch}=world;
 const signal=new Int32Array(new SharedArrayBuffer(19*4));
 const data=shared(3+256*13),points=shared(34),out=shared(85);
 let generation=0,worker,ready=false,closed=false,timer;
 function close(){
  if(closed)return;
  closed=true;ready=false;clearTimeout(timer);
  Atomics.store(signal,0,-1);Atomics.notify(signal,0);
  worker?.terminate().catch(()=>{});
 }
 function fail(){
  if(!closed)console.warn('Extraction movement worker unavailable, continuing locally');
  close();
 }
 function launch(){
  try{
   worker=start({arena,signal,data,points,out});
   worker.once('error',fail);
   worker.once('exit',fail);
   timer=setTimeout(fail,10000);
   worker.once('message',message=>{
    clearTimeout(timer);
    if(!closed&&message==='ready')ready=true;
    else fail();
   });
  }catch{fail();}
 }
 function split({state,u,target,step,st},dirs,context){
  const rows=context.enemyForecast;
  if(!ready||state!==world.state||state.arena!==arena||world.epoch!==epoch||
     context.enemyQuery||rows.length<12||rows.length>256||dirs.length>17)return;
  // An old sweep may still be reading its inputs or writing results.
  // Do not touch either buffer until the whole sweep has drained.
  if(Atomics.load(signal,1)!==generation){
   if(now()-dispatched>=1000)fail();
   return;
  }
  if(generation===2147483647){close();return;}
  data[0]=rows.length;data[1]=dirs.length;data[2]=st.range;
  let k=3;
  for(const {e,es,future,envelope,stationary,aimed} of rows){
   data[k++]=e.x;data[k++]=e.y;data[k++]=e.hp;data[k++]=Number(e.focus===u.id);
   data[k++]=es.range;data[k++]=es.radius;data[k++]=es.damage;
   data[k++]=future.x;data[k++]=future.y;data[k++]=envelope;
   data[k++]=Number(stationary);data[k++]=aimed;data[k++]=Number(e===target);
  }
  for(let i=0;i<dirs.length;i++){
   points[2*i]=u.x+dirs[i].x*step;points[2*i+1]=u.y+dirs[i].y*step;
  }
  dispatched=now();
  Atomics.store(signal,0,++generation);Atomics.notify(signal,0);
  let job=generation;
  function read(p){
   if(!ready||job!==generation)return;
   for(let i=0;i<dirs.length;i++){
    if(points[2*i]!==p.x||points[2*i+1]!==p.y)continue;
    if(Atomics.load(signal,2+i)!==job)return;
    const j=5*i;
    return {nearest:out[j],threat:out[j+1],approachingThreat:out[j+2],pressure:out[j+3],isolated:!!out[j+4]};
   }
  }
  read.finish=()=>{job=null;};
  return read;
 }
 return {world,close,get sweeps(){return generation;},get ready(){return ready;},run(fn){
  if(!closed&&!worker&&world.state.units.length>=24)launch();
  return ready?withMovementSweep(split,fn):fn();
 }};
}
