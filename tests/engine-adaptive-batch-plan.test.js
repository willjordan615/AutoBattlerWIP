import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch,OUTPUT_STRIDE} from '../src/engine/batched-target-plan.js';
import {packMovementFrame,cpuMovementBatch,createMovementRowKernel,FIELD_SAMPLES,FIELD_VALUES} from '../src/engine/batched-movement-field.js';
import {createAdaptiveBatch,predictedBatchRows} from '../src/engine/adaptive-batch-plan.js';
import {createDungeonPlanningPool} from '../src/browser/dungeon-planning-pool.js';
import {createNodePlanningWorker} from '../scripts/node-planning-worker.js';
import {createIntentIntel} from '../src/engine/workload-policy.js';
const make=(benchmark,n=36,seed=8127)=>createCourse(seed,{worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'});
const packed=b=>{const f=packTargetFrame(b);f.movement=packMovementFrame(b,f);return f;};
const comparable=r=>JSON.stringify({tick:r.battle.tick,units:r.battle.units.map(u=>[u.id,u.owner,u.x,u.y,u.hp,u.focus,u.attack,u.cast,u.intent,u.effects,u.moveDecision]),summary:courseSummary(r)});
test('lazy rows and sparse field cells are identical to eager integer output',()=>{
 for(const layout of ['ffa-concentrated','ffa-distributed']){
  const frame=packed(make(layout,100).battle),a=createAdaptiveBatch(frame),targets=cpuTargetBatch(frame),fields=cpuMovementBatch(frame.movement);
  for(const i of [0,49,99,49]){
   a.ensureTarget(i);assert.deepEqual(a.result.subarray(i*OUTPUT_STRIDE,(i+1)*OUTPUT_STRIDE),targets.subarray(i*OUTPUT_STRIDE,(i+1)*OUTPUT_STRIDE));
   a.ensureField(i,[0,4,8,9,17,33,4]);for(const k of [0,4,8,9,17,33]){
    const j=(i*FIELD_SAMPLES+k)*FIELD_VALUES;assert.deepEqual(a.fieldResult.subarray(j,j+FIELD_VALUES),fields.subarray(j,j+FIELD_VALUES));
   }
  }
  assert.equal(a.metrics.targetRows,3);assert.equal(a.metrics.fieldCells,18);
 }
});
test('singleton intent fast path and team paths preserve original eligibility and stable order',()=>{
 const units=[{id:1,owner:0,hp:1},{id:2,owner:1,hp:1},{id:3,owner:1,hp:1},{id:4,owner:2,hp:0},{id:5,owner:3,hp:1,stasisUntil:4}];
 const state={units,time:1},intel=createIntentIntel(state);
 for(const u of units)assert.deepEqual(intel.opponents(u),units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time)));
});
for(const layout of ['ffa-concentrated','ffa-distributed'])test('adaptive and actual parallel workers match eager battle trace: '+layout,async()=>{
 const eager=make(layout,100),lazy=make(layout,100),parallel=make(layout,100);
 const pool=createDungeonPlanningPool({size:2,workerFactory:createNodePlanningWorker,timeoutMs:30000});assert.ok(pool);
 let prior=null,computed=0,workerRows=0,expected=0;
 try{
  for(let k=0;k<12;k++){
   const f=packed(eager.battle);installTargetBatch(eager.battle,f,cpuTargetBatch(f),cpuMovementBatch(f.movement));stepCourse(eager);clearTargetBatch(eager.battle);
   for(const [run,worker] of [[lazy,false],[parallel,true]]){
    const frame=packed(run.battle),a=createAdaptiveBatch(frame);
    if(worker){assert.equal(await pool.compute(run.battle,frame,a,prior),true);workerRows+=a.metrics.workerTargetRows;}
    installTargetBatch(run.battle,frame,a.result,a.fieldResult,a);stepCourse(run);clearTargetBatch(run.battle);
    assert.equal(comparable(run),comparable(eager),'parity tick '+(k+1));
    if(worker)prior={ids:frame.units.map(u=>u.id),cells:a.requestedCells};
    else{computed+=a.metrics.fieldCells;expected+=frame.n*FIELD_SAMPLES;}
   }
  }
  assert.ok(workerRows>0);assert.ok(computed<expected*.8,'unused cells should stay cold');
 }finally{pool.dispose();}
});
test('unexpected eligibility or worker failure uses the valid lazy result, not stale output',async()=>{
 const b=make('ffa-distributed').battle,f=packed(b),a=createAdaptiveBatch(f);
 assert.ok(predictedBatchRows(b,f).targetRows.length);
 const pool=createDungeonPlanningPool({size:1,timeoutMs:100,workerFactory:()=>({postMessage(){throw Error('unsupported')},terminate(){}})});
 assert.equal(await pool.compute(b,f,a),false);assert.equal(pool.size,0);
 a.ensureTarget(0);assert.deepEqual(a.result.subarray(0,OUTPUT_STRIDE),cpuTargetBatch(f).subarray(0,OUTPUT_STRIDE));
});

test('forecast spatial envelope preserves the exhaustive movement samples',()=>{
 const f=packed(make('ffa-distributed',1500).battle).movement;
 const indexed=createMovementRowKernel(f),exhaustive=createMovementRowKernel(f,{spatial:false});
 for(const i of [0,17,333,749,1499]){
  const a=new Int32Array(FIELD_SAMPLES*FIELD_VALUES),b=new Int32Array(a.length);
  for(let k=0;k<FIELD_SAMPLES;k++){indexed(i,k,a,k*FIELD_VALUES);exhaustive(i,k,b,k*FIELD_VALUES);}
  assert.deepEqual(a,b);
 }
});
test('staggered mode retains live attacks, movement and emergency invalidations',async()=>{
 const {createDungeonTargetPlanner}=await import('../src/browser/dungeon-target-planner.js');
 const run=make('ffa-concentrated',36),planner=createDungeonTargetPlanner('batch-staggered-cpu',run);
 try{
  for(let i=0;i<90;i++){const plan=await planner.prepare(run.battle);stepCourse(run);planner.finish(run.battle,plan);}
  assert.equal(run.battle.decisionCadence.targetTicks,5);
  assert.equal(run.battle.decisionCadence.movementTicks,5);
  assert.ok(run.battle.decisionCadenceCounts.retained>0);
  assert.ok(courseSummary(run).benchmarkMetrics.attacks>0);
  assert.ok(run.battle.units.some(u=>u.hp>0&&u.moveDecision));
  assert.equal(planner.metrics.backend,'batch-staggered-cpu');
 }finally{planner.dispose();}
});
