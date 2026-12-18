// Optional experiment lives in the actual Dungeon Lab worker only.
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch} from '../engine/batched-target-plan.js';
import {packMovementFrame,cpuMovementBatch,FIELD_SAMPLES} from '../engine/batched-movement-field.js';
import {createAdaptiveBatch} from '../engine/adaptive-batch-plan.js';
import {createDungeonPlanningPool} from './dungeon-planning-pool.js';
import {createGpuTargetBatch} from './gpu-target-batch.js';
import {attachCompiledTerrain} from '../engine/geometry.js?v=engine-360-r16';
const deadline=(promise,ms)=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('WebGPU initialization/compute timed out')),ms);
 promise.then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});
});
export function createDungeonTargetPlanner(mode,run){
 mode??='compiled-reference';
 const compiledExact=mode==='compiled-reference',compiledAdaptive=mode==='batch-compiled-cpu',wantCompiled=compiledExact||compiledAdaptive;
 const staggeredMode=mode==='batch-staggered-cpu',adaptiveMode=compiledAdaptive||staggeredMode||mode==='batch-adaptive-cpu'||mode==='batch-parallel-cpu',parallelMode=mode==='batch-parallel-cpu';
 const full=adaptiveMode||mode==='batch-full-cpu'||mode==='batch-full-gpu',wantGpu=mode==='batch-gpu'||mode==='batch-full-gpu';
 if(!compiledExact&&!full&&mode!=='batch-cpu'&&mode!=='batch-gpu')return null;
 let gpu=null,reason='',closed=false;
 const enabled=compiledExact||run.benchmark?.startsWith('ffa-')&&run.battle.workloadPolicy?.mode==='balanced';
 const metrics={requested:mode,backend:enabled?'pending':'reference',reason:enabled?'':'Requires Balanced FFA',prepMs:0,dispatchMs:0,rows:0,uses:0,fallbacks:0,fieldRows:0,fieldUses:0,fieldSweeps:0,fieldSamples:0,fieldFallbacks:0};
 let initialization=null,prior=null,compiled=null,compiledArena=null;
 const pool=enabled&&parallelMode&&typeof Worker!=='undefined'?createDungeonPlanningPool():null;
 if(enabled&&wantGpu){
  const pending=createGpuTargetBatch(undefined,{movement:full});
  initialization=deadline(pending,5000).then(device=>{if(closed)device.dispose();else gpu=device;},error=>{reason=String(error.message||error);pending.then(device=>device.dispose(),()=>{});});
 }
 return {
  metrics,
  async prepare(state){
   if(closed||!enabled)return null;
   const start=performance.now();
   if(wantCompiled&&compiledArena!==state.arena){
    compiled?.detach();compiledArena=state.arena;compiled=attachCompiledTerrain(compiledArena);
   }
   if(compiledExact){
    Object.assign(metrics,{backend:compiled?'compiled-reference':'reference',reason:compiled?'':'Compiled immutable terrain unavailable',prepMs:performance.now()-start});
    return null;
   }
   if(staggeredMode&&!state.decisionCadence?.staggered)state.decisionCadence={targetTicks:5,movementTicks:5,staggered:true};
   if(initialization){await initialization;initialization=null;if(closed)return null;}
   const frame=packTargetFrame(state);
   if(full&&frame)frame.movement=packMovementFrame(state,frame);
   Object.assign(metrics,{rows:frame?.n||0,uses:0,fallbacks:0,fieldRows:frame?.movement?frame.n*FIELD_SAMPLES:0,fieldUses:0,fieldSweeps:0,fieldSamples:0,fieldFallbacks:0,dispatchMs:0});
   if(!frame){delete metrics.adapter;delete metrics.adapterKind;Object.assign(metrics,{backend:compiled?'compiled-reference':'reference',reason:'Snapshot not eligible for FFA batch',prepMs:performance.now()-start});return null;}
   let result,fieldResult=null;const dispatch=performance.now();
   if(adaptiveMode){
    const adaptive=createAdaptiveBatch(frame);
    const parallel=pool&&await pool.compute(state,frame,adaptive,prior);
    if(closed)return null;
    metrics.backend=compiled?'batch-compiled-cpu':parallel?'batch-parallel-cpu':staggeredMode?'batch-staggered-cpu':'batch-adaptive-cpu';
    metrics.reason=compiledAdaptive&&!compiled?'Compiled terrain unavailable; using adaptive CPU':parallelMode&&!parallel?'Parallel unavailable or no predicted work; using adaptive CPU':'';
    metrics.dispatchMs=performance.now()-dispatch;metrics.prepMs=performance.now()-start;
    metrics.workers=parallel?pool.size:0;
    return installTargetBatch(state,frame,adaptive.result,adaptive.fieldResult,adaptive);
   }
   if(gpu){
    try{const output=await deadline(gpu.compute(frame),full?15000:5000);result=output.targets??output;fieldResult=output.field??null;metrics.backend=fieldResult?'webgpu-full':'webgpu';metrics.adapter=gpu.adapter;metrics.adapterKind=gpu.adapterKind;}
    catch(error){reason=String(error.message||error);gpu.dispose();gpu=null;}
   }
   if(closed)return null;
   if(!result){result=cpuTargetBatch(frame);if(frame.movement)fieldResult=cpuMovementBatch(frame.movement);metrics.backend=fieldResult?'batch-full-cpu':'batch-cpu';delete metrics.adapter;delete metrics.adapterKind;}
   Object.assign(metrics,{reason:full&&!frame.movement?(reason?reason+'; ':'')+'Movement geometry unsupported; target batch only':reason,dispatchMs:performance.now()-dispatch,prepMs:performance.now()-start});
   return installTargetBatch(state,frame,result,fieldResult);
  },
  finish(state,plan){clearTargetBatch(state);if(plan?.adaptive){
   const a=plan.adaptive,m=a.metrics;
   prior=a.requestedCells?{cells:a.requestedCells,ids:plan.units.map(u=>u.id)}:null;
   Object.assign(metrics,{prepMs:metrics.prepMs+m.computeMs,targetRowsComputed:m.targetRows+m.workerTargetRows,fieldCellsComputed:m.fieldCells+m.workerFieldCells,workerTargetRows:m.workerTargetRows,workerFieldCells:m.workerFieldCells});
  }if(plan)Object.assign(metrics,{uses:plan.uses,fallbacks:plan.fallbacks,fieldUses:plan.fieldUses,fieldSweeps:plan.fieldSweeps,fieldSamples:plan.fieldSamples,fieldFallbacks:plan.fieldFallbacks});},
  dispose(){closed=true;gpu?.dispose();gpu=null;pool?.dispose();prior=null;compiled?.detach();compiled=null;compiledArena=null;}
 };
}
