// Bounded regional worker coordinator. One barrier at a time; never expose
// a partially advanced world or let workers maintain independent clocks.
import {createScaleWorkerClient} from './scale-worker-client.js?v=engine-360-r16';
import {mergeRegionalSnapshots} from '../engine/regional-snapshot-merge.js?v=engine-360-r16';

export function createParallelScaleClient({workers=2,makeClient=createScaleWorkerClient,onFrame=()=>{},onError=()=>{},now=()=>performance.now()}={}){
 if(![1,2,4].includes(workers))throw RangeError('Use 1, 2 or 4 regional workers');
 let clients=[],frames=[],pending=null,clock=0,generation=0,disposed=false,options=null;
 function close(){generation++;for(const c of clients)c.dispose();clients=[];frames=[];pending=null;options=null;}
 function fail(message){close();onError(message);}
 function accept(index,data,session){
  if(session!==generation||!pending||!pending.remaining.has(index))return;
  frames[index]=data.snapshot;
  pending.completed=Math.max(pending.completed,data.completed);
  pending.remaining.delete(index);
  if(pending.remaining.size)return;
  const p=pending;pending=null;
  try{
   clock+=p.completed;
   const snapshot=mergeRegionalSnapshots(frames,clock),elapsed=now()-p.sent;
   onFrame({kind:'frame',generation:session,completed:p.completed,workMs:elapsed,snapshot},elapsed);
  }catch(error){fail(String(error?.message||error));}
 }
 function dispatch(kind,ids,send){
  if(disposed||pending||!clients.length||!ids.length)return false;
  const session=generation;
  pending={kind,remaining:new Set(ids),completed:0,sent:now()};
  try{
   for(const i of ids){
    if(session!==generation)return false;
    if(!send(clients[i],i)){fail('Regional worker rejected '+kind);return false;}
   }
   return session===generation;
  }catch(error){fail(String(error?.message||error));return false;}
 }
 function start(config){
  if(disposed)return false;
  close();clock=0;
  if(!['distributed','frontier'].includes(config.layout)||!Number.isInteger(config.count)||config.count<12||config.count>1200){onError('Parallel execution requires a regional layout and 12–1200 fighters.');return false;}
  options={...config};const total=Math.min(workers,Math.ceil(config.count/12)),session=generation;
  try{
   for(let i=0;i<total;i++)clients.push(makeClient({onFrame:data=>accept(i,data,session),onError:message=>{if(session===generation)fail(message);}}));
   return dispatch('start',clients.map((_,i)=>i),(c,i)=>c.start({...options,shard:{index:i,total}}));
  }catch(error){fail(String(error?.message||error));return false;}
 }
 function advance(steps){
  if(!Number.isInteger(steps)||steps<1||steps>6||pending||!clients.length)return false;
  // Dormant and finished shards need no messages. Keep their private frames
  // until activation; world clock advances by the maximum completed steps.
  const ids=frames.flatMap((f,i)=>f.activeRegions>0?[i]:[]);
  return dispatch('advance',ids,c=>c.advance(steps));
 }
 function activate(region){
  if(!Number.isInteger(region)||pending||!clients.length)return false;
  const i=region%clients.length;
  if(i<0||!frames[i]?.regions.some(r=>r.id===region&&r.status==='dormant'))return false;
  return dispatch('activate',[i],c=>c.activate(region));
 }
 return {start,advance,activate,get busy(){return !!pending;},dispose(){disposed=true;close();}};
}
