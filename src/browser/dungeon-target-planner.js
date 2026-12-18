// Optional experiment lives in the actual Dungeon Lab worker only.
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch} from '../engine/batched-target-plan.js';
import {packMovementFrame,cpuMovementBatch,FIELD_SAMPLES} from '../engine/batched-movement-field.js';
import {createGpuTargetBatch} from './gpu-target-batch.js';
const deadline=(promise,ms)=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('WebGPU initialization/compute timed out')),ms);
 promise.then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});
});
export function createDungeonTargetPlanner(mode,run){
 const full=mode==='batch-full-cpu'||mode==='batch-full-gpu',wantGpu=mode==='batch-gpu'||mode==='batch-full-gpu';
 if(!full&&mode!=='batch-cpu'&&mode!=='batch-gpu')return null;
 let gpu=null,reason='',closed=false;
 const enabled=run.benchmark?.startsWith('ffa-')&&run.battle.workloadPolicy?.mode==='balanced';
 const metrics={requested:mode,backend:enabled?'pending':'reference',reason:enabled?'':'Requires Balanced FFA',prepMs:0,dispatchMs:0,rows:0,uses:0,fallbacks:0,fieldRows:0,fieldUses:0,fieldSweeps:0,fieldSamples:0,fieldFallbacks:0};
 let initialization=null;
 if(enabled&&wantGpu){
  const pending=createGpuTargetBatch(undefined,{movement:full});
  initialization=deadline(pending,5000).then(device=>{if(closed)device.dispose();else gpu=device;},error=>{reason=String(error.message||error);pending.then(device=>device.dispose(),()=>{});});
 }
 return {
  metrics,
  async prepare(state){
   if(closed||!enabled)return null;
   const start=performance.now();
   if(initialization){await initialization;initialization=null;if(closed)return null;}
   const frame=packTargetFrame(state);
   if(full&&frame)frame.movement=packMovementFrame(state,frame);
   Object.assign(metrics,{rows:frame?.n||0,uses:0,fallbacks:0,fieldRows:frame?.movement?frame.n*FIELD_SAMPLES:0,fieldUses:0,fieldSweeps:0,fieldSamples:0,fieldFallbacks:0,dispatchMs:0});
   if(!frame){delete metrics.adapter;delete metrics.adapterKind;Object.assign(metrics,{backend:'reference',reason:'Snapshot not eligible for FFA batch',prepMs:performance.now()-start});return null;}
   let result,fieldResult=null;const dispatch=performance.now();
   if(gpu){
    try{const output=await deadline(gpu.compute(frame),full?15000:5000);result=output.targets??output;fieldResult=output.field??null;metrics.backend=fieldResult?'webgpu-full':'webgpu';metrics.adapter=gpu.adapter;metrics.adapterKind=gpu.adapterKind;}
    catch(error){reason=String(error.message||error);gpu.dispose();gpu=null;}
   }
   if(closed)return null;
   if(!result){result=cpuTargetBatch(frame);if(frame.movement)fieldResult=cpuMovementBatch(frame.movement);metrics.backend=fieldResult?'batch-full-cpu':'batch-cpu';delete metrics.adapter;delete metrics.adapterKind;}
   Object.assign(metrics,{reason:full&&!frame.movement?(reason?reason+'; ':'')+'Movement geometry unsupported; target batch only':reason,dispatchMs:performance.now()-dispatch,prepMs:performance.now()-start});
   return installTargetBatch(state,frame,result,fieldResult);
  },
  finish(state,plan){clearTargetBatch(state);if(plan)Object.assign(metrics,{uses:plan.uses,fallbacks:plan.fallbacks,fieldUses:plan.fieldUses,fieldSweeps:plan.fieldSweeps,fieldSamples:plan.fieldSamples,fieldFallbacks:plan.fieldFallbacks});},
  dispose(){closed=true;gpu?.dispose();gpu=null;}
 };
}
