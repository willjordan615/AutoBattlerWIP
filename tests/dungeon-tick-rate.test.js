import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {validBenchmarkReport,BENCHMARK_BUILD} from '../src/dungeon-benchmark-schema.js';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {dungeonStep,dungeonRateSelection,populationTickHz,fullIntelligencePopulation} from '../src/dungeon-tick-rate.js';
import {dungeonSnapshot} from '../src/browser/dungeon-worker-snapshot.js';
import {motionSnapshot,liveRenderBattle,tokenMotionSnapshot,tokenRenderBattle} from '../src/browser/render-interpolation.js';
const options={worldPreset:'benchmark36',benchmark:'ffa-distributed',utilities:true,workload:'balanced'};
const trace=r=>r.battle.units.map(u=>[u.id,u.owner,u.x,u.y,u.hp,u.focus,u.cd,u.attack,u.cast]);
test('rate restriction and 30 Hz default maintain the original trace',()=>{
 assert.equal(dungeonRateSelection('resident',10),30);
 assert.equal(dungeonRateSelection('ffa-distributed',12),30);
 const a=createCourse(8127,options),b=createCourse(8127,{...options,tickHz:30});
 for(let i=0;i<15;i++){stepCourse(a);stepCourse(b);assert.deepEqual(trace(a),trace(b));}
 assert.equal(dungeonStep(a),1/30);assert.equal(a.battle.stepSeconds,undefined);
});
for(const hz of [15,10])test(hz+' Hz advances real combat, deterministic at the selected rate and stops after ten seconds',()=>{
 const a=createCourse(8127,{...options,tickHz:hz}),b=createCourse(8127,{...options,tickHz:hz});
 assert.equal(a.tickHz,hz);assert.equal(dungeonStep(a),1/hz);
 assert.equal(new Set(a.battle.units.map(u=>u.owner)).size,36);
 for(let i=0;i<10*hz;i++){
  stepCourse(a);stepCourse(b);assert.deepEqual(trace(a),trace(b));
  assert.ok(a.battle.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.y)&&Number.isFinite(u.hp)));
 }
 assert.equal(a.status,'complete');assert.equal(a.battle.tick,hz*10);
 assert.ok(Math.abs(a.battle.time-10)<1e-9);
 assert.ok(courseSummary(a).benchmarkMetrics.attacks>0);
 assert.equal(dungeonSnapshot(a).meta.tickHz,hz);
});
test('10 Hz snapshots interpolate fast shots and living actors, never invent movement for teleports and defeats',()=>{
 const a={tick:1,time:.1,units:[{id:1,hp:20,x:0,y:0},{id:2,hp:20,x:0,y:0},{id:3,hp:20,x:0,y:0}],projectiles:[{id:1,x:0,y:0,vx:1,vy:0}]};
 const b={tick:2,time:.2,units:[{id:1,hp:20,x:10,y:0},{id:2,hp:20,x:60,y:0},{id:3,hp:0,x:10,y:0}],projectiles:[{id:1,x:70,y:0,vx:1,vy:0}]};
 const before=JSON.stringify(b);
 for(const r of [liveRenderBattle(motionSnapshot(a),b,.5),tokenRenderBattle(tokenMotionSnapshot(a),b,.5)]){
  assert.deepEqual(r.units.map(u=>u.x),[5,60,10]);assert.equal(r.projectiles[0].x,35);
  assert.equal(r.units[2].hp,0);
 }
 assert.equal(JSON.stringify(b),before);
});

