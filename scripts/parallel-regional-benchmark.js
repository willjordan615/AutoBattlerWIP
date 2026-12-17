// Real worker-thread timing, including messaging, barrier and snapshot merge.
// Serial simulation snapshots are independently generated and compared at
// every sample. No browser, networking, or rendering cost is claimed here.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {createScaleSession} from '../src/engine/scaling-session.js?v=engine-360-r16';
import {createScaleWorkerClient} from '../src/browser/scale-worker-client.js?v=engine-360-r16';
import {createParallelScaleClient} from '../src/browser/parallel-scale-client.js?v=engine-360-r16';

function makeWorker(){
 const thread=new Worker(new URL('./regional-thread-worker.js',import.meta.url));
 return {
  postMessage(data){thread.postMessage(data);},
  addEventListener(kind,fn){
   if(kind==='message')thread.on(kind,data=>fn({data}));
   else if(kind==='error'||kind==='messageerror')thread.on(kind,error=>fn({message:error.message}));
  },
  terminate(){void thread.terminate();}
 };
}
function driver(workers){
 let pending=null;
 const client=createParallelScaleClient({workers,
  makeClient:callbacks=>createScaleWorkerClient({...callbacks,makeWorker}),
  onFrame:data=>{const p=pending;pending=null;p?.resolve(data);},
  onError:message=>{const p=pending;pending=null;p?.reject(Error(message));}
 });
 function run(method,...args){
  return new Promise((resolve,reject)=>{
   if(pending){reject(Error('Concurrent benchmark request'));return;}
   const timer=setTimeout(()=>{pending=null;client.dispose();reject(Error('Regional worker timed out'));},60000);
   const clear=fn=>value=>{clearTimeout(timer);fn(value);};
   pending={resolve:clear(resolve),reject:clear(reject)};
   if(!client[method](...args)&&pending){const p=pending;pending=null;p.reject(Error('Rejected '+method));}
  });
 }
 return {run,dispose:()=>client.dispose()};
}
const stats=values=>{const sorted=values.slice().sort((a,b)=>a-b);return {meanMs:values.reduce((s,v)=>s+v,0)/values.length,p95Ms:sorted[Math.ceil(values.length*.95)-1],samples:values.length};};
console.log('PARALLEL_HOST '+JSON.stringify({availableParallelism:availableParallelism(),node:process.version}));
for(const [count,layout] of [[120,'distributed'],[240,'distributed'],[1000,'frontier'],[1000,'distributed']]){
 const options={count,seed:17,layout,workload:'local'};
 const serial=createScaleSession(options),initial=serial.snapshot(),expected=[],samples=[];
 let activation=null;
 for(let i=0;i<23;i++){
  if(layout==='frontier'&&i===10)activation=serial.activate(4);
  const t=performance.now(),r=serial.advance(1),elapsed=performance.now()-t;
  assert.equal(r.completed,1);expected.push(r);
  if(i>=3)samples.push(elapsed);
 }
 console.log('PARALLEL_REGIONAL '+JSON.stringify({count,layout,workers:0,execution:'serial',...stats(samples),exact:true}));
 for(const workers of [1,2,4]){
  const d=driver(workers),times=[];
  try{
   const start=performance.now(),first=await d.run('start',options),startupMs=performance.now()-start;
   assert.deepEqual(first.snapshot,initial);
   for(let i=0;i<expected.length;i++){
    if(layout==='frontier'&&i===10){const r=await d.run('activate',4);assert.equal(r.completed,0);assert.deepEqual(r.snapshot,activation);}
    const t=performance.now(),r=await d.run('advance',1),elapsed=performance.now()-t;
    assert.equal(r.completed,expected[i].completed);assert.deepEqual(r.snapshot,expected[i].snapshot);
    if(i>=3)times.push(elapsed);
   }
   console.log('PARALLEL_REGIONAL '+JSON.stringify({count,layout,workers,execution:'worker-pool',startupMs,...stats(times),exact:true}));
  }finally{d.dispose();}
 }
}
