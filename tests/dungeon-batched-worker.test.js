import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {dungeonSnapshot} from '../src/browser/dungeon-worker-snapshot.js';
import {packMovementFrame,cpuMovementBatch} from '../src/engine/batched-movement-field.js';
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch} from '../src/engine/batched-target-plan.js';
const url=new URL('../src/browser/dungeon-simulation-worker.js',import.meta.url);
const wrapper=`import {parentPort} from 'node:worker_threads';
globalThis.self=globalThis;globalThis.postMessage=m=>parentPort.postMessage(m);
await import(${JSON.stringify(url.href)});
parentPort.on('message',data=>self.onmessage({data}));`;
const view=s=>JSON.stringify({tick:s.battle.tick,units:s.battle.units.map(u=>[u.id,u.x,u.y,u.hp,u.focus,u.attack,u.cast]),summary:s.meta.summary});
test('actual worker fixed steps, CPU/GPU-unavailable parity and reset',async()=>{
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(wrapper)));
 const request=m=>new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{cleanup();reject(Error('worker timeout'));},15000);
  const message=data=>{cleanup();data.kind==='error'?reject(Error(data.message)):resolve(data);};
  const error=e=>{cleanup();reject(e);};
  function cleanup(){clearTimeout(timeout);worker.off('message',message);worker.off('error',error);}
  worker.once('message',message);worker.once('error',error);worker.postMessage(m);
 });
 const options={worldPreset:'benchmark36',benchmark:'ffa-distributed',workload:'balanced',utilities:true};
 try{
  for(const mode of ['worker',undefined,'compiled-reference','batch-cpu','batch-gpu','batch-full-cpu','batch-full-gpu']){
   const start=await request({kind:'start',room:-2,seed:8127,options:{...options,planner:mode},active:false});
   worker.postMessage({kind:'ack',serial:start.serial});
   const result=await request({kind:'step',ticks:6});
   assert.equal(result.battle.tick,6);
   const batch=mode?.startsWith('batch-');
   if(mode===undefined||mode==='compiled-reference')assert.equal(result.planner.backend,'compiled-reference');
   if(batch){assert.equal(result.planner.backend,mode.startsWith('batch-full')?'batch-full-cpu':'batch-cpu');assert.ok(result.planner.uses>0);if(mode.startsWith('batch-full'))assert.ok(result.planner.fieldUses>0);}
   if(mode?.endsWith('gpu'))assert.match(result.planner.reason,/WebGPU unavailable/);
   const run=createCourse(8127,options);
   for(let i=0;i<6;i++){
    if(batch){const f=packTargetFrame(run.battle);if(mode.startsWith('batch-full'))f.movement=packMovementFrame(run.battle,f);installTargetBatch(run.battle,f,cpuTargetBatch(f),f.movement?cpuMovementBatch(f.movement):null);}
    stepCourse(run);clearTargetBatch(run.battle);
   }
   assert.equal(view(result),view(dungeonSnapshot(run)));
  }
 }finally{await worker.terminate();}
});
