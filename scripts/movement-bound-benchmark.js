// Matched production movement-bound benchmark. 50 uses the same staging layout as 100.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {createActiveBenchmark} from '../src/dungeon-active-benchmark.js';
import {createPhaseProfiler} from '../src/engine/phase-profiler.js?v=engine-360-r16';
const arg=(k,d)=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1]??d;
const counts=arg('counts','50,100,1500').split(',').map(Number);
const modes=arg('modes','ffa-concentrated,ffa-distributed').split(',');
const seed=Number(arg('seed','8127')),enabled=arg('bounds','0')==='1';
const {movementBoundMetrics}=await import('../src/engine/packed-bound-kernel.js?v=engine-360-r16');

const reps=Number(arg('reps','2')),profile=arg('profile','0')==='1';
function course(n,benchmark){
 const run=createCourse(seed,{worldPreset:'benchmark'+(n===50?100:n),benchmark,utilities:true,workload:'balanced'});
 return n!==50?run:createActiveBenchmark(seed,{...run.layout,enemies:run.layout.enemies.slice(0,47)},{benchmark,worldPreset:'benchmark50',utilities:true,workload:'balanced'});
}
for(const n of counts)for(const benchmark of modes)for(let i=0;i<reps;i++){
 const run=course(n,benchmark);
 assert.equal(run.battle.units.length,n);
 run.battle.movementBoundPruning=enabled;run.battle.movementBoundMetrics=true;
 const ticks=Number(arg('ticks',n===1500?'8':'90')),warm=Number(arg('warm',n===1500?'2':'10'));
 const profiler=profile?createPhaseProfiler({limit:ticks}):null;
 for(let j=0;j<warm;j++)stepCourse(run);
 const samples=[],cpuStart=process.cpuUsage();
 for(let j=0;j<ticks&&run.status==='exploring';j++){
  const t=performance.now();stepCourse(run,profiler);samples.push(performance.now()-t);
 }
 const cpu=process.cpuUsage(cpuStart),cpuMsPerTick=(cpu.user+cpu.system)/1000/Math.max(1,samples.length);
 const total=samples.reduce((a,b)=>a+b,0),sorted=[...samples].sort((a,b)=>a-b);
 const seen=new WeakMap();let next=0;
 const serial=JSON.stringify(run.battle,(key,v)=>{
  if(key==='movementBoundPruning'||key==='movementBoundMetrics')return undefined;
  if(v&&typeof v==='object'){
   if(seen.has(v))return {ref:seen.get(v)};
   seen.set(v,next++);
   if(v instanceof Map)return {map:[...v]};
   if(v instanceof Set)return {set:[...v]};
  }
  return v;
 });
 const hash=createHash('sha256').update(serial).digest('hex');
 console.log('MOVEMENT_BOUND_FFA '+JSON.stringify({n,benchmark,seed,enabled,repeat:i+1,runtime:process.version,ticks:samples.length,cpuMsPerTick,tps:samples.length*1000/total,p95:sorted[Math.ceil(sorted.length*.95)-1],hash,activity:courseSummary(run).benchmarkMetrics,counts:run.battle.workloadCounts,cadence:run.battle.movementCadenceCounts,targetCadence:run.battle.decisionCadenceCounts,boundMetrics:movementBoundMetrics(run.battle),profile:profiler?.summary()}));
}
