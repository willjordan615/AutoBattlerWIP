// Paired real Dungeon Lab fixed ticks, no rendering or simulated shortcuts.
// Both exact production Balanced and the previous adaptive experiment are
// separate controls; compiled geometry must preserve each one's state trace.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {attachCompiledTerrain} from '../src/engine/geometry.js?v=engine-360-r16';
import {packTargetFrame,installTargetBatch,clearTargetBatch} from '../src/engine/batched-target-plan.js';
import {packMovementFrame} from '../src/engine/batched-movement-field.js';
import {createAdaptiveBatch} from '../src/engine/adaptive-batch-plan.js';
const arg=name=>process.argv.find(s=>s.startsWith('--'+name+'='))?.split('=')[1];
const count=Number(arg('count')||100),ticks=Number(arg('ticks')||40),repeats=Number(arg('repeats')||2),seed=Number(arg('seed')||8127);
const modes=(arg('modes')||'reference,adaptive').split(','),layouts=(arg('layouts')||'ffa-concentrated,ffa-distributed').split(',');
const hash=b=>createHash('sha256').update(JSON.stringify(b,(_,v)=>v instanceof Set?{set:[...v]}:v instanceof Map?{map:[...v]}:v)).digest('hex');
function step(run,mode){
 if(mode==='adaptive'){
  const f=packTargetFrame(run.battle);
  if(f){f.movement=packMovementFrame(run.battle,f);const a=createAdaptiveBatch(f);installTargetBatch(run.battle,f,a.result,a.fieldResult,a);}
 }
 try{stepCourse(run);}finally{clearTargetBatch(run.battle);}
}
function run(benchmark,mode,compiled){
 const course=createCourse(seed,{worldPreset:'benchmark'+count,benchmark,utilities:true,workload:'balanced'});
 const handle=compiled?attachCompiledTerrain(course.battle.arena):null;
 if(compiled)assert.ok(handle,'Compiled renderer-independent terrain unsupported');
 const hashes=[],samples=[];
 try{
  for(let i=0;i<ticks;i++){
   assert.equal(course.status,'exploring');
   const t=performance.now();step(course,mode);samples.push(performance.now()-t);
   hashes.push(hash(course.battle));
  }
 }finally{handle?.detach();}
 const sorted=[...samples].sort((a,b)=>a-b);
 return {tps:ticks*1000/samples.reduce((s,v)=>s+v,0),p95:sorted[Math.ceil(ticks*.95)-1],hashes,coverage:courseSummary(course).benchmarkMetrics,packedBytes:handle?.packedBytes};
}
for(const benchmark of layouts)for(const mode of modes)for(let k=0;k<repeats;k++){
 let a,b;if(k%2){b=run(benchmark,mode,true);a=run(benchmark,mode,false);}else{a=run(benchmark,mode,false);b=run(benchmark,mode,true);}
 assert.deepEqual(a.hashes,b.hashes,'Full battle trace mismatch');assert.deepEqual(a.coverage,b.coverage);
 console.log(JSON.stringify({benchmark,mode,count,ticks,seed,repeat:k+1,control:a.tps,compiled:b.tps,gain:b.tps/a.tps-1,p95:[a.p95,b.p95],packedBytes:b.packedBytes,coverage:b.coverage}));
}
