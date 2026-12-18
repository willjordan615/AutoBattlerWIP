import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {BENCHMARK_BUILD,validBenchmarkReport} from '../src/dungeon-benchmark-schema.js';
import {createDungeonBenchmarkTelemetry} from '../src/browser/dungeon-benchmark-telemetry.js';
import {openDungeonBenchmarkTelemetry} from '../server/dungeon-benchmark-telemetry.js';
import {createApp} from '../server/index.js';
import {openHistory} from '../server/history.js';
const DAY=86400000;
const cohort={layout:'ffa-distributed',actors:100,requested:'batch-full-gpu',backend:'webgpu-full',adapter:'non-fallback',targetFps:30,detail:'tokens',utilities:true};
const report=()=>({schema:1,build:BENCHMARK_BUILD,...cohort,ms:5000,frames:125,ticks:40,living:97,step:1250,draw:80,snapshot:15,plan:730,dispatch:650});
test('measures elapsed draw and tick throughput; no sampling without consent; separates fallback, hidden and reset windows',()=>{
 let enabled=false,visible=true,t=0,frames=0,ticks=0,backend=cohort.backend,adapter=cohort.adapter;const sent=[];
 const sampler=createDungeonBenchmarkTelemetry({enabled:()=>enabled,visible:()=>visible,send:v=>sent.push(v)});
 let reads=0;
 const observe=()=>sampler.observe(t,()=>{reads++;return {cohort:{...cohort,backend,adapter},frames,ticks,living:97,timing:{step:125,draw:8,snapshot:1.5,plan:73,dispatch:65}};});
 const advance=()=>{t+=5000;frames+=125;ticks+=40;observe();};
 observe();advance();assert.equal(reads,0);enabled=true;observe();advance();assert.equal(sent.length,0);advance();assert.deepEqual(sent[0],report());
 backend='batch-full-cpu';adapter='none';advance();assert.equal(sent.length,1);advance();assert.equal(sent[1].backend,'batch-full-cpu');assert.equal(sent[1].requested,'batch-full-gpu');
 visible=false;advance();visible=true;advance();assert.equal(sent.length,2);sampler.reset();advance();assert.equal(sent.length,2);
 enabled=false;advance();enabled=true;advance();assert.equal(sent.length,2);advance();assert.equal(sent.length,3);
});
test('strict bounded anonymous schema; weighted rates, minimum sample count, cohort isolation, pruning and flood limit',()=>{
 const db=new DatabaseSync(':memory:');let t=10*DAY;
 try{
  const sink=openDungeonBenchmarkTelemetry(db,{now:()=>t,limit:4}),v=report();
  for(const invalid of [{...v,model:'Samsung'},{...v,build:'old'},{...v,actors:101},{...v,ms:100},{...v,adapter:'Mali'},{...v,step:-1},{...v,ticks:3610}])assert.equal(sink.record(invalid),400);
  assert.equal(validBenchmarkReport(v),true);
  assert.equal(sink.record(v),200);assert.deepEqual(sink.report(),[]);
  assert.equal(sink.record({...v,ms:10000,frames:200,ticks:0,step:null}),200);
  assert.equal(sink.record({...v,frames:150,ticks:20}),200);
  const [row]=sink.report();assert.equal(row.fps,23.8);assert.equal(row.tps,3);assert.equal(row.stepMs,125);assert.equal(row.seconds,20);
  assert.equal(sink.record({...v,backend:'batch-full-cpu',adapter:'none'}),200);assert.equal(sink.report().length,1);assert.equal(sink.record(v),429);
  t+=30*DAY;sink.cleanup();assert.deepEqual(sink.report(),[]);
 }finally{db.close();}
});
test('anonymous HTTP endpoint writes aggregate without a public reader',async()=>{
 const history=openHistory(),server=createApp({history});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/api/playtest/dungeon-benchmark';
 try{
  const send=v=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)});
  for(let i=0;i<3;i++)assert.equal((await send(report())).status,200);
  assert.equal((await send({...report(),id:'private'})).status,400);
  assert.equal(history.dungeonBenchmarkTelemetry.report()[0].fps,25);
  assert.equal((await fetch(url)).status,404);
 }finally{await new Promise(r=>server.close(r));}
});
