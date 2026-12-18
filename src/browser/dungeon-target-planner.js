// Optional experiment lives in the actual Dungeon Lab worker only.
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch} from '../engine/batched-target-plan.js';
import {createGpuTargetBatch} from './gpu-target-batch.js';
const deadline=(promise,ms)=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('WebGPU initialization/compute timed out')),ms);
 promise.then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});
});
export function createDungeonTargetPlanner(mode,run){
 if(mode!=='batch-cpu'&&mode!=='batch-gpu')return null;
 let gpu=null,reason='',closed=false;
 const enabled=run.benchmark?.startsWith('ffa-')&&run.battle.workloadPolicy?.mode==='balanced';
 const metrics={requested:mode,backend:enabled?'pending':'reference',reason:enabled?'':'Requires Balanced FFA',prepMs:0,dispatchMs:0,rows:0,uses:0,fallbacks:0};
 let initialization=null;
 if(enabled&&mode==='batch-gpu'){
  const pending=createGpuTargetBatch();
  initialization=deadline(pending,5000).then(device=>{if(closed)device.dispose();else gpu=device;},error=>{reason=String(error.message||error);pending.then(device=>device.dispose(),()=>{});});
 }
 return {
  metrics,
  async prepare(state){
   if(closed||!enabled)return null;
   const start=performance.now();
   if(initialization){await initialization;initialization=null;if(closed)return null;}
   const frame=packTargetFrame(state);
   Object.assign(metrics,{rows:frame?.n||0,uses:0,fallbacks:0,dispatchMs:0});
   if(!frame){Object.assign(metrics,{backend:'reference',reason:'Snapshot not eligible for FFA batch',prepMs:performance.now()-start});return null;}
   let result;const dispatch=performance.now();
   if(gpu){
    try{result=await deadline(gpu.compute(frame),5000);metrics.backend='webgpu';metrics.adapter=gpu.adapter;}
    catch(error){reason=String(error.message||error);gpu.dispose();gpu=null;}
   }
   if(closed)return null;
   if(!result){result=cpuTargetBatch(frame);metrics.backend='batch-cpu';delete metrics.adapter;}
   Object.assign(metrics,{reason,dispatchMs:performance.now()-dispatch,prepMs:performance.now()-start});
   return installTargetBatch(state,frame,result);
  },
  finish(state,plan){clearTargetBatch(state);if(plan)Object.assign(metrics,{uses:plan.uses,fallbacks:plan.fallbacks});},
  dispose(){closed=true;gpu?.dispose();gpu=null;}
 };
}
