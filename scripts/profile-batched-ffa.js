// Reproducible CPU control for the client GPU experiment, using the real FFA.
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch} from '../src/engine/batched-target-plan.js';
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1];
const counts=(arg('counts')||'36,100,1500').split(',').map(Number);
const ticks=Number(arg('ticks')||3),seed=Number(arg('seed')||8127);
if(counts.some(n=>![36,100,120,150,225,250,300,325,500,600,750,1000,1250,1500].includes(n))||!Number.isInteger(ticks)||ticks<1||ticks>300||!Number.isSafeInteger(seed))throw Error('Invalid profile arguments');
const rows=[];
for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const n of counts)for(const mode of ['reference','batch-cpu']){
 const run=createCourse(seed,{worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'}),samples=[];
 for(let i=0;i<ticks&&run.status==='exploring';i++){
  const start=performance.now();let plan=null,prep=0;
  if(mode==='batch-cpu'){
   const f=packTargetFrame(run.battle);
   if(f)plan=installTargetBatch(run.battle,f,cpuTargetBatch(f));
   prep=performance.now()-start;
  }
  try{stepCourse(run);}finally{clearTargetBatch(run.battle);}
  samples.push({ms:performance.now()-start,prep,uses:plan?.uses||0,fallbacks:plan?.fallbacks||0});
 }
 const row={benchmark,n,mode,seed,ticks:run.battle.tick,requestedTicks:ticks,samples,activity:courseSummary(run).benchmarkMetrics};
 rows.push(row);console.log(JSON.stringify(row));
}
