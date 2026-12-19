import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {activeTickProfile,createPhaseProfiler,profileTick} from '../src/engine/phase-profiler.js?v=engine-360-r16';
import {formatPhaseReport} from '../src/browser/dungeon-phase-panel.js';

const canonical=state=>JSON.stringify(state,(_key,value)=>value instanceof Map?{map:[...value]}:value instanceof Set?{set:[...value]}:value);
for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const count of [36,100])test(`phase profile preserves full seeded state: ${benchmark} ${count}`,()=>{
 const options={worldPreset:'benchmark'+count,benchmark,utilities:true,workload:'balanced'};
 const a=createCourse(8127,options),b=createCourse(8127,options),c=createCourse(8127,options);
 const detailed=createPhaseProfiler({limit:6}),baseline=createPhaseProfiler({limit:6,detailed:false});
 for(let i=0;i<8;i++){
  stepCourse(a);stepCourse(b,detailed);stepCourse(c,baseline);
  assert.equal(canonical(a.battle),canonical(b.battle),'detailed tick '+i);
  assert.equal(canonical(a.battle),canonical(c.battle),'baseline tick '+i);
  assert.equal(activeTickProfile,null);
 }
 const report=detailed.summary();
 assert.equal(report.ticks,6);assert.equal(report.lastTick,6);assert.equal(report.firstLiving,count);assert.equal(report.actors,count);
 assert.ok(report.phase.tick.mean>0);
 for(const key of ['distanceCalls','targetCalls','statsCalls','movementCalls','positionScores','workloadMovementCalls'])assert.ok(report.counts[key].max>0,key);
 const sum=['setup','intent','actions','collision','impacts','cleanup'].reduce((n,k)=>n+report.phase[k].mean,0);
 assert.ok(Math.abs(report.phase.tick.mean-sum)<1e-6);
 assert.equal(baseline.summary().counts.distanceCalls.max,0);assert.ok(baseline.summary().phase.tick.mean>0);
 assert.match(formatPhaseReport(report,{seed:8127,scenario:benchmark,population:count,workload:'balanced',utilities:true,requested:'worker'},'reference'),/Samples 6\/6/);
});

test('bounded profiler and restoration after throw',()=>{
 const state={tick:0,units:[{hp:1}]};let time=0;
 const p=createPhaseProfiler({clock:()=>++time,limit:1});
 assert.throws(()=>profileTick(p,()=>{assert.equal(activeTickProfile,p);throw Error('test failure');},state),/test failure/);
 assert.equal(activeTickProfile,null);assert.equal(p.ticks,1);
 profileTick(p,()=>{assert.equal(activeTickProfile,null);state.tick++;},state);
 assert.equal(p.ticks,1);assert.equal(state.tick,1);
});

test('actual worker profile reports locally, preserves snapshots and resets',async()=>{
 const url=new URL('../src/browser/dungeon-simulation-worker.js',import.meta.url);
 const wrapper=`import {parentPort} from 'node:worker_threads';
 globalThis.self=globalThis;globalThis.postMessage=m=>parentPort.postMessage(m);
 await import(${JSON.stringify(url.href)});
 parentPort.on('message',data=>self.onmessage({data}));`;
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(wrapper)));
 const request=m=>new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{cleanup();reject(Error('worker timeout'));},15000);
  const message=data=>{cleanup();data.kind==='error'?reject(Error(data.message)):resolve(data);};
  const error=e=>{cleanup();reject(e);};
  function cleanup(){clearTimeout(timeout);worker.off('message',message);worker.off('error',error);}
  worker.once('message',message);worker.once('error',error);worker.postMessage(m);
 });
 const options={worldPreset:'benchmark36',benchmark:'ffa-concentrated',workload:'balanced',utilities:true,planner:'worker'};
 let reference;
 try{
  for(const mode of [undefined,'detail','baseline',undefined]){
   const start=await request({kind:'start',room:-2,seed:8127,options:{...options,phaseProfile:mode},active:false});
   assert.equal(start.phaseProfile?.ticks,mode?0:undefined);
   worker.postMessage({kind:'ack',serial:start.serial});
   const result=await request({kind:'step',ticks:30});
   assert.equal(result.battle.tick,30);
   assert.equal(result.phaseProfile?.ticks,mode?30:undefined);
   if(mode)assert.equal(result.phaseProfile.detailed,mode==='detail');
   if(!reference)reference=canonical(result.battle);
   else assert.equal(canonical(result.battle),reference);
  }
 }finally{await worker.terminate();}
});
