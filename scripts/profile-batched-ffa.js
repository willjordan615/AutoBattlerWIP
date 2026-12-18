// Reproducible CPU control for the client GPU experiment, using the real FFA.
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {createDungeonPlanningPool} from '../src/browser/dungeon-planning-pool.js';
import {createNodePlanningWorker} from './node-planning-worker.js';
import {createAdaptiveBatch} from '../src/engine/adaptive-batch-plan.js';
import {packMovementFrame,cpuMovementBatch} from '../src/engine/batched-movement-field.js';
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch} from '../src/engine/batched-target-plan.js';
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1];
const counts=(arg('counts')||'36,100,1500').split(',').map(Number);
const modes=(arg('modes')||'reference,batch-cpu,batch-full-cpu').split(',');
if(modes.some(v=>!['reference','batch-cpu','batch-full-cpu','batch-adaptive-cpu','batch-parallel-cpu','batch-staggered-cpu'].includes(v)))throw Error('Invalid profile modes');
const ticks=Number(arg('ticks')||3),seed=Number(arg('seed')||8127);
if(counts.some(n=>![36,100,120,150,225,250,300,325,500,600,750,1000,1250,1500].includes(n))||!Number.isInteger(ticks)||ticks<1||ticks>300||!Number.isSafeInteger(seed))throw Error('Invalid profile arguments');
const rows=[];
for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const n of counts)for(const mode of modes){
 const pool=mode==='batch-parallel-cpu'?createDungeonPlanningPool({size:2,workerFactory:createNodePlanningWorker}):null;let prior=null;
 const run=createCourse(seed,{worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'}),samples=[];
 if(mode==='batch-staggered-cpu')run.battle.decisionCadence={targetTicks:5,movementTicks:5,staggered:true};
 for(let i=0;i<ticks&&run.status==='exploring';i++){
  const start=performance.now();let plan=null,prep=0;
  if(mode!=='reference'){
   const f=packTargetFrame(run.battle);
   if(f){
    if(mode==='batch-full-cpu'||mode==='batch-adaptive-cpu'||mode==='batch-parallel-cpu'||mode==='batch-staggered-cpu')f.movement=packMovementFrame(run.battle,f);
    const adaptive=mode==='batch-adaptive-cpu'||mode==='batch-parallel-cpu'||mode==='batch-staggered-cpu'?createAdaptiveBatch(f):null;
    if(pool&&adaptive)await pool.compute(run.battle,f,adaptive,prior);
    plan=adaptive?installTargetBatch(run.battle,f,adaptive.result,adaptive.fieldResult,adaptive):installTargetBatch(run.battle,f,cpuTargetBatch(f),f.movement?cpuMovementBatch(f.movement):null);
   }
   prep=performance.now()-start;
  }
  try{stepCourse(run);}finally{clearTargetBatch(run.battle);}
  if(plan?.adaptive?.requestedCells)prior={ids:plan.units.map(u=>u.id),cells:plan.adaptive.requestedCells};
  samples.push({ms:performance.now()-start,prep:prep+(plan?.adaptive?.metrics.computeMs||0),adaptive:plan?.adaptive?.metrics,uses:plan?.uses||0,fallbacks:plan?.fallbacks||0,fieldUses:plan?.fieldUses||0,fieldSweeps:plan?.fieldSweeps||0,fieldSamples:plan?.fieldSamples||0,fieldFallbacks:plan?.fieldFallbacks||0});
 }
 const row={benchmark,n,mode,seed,ticks:run.battle.tick,requestedTicks:ticks,samples,activity:courseSummary(run).benchmarkMetrics};
 pool?.dispose();rows.push(row);console.log(JSON.stringify(row));
}
