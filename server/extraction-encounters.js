import {Worker,MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import {tickWithActions} from '../src/engine/loop.js?v=engine-360-r16';
import {split,snapshot} from './encounter-partition.js';
import {decide} from './encounter-actions.js';
import {stage} from './encounter-commit.js';

const spawn=(workerData,port)=>new Worker(new URL('./encounter-worker.js',import.meta.url),{workerData,transferList:[port]});
const basic=new Set(['speed','rate','range','hp','damage','defense']);
function supported(s,dt){
 return dt<=.101&&s.units.length>=24&&s.units.length<=256&&s.workloadPolicy?.mode==='balanced'&&
 !s.combatLog&&!s.moduleTelemetry&&!s.decisionAudit&&!s.diagnostics&&
 s.units.every(u=>!u.chassis.passives.length&&Object.entries(u.chassis.mods).every(([k,v])=>!v||basic.has(k)));
}
export function encounters(world,start=spawn){
 const {arena,epoch}=world,signal=new Int32Array(new SharedArrayBuffer(4));
 let worker,port,id=0,ready=false,closed=false,timer,commits=0,pending=false,misses=0;
 function close(){
  if(closed)return;
  closed=true;ready=false;clearTimeout(timer);port?.close();
  worker?.terminate().catch(()=>{});
 }
 function launch(){
  const {port1,port2}=new MessageChannel();
  port=port1;
  try{
   worker=start({arena,port:port2,signal},port2);
   worker.once('error',close);worker.once('exit',close);
   timer=setTimeout(close,10000);
   worker.once('message',msg=>{
    clearTimeout(timer);
    if(!closed&&msg==='ready')ready=true;
    else close();
   });
  }catch{port2.close();close();}
 }
 function actions(s,dt){
  if(closed||s!==world.state||s.arena!==arena||epoch!==world.epoch||!supported(s,dt))return;
  const sides=split(s);
  if(!sides)return;
  if(!worker)launch();
  if(!ready)return;
  // Never reuse a late reply. While the old job drains, stay local.
  if(pending){
   if(Atomics.load(signal,0)!==id)return;
   clearTimeout(timer);
   const stale=receiveMessageOnPort(port)?.message;
   if(stale?.id!==id||stale.error){close();return;}
   pending=false;
  }
  if(id===2147483647){close();return;}
  let commit;
  try{
   worker.postMessage({id:++id,job:snapshot(world,sides[0],dt)});
   const local=decide(structuredClone(snapshot(world,sides[1],dt)),arena);
   Atomics.wait(signal,0,id-1,40);
   if(Atomics.load(signal,0)!==id){
    pending=true;
    if(++misses>=3)close();
    else timer=setTimeout(close,1000);
    return;
   }
   misses=0;
   const reply=receiveMessageOnPort(port)?.message;
   if(reply?.id!==id||Atomics.load(signal,0)!==id||reply.error){close();return;}
   commit=stage(s,[reply.result,local]);
  }catch{close();return;}
  if(commit){commits++;return commit();}
 }
 return {world,close,get ready(){return ready;},get commits(){return commits;},
  combat:(s,dt)=>tickWithActions(s,dt,actions)};
}
