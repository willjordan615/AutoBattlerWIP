// Fixed-roster headless experiment. Serial and threaded arms share the same
// stationary numerical frame, planning kernel and live validation policy.
import {Worker} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {createSharedMovementFrame,createSharedMovementReader} from './movement-score-shared-frame.js';
import {buildHeadingPlans,PLAN_STRIDE} from './batched-movement-kernel.js';
import {installBatchedMovementExperiment} from '../src/engine/movement-score-experiment.js?v=engine-360-r16';
import {STEP} from '../src/engine/config.js?v=engine-360-r16';

export function validateHeadingPlan(row,args){
 const [mask,targetId,x,y,tx,ty,speed,risk,owner,targetOwner]=row;
 const {state,u,target,st,exposed,recovering,frustration,terrainBlocked,currentRisk}=args;
 if(!Number.isInteger(mask)||mask<=1||mask>=(1<<17)||!(mask&1))return 'missing';
 if(state.exploration||state.zones?.length||u.hp<=0||exposed||recovering||terrainBlocked||frustration>=.65||u.cast||u.tauntedUntil>state.time||u.disengageUntil>state.time||u.revisedMobilityAt===state.time)return 'urgent';
 if(target.id!==targetId||u.owner!==owner||target.owner!==targetOwner||target.hp<=0||target.stasisUntil>state.time||st.speed!==speed)return 'changed';
 if(Math.hypot(u.x-x,u.y-y)>2||Math.hypot(target.x-tx,target.y-ty)>8||!Number.isFinite(currentRisk)||Math.abs(currentRisk-risk)>.15)return 'drift';
 return null;
}

export async function createBatchedMovementPool(state,total=2){
 if(![1,2,4].includes(total))throw RangeError('Use one, two or four total planning threads');
 const frame=createSharedMovementFrame(state),arena=state.arena,count=state.units.length,read=createSharedMovementReader(frame.buffer,frame.metadata);
 const eligibleBuffer=new SharedArrayBuffer(count),eligible=new Uint8Array(eligibleBuffer);
 const planBuffer=new SharedArrayBuffer(count*PLAN_STRIDE*8),plans=new Float64Array(planBuffer);
 const controlBuffer=new SharedArrayBuffer(total*2*4),control=new Int32Array(controlBuffer);
 const timeBuffer=new SharedArrayBuffer(8),time=new Float64Array(timeBuffer);
 const workers=[],indices=new Map(state.units.map((u,i)=>[u,i]));
 const counters={frames:0,planned:0,used:0,accepted:0,holdFallbacks:0,guardFallbacks:{},liveScoresSaved:0,packMs:0,planningMs:0,waitMs:0};
 let seq=0,closed=false,remove=()=>{},failure=null,preparedTick=-1;
 function waitFor(slot,expected,limit=15000){
  const deadline=performance.now()+limit;
  for(;;){
   const value=Atomics.load(control,slot);
   if(value===expected)return;
   if(value===-expected||failure)throw failure||Error('Batched movement helper failed');
   const left=deadline-performance.now();
   if(left<=0)throw Error('Batched movement barrier timed out');
   Atomics.wait(control,slot,value,left);
  }
 }
 const provider={
  prepare(live,dt){
   preparedTick=-1;
   if(closed||failure)throw failure||Error('Closed batched movement pool');
   // Initial policy experiment is intentionally restricted to ordinary
   // fixed-roster large encounters without dynamic terrain or zone effects.
   if(live!==state||live.arena!==arena||count<96||live.exploration||arena.terrain?.length||live.zones?.length||dt!==STEP||
    (live.aiExperiment??'production')!=='production'||live.workloadPolicy?.mode!=='balanced')return;
   const start=performance.now();
   const header=frame.write(live);let active=0;
   for(let i=0;i<count;i++){
    const u=live.units[i],old=u.localCadence;
    // A prior retained direction is only a predictor, not a permission to
    // skip live reevaluation. Unexpected full sweeps use the normal scorer.
    const likelyRetained=old?.lastTick===live.tick-1&&(old.dir.x||old.dir.y)&&
     (live.tick+u.id)%3!==0&&live.tick-old.frame.tick<3&&old.frame.targetId===u.focus&&old.frame.phase===(u.attack?.phase??null);
    eligible[i]=Number(u.hp>0&&u.focus!=null&&!u.cast&&!(u.stasisUntil>live.time)&&u.chassis.aiPolicy!=='shambler'&&!likelyRetained);
    active+=eligible[i];
   }
   counters.packMs+=performance.now()-start;
   if(!active)return;
   const t=performance.now(),generation=++seq;
   time[0]=live.time;
   Atomics.store(control,0,generation);Atomics.notify(control,0);
   const frozen=read(header);
   buildHeadingPlans(frozen,eligible,plans,0,Math.floor(count/total));
   const wait=performance.now();
   for(let i=1;i<total;i++)waitFor(i,generation);
   counters.waitMs+=performance.now()-wait;
   counters.planningMs+=performance.now()-t;
   counters.frames++;counters.planned+=active;preparedTick=live.tick;
  },
  select(args){
   if(args.state!==state||preparedTick!==state.tick||state.arena!==arena||state.units.length!==count)return null;
   const index=indices.get(args.u);
   if(index===undefined)return null;
   const row=plans.subarray(index*PLAN_STRIDE,(index+1)*PLAN_STRIDE);
   const reason=validateHeadingPlan(row,args);
   if(reason){counters.guardFallbacks[reason]=(counters.guardFallbacks[reason]||0)+1;return null;}
   counters.used++;
   return {mask:row[0],record(accepted,sampled,full){
    if(accepted){counters.accepted++;counters.liveScoresSaved+=full-sampled;}
    else{counters.holdFallbacks++;counters.liveScoresSaved-=sampled;}
   }};
  }
 };
 async function close(){
  if(closed)return;closed=true;remove();
  Atomics.store(control,0,-1);Atomics.notify(control,0);
  await Promise.all(workers.map(w=>w.terminate()));
 }
 try{
  for(let index=1;index<total;index++){
   const worker=new Worker(new URL('./batched-movement-thread.js',import.meta.url),{workerData:{buffer:frame.buffer,metadata:frame.metadata,arena,eligibleBuffer,planBuffer,controlBuffer,timeBuffer,index,total}});
   worker.on('error',error=>{failure=error;});workers.push(worker);
  }
  for(let i=1;i<total;i++)waitFor(total+i,1,30000);
  remove=installBatchedMovementExperiment(state,provider);
  return {counters,close};
 }catch(error){await close();throw error;}
}