test('worker fixed-step protocol agrees with direct low-rate ticks',async()=>{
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
 try{
  for(const tickHz of [10,'auto']){
  const selected={...options,tickHz,planner:'worker'};
  const start=await request({kind:'start',room:-2,seed:8127,options:selected,active:false});
  const hz=tickHz==='auto'?30:10;
  assert.equal(start.meta.tickHz,hz);worker.postMessage({kind:'ack',serial:start.serial});
  const result=await request({kind:'step',ticks:10});
  const direct=createCourse(8127,selected);for(let i=0;i<10;i++)stepCourse(direct);
  assert.equal(result.battle.tick,10);assert.ok(Math.abs(result.battle.time-10/hz)<1e-9);
  assert.deepEqual(result.battle.units,structuredClone(dungeonSnapshot(direct).battle.units));
  worker.postMessage({kind:'ack',serial:result.serial});
  }
 }finally{await worker.terminate();}
});
test('low-rate telemetry reports use distinct bounded CPU cohorts',()=>{
 const report={schema:1,build:BENCHMARK_BUILD,layout:'ffa-distributed',actors:100,requested:'compiled-reference-10hz',backend:'compiled-reference',adapter:'none',targetFps:30,detail:'tokens',utilities:true,ms:5000,frames:150,ticks:50,living:90,step:750,draw:100,snapshot:10,plan:0,dispatch:0};
 assert.equal(validBenchmarkReport(report),true);
 assert.equal(validBenchmarkReport({...report,requested:'compiled-reference-15hz'}),true);
 assert.equal(validBenchmarkReport({...report,requested:'compiled-reference-auto'}),true);
 assert.equal(validBenchmarkReport({...report,requested:'compiled-reference-5hz'}),false);
});


test('population bands count full intelligence living entities only',()=>{
 assert.deepEqual([0,36,37,65,66,1500].map(populationTickHz),[30,30,15,15,10,10]);
 assert.equal(fullIntelligencePopulation({units:[
  {hp:10,chassis:{}},{hp:0,chassis:{}},{hp:10,chassis:{aiPolicy:'shambler'}},{hp:10,chassis:{},stasisUntil:3}
 ]}),2);
 assert.equal(dungeonRateSelection('resident','auto'),30);
 assert.equal(dungeonRateSelection('full','auto'),'auto');
});
test('auto rate changes on common clock boundaries; no change to ten-second horizon',()=>{
 const selected={...options,worldPreset:'benchmark100',tickHz:'auto'};
 const runs=[createCourse(8127,selected),createCourse(8127,selected)];
 function trim(run,limit){
  const alive=run.battle.units.filter(u=>u.hp>0);
  for(const u of alive.slice(limit))u.hp=0;
 }
 function stepPair(){
  for(const r of runs)stepCourse(r);
  assert.deepEqual(trace(runs[0]),trace(runs[1]));
  assert.equal(runs[0].tickHz,runs[1].tickHz);
 }
 const a=runs[0];
 assert.equal(a.tickHz,10);stepPair();
 for(const r of runs)trim(r,50);
 assert.equal(a.tickHz,10);stepPair();
 assert.equal(a.rateQuanta,6);assert.equal(a.tickHz,15);
 assert.equal(a.battle.stepSeconds,1/15);
 for(const r of runs)trim(r,30);
 stepPair();stepPair();assert.equal(a.tickHz,15);stepPair();
 assert.equal(a.rateQuanta,12);assert.equal(a.tickHz,30);
 assert.equal(a.battle.stepSeconds,undefined);
 const firstFive=a.battle.tick;
 while(a.status==='exploring')stepPair();
 assert.equal(a.rateQuanta,300);assert.equal(a.battle.tick,firstFive+288);
 assert.ok(Math.abs(a.battle.time-10)<1e-9);
 assert.equal(dungeonSnapshot(a).meta.rateMode,'auto');
});
test('public full-AI expedition selects population rate and uses real elapsed time',()=>{
 const r=createCourse(8127,{worldPreset:'benchmark100',residentProfile:'full',tickHz:'auto'});
 assert.equal(r.tickHz,10);assert.equal(fullIntelligencePopulation(r.battle),100);
 for(let i=0;i<2;i++)stepCourse(r);
 assert.ok(Math.abs(r.battle.time-.2)<1e-9);
 assert.equal(r.rateQuanta,6);
 const fixed=createCourse(8127,{worldPreset:'benchmark100',residentProfile:'full'});
 assert.equal(fixed.tickHz,30);assert.equal(fixed.battle.stepSeconds,undefined);
});
