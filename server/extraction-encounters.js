import {Worker,MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import {tickWithActions} from '../src/engine/loop.js?v=engine-360-r16';
import {split,snapshot} from './encounter-partition.js';
import {decide} from './encounter-actions.js';
import {stage} from './encounter-commit.js';

const spawn=(workerData,port)=>new Worker(new URL('./encounter-worker.js',import.meta.url),{workerData,transferList:[port]});
// Only effects whose action-phase writes are carried by the staged result.
// Casts, zones, follow-through and global standings need additional state.
const modifiers=new Set([
 'coordinated','speed','rate','range','hp','damage','defense','projectiles','piercing','area',
 'knockback','taunt','sunder','precision','expose','disruption','momentum','chain',
 'burning','restless','velocity','rally','resonance','fortify','siphon','steadfast',
 'patience','resolve','ricochet','dash','dodge','backstep','disengage'
]);
const passives=new Set(['coordinated','dash','dodge','backstep','anchor','repulsion','regen','bulwark','haste','focus','retaliation','aegis','inspiration']);
function compatible({chassis:c}){
 const w=c.weights;
 return !(w.matchElimination||w.roundElimination||w.underdog)&&
  c.passives.every(k=>passives.has(k))&&Object.entries(c.mods).every(([k,v])=>!v||modifiers.has(k));
}
function supported(s,dt){
 return dt<=.101&&s.units.length>=24&&s.units.length<=256&&s.workloadPolicy?.mode==='balanced'&&
 !s.combatLog&&!s.moduleTelemetry&&!s.decisionAudit&&!s.diagnostics&&
 s.units.every(compatible);
}
export function encounters(world,start=spawn){
 const {arena,epoch}=world,signal=new Int32Array(new SharedArrayBuffer(8));
 let worker,port,id=0,ready=false,closed=false,timer,pending=false;
 let commits=0,misses=0,timeouts=0,rejected=0,retryTick=0;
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
  if(closed)return;
  // Never reuse a late reply. While the old job drains, stay local.
  if(pending){
   if(Atomics.load(signal,0)!==id)return;
   clearTimeout(timer);
   const stale=receiveMessageOnPort(port)?.message;
   if(stale?.id!==id||stale.error){close();return;}
   pending=false;
  }
  if(s.tick<retryTick||s!==world.state||s.arena!==arena||epoch!==world.epoch||!supported(s,dt))return;
  const sides=split(s);
  if(!sides)return;
  if(!worker)launch();
  if(!ready)return;
  if(id===2147483647){close();return;}
  // Keep the heavier side on this thread to reduce waits and full replays.
  const [localIds,remoteIds]=sides;
  const deadline=performance.now()+85;
  let commit,remote;
  try{
   Atomics.store(signal,1,0);
   worker.postMessage({id:++id,job:snapshot(world,remoteIds,dt)});
   const local=decide(structuredClone(snapshot(world,localIds,dt)),arena);
   // A slow local side can exhaust the deadline even when the other
   // side is close to returning. Grant one bounded extension only after
   // the worker reaches the middle actor. Keep total blocking <= 40 ms.
   const limit=performance.now()+40;
   Atomics.wait(signal,0,id-1,Math.max(0,Math.min(limit,deadline)-performance.now()));
   if(Atomics.load(signal,0)!==id&&Atomics.load(signal,1)){
    Atomics.wait(signal,0,id-1,Math.max(0,Math.min(limit,deadline+35,performance.now()+20)-performance.now()));
   }
   if(Atomics.load(signal,0)!==id){
    pending=true;timeouts++;
    // Cold workers can miss several deadlines while compiling the AI.
    // Back off on repeated misses. A hung worker still has a hard stop.
    if(++misses>=3)retryTick=s.tick+Math.min(60,5*2**Math.min(4,misses-3));
    timer=setTimeout(close,1000);
    // The local result is still isolated and valid. Recompute only the
    // missing side from the same untouched world, then validate both.
    remote=decide(structuredClone(snapshot(world,remoteIds,dt)),arena);
   }else{
    misses=0;
    const reply=receiveMessageOnPort(port)?.message;
    if(reply?.id!==id||Atomics.load(signal,0)!==id||reply.error){close();return;}
    remote=reply.result;
   }
   commit=stage(s,[remote,local]);
  }catch{close();return;}
  if(commit){if(!pending)commits++;return commit();}
  rejected++;
 }
 return {world,close,get timeouts(){return timeouts;},get rejected(){return rejected;},get ready(){return ready;},get commits(){return commits;},
  combat:(s,dt)=>tickWithActions(s,dt,actions)};
}
