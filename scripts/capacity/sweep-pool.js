import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {withMovementSweep} from '../../src/engine/workload-movement.js?v=engine-360-r16';

const shared=n=>new Float64Array(new SharedArrayBuffer(n*8));
export async function sweepPool(world,count=2,minimum=0,policy='worker'){
 if(!['worker','first','quarter','dynamic'].includes(policy)||policy!=='worker'&&count!==1)
  throw Error('Shared scoring requires one worker and a known policy');
 if(![1,2].includes(count))throw Error('Expected one or two movement workers');
 const {epoch,arena}=world,workers=[];
 // Generation at slot 0, two completion flags, then one flag per candidate.
 // Workers publish scores before setting their flags. Never overwrite input
 // rows until both have finished, including unused or illegal directions.
 const signal=new Int32Array(new SharedArrayBuffer(20*4));
 const data=shared(3+256*13),points=shared(34),out=shared(85);
 const metrics={local:0,sweeps:0,candidates:0,reads:0,waits:0,waitMs:0,skipped:0};
 let generation=0,broken=false,busy=false;
 const close=async()=>{
  broken=true;Atomics.store(signal,0,-1);Atomics.notify(signal,0);
  await Promise.all(workers.map(w=>w.terminate()));
 };
 try{
  await Promise.all(Array.from({length:count},async(_,slot)=>{
   const workerData={policy,epoch,slot,count,signal,data,points,out};
   const w=new Worker(new URL('./sweep-worker.js',import.meta.url),{workerData});
   workers.push(w);
   w.on('error',()=>{broken=true;});
   w.on('exit',()=>{broken=true;});
   const [hello]=await once(w,'message',{signal:AbortSignal.timeout(15000)});
   if(hello!=='ready')throw Error('Unexpected worker greeting');
  }));
 }catch(e){await close();throw e;}
 function wait(index){
  if(Atomics.load(signal,index)===generation)return;
  const start=performance.now();
  metrics.waits++;
  for(;;){
   const previous=Atomics.load(signal,index);
   if(previous===generation)break;
   if(Atomics.wait(signal,index,previous,2000)==='timed-out'&&Atomics.load(signal,index)!==generation){
    broken=true;
    throw Error('Movement worker timeout');
   }
  }
  metrics.waitMs+=performance.now()-start;
 }
 function split({state,u,target,step,st},dirs,context){
  const rows=context.enemyForecast;
  if(state!==world.state||state.arena!==arena||world.epoch!==epoch||context.enemyQuery||
     rows.length>256||dirs.length>17||rows.length*dirs.length<minimum){metrics.skipped++;return;}
  if(broken||generation>=2147483647)throw Error('Movement pool unavailable');
  data[0]=rows.length;data[1]=dirs.length;data[2]=st.range;
  let k=3;
  for(const {e,es,future,envelope,stationary,aimed} of rows){
   data[k++]=e.x;data[k++]=e.y;data[k++]=e.hp;data[k++]=Number(e.focus===u.id);
   data[k++]=es.range;data[k++]=es.radius;data[k++]=es.damage;
   data[k++]=future.x;data[k++]=future.y;data[k++]=envelope;
   data[k++]=Number(stationary);data[k++]=aimed;data[k++]=Number(e===target);
  }
  for(let i=0;i<dirs.length;i++){
   points[2*i]=u.x+dirs[i].x*step;points[2*i+1]=u.y+dirs[i].y*step;
  }
  // A static prefix gives the worker time to unpack its inputs. In dynamic
  // mode each side claims directions from opposite ends of the same array.
  const local=policy==='first'?1:policy==='quarter'?Math.ceil(dirs.length/4):0;
  if(policy==='dynamic')for(let i=0;i<dirs.length;i++)Atomics.store(signal,3+i,0);
  metrics.sweeps++;metrics.candidates+=dirs.length;
  Atomics.store(signal,0,++generation);Atomics.notify(signal,0);
  let finished=false;
  function read(p){
   if(finished)return;
   for(let i=0;i<dirs.length;i++){
    if(points[2*i]!==p.x||points[2*i+1]!==p.y)continue;
    // Undefined sends the point through the original live scorer. A worker
    // claim (-2) or published generation must be consumed, never overwritten.
    if(i<local){metrics.local++;return;}
    if(policy==='dynamic'){
     const flag=Atomics.compareExchange(signal,3+i,0,-1);
     if(flag===0||flag===-1){metrics.local++;return;}
    }
    wait(3+i);metrics.reads++;
    const j=5*i;
    return {nearest:out[j],threat:out[j+1],approachingThreat:out[j+2],pressure:out[j+3],isolated:!!out[j+4]};
   }
  }
  read.finish=()=>{
   for(let i=1;i<=count;i++)wait(i);
   finished=true;
  };
  return read;
 }
 return {metrics,close,run(fn,inspect=null){
  if(busy||broken)throw Error('Unavailable movement pool');
  busy=true;
  try{return withMovementSweep(inspect?inspect(split):split,fn);}finally{busy=false;}
 }};
}
