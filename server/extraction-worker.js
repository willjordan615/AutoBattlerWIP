import {encounters,regionalEnabled} from './extraction-encounters.js';
import {movementWorker} from './extraction-movement.js';
import {captureWorld,restoreWorld,checkpointInterval} from './extraction-checkpoint.js';
import {randomUUID} from 'node:crypto';
import {finishRun} from './extraction-exit.js';
import {refreshStock,restoreStock,stockCheckpoint} from './extraction-stock.js';
import {parentPort,workerData} from 'node:worker_threads';
import {extractionRate,pump,observeRate} from './extraction-rate.js';
import {rotation,lifetime,createWorld,advance,join,leave} from './extraction-world.js';
import {snapshot,snapshotBatch} from './extraction-stream.js';
import {command} from './extraction-party.js';

const clients=new Set();
let boot=randomUUID(),effects=[],lastCheckpoint=0,stopped=false;
function publish(key,p){
 if(p.rival||p.published===p.risk.revision)return;
 p.published=p.risk.revision;
 effects.push({key,award:{receipt:boot+'/'+p.runId,secured:p.risk.secured,result:p.result}});
}
function end(key,p,reason){
 if(!p||p.done)return;
 finishRun(p,reason);publish(key,p);
}
function depart(key,reason){end(key,run.parties.get(key),reason);leave(run,key);}
let dirty=false;
let regional,movement,rate,run,previous=Date.now(),lastSend=0,dead=[],events=[],eventSeq=0;
function bindStock(){
 const changed=()=>{dirty=true;};
 run.stock.onChange=changed;
 for(const p of run.parties.values())p.bag.onChange=changed;
}
function save(force=false,shutdown=false){
 if(!run||!force&&!dirty&&!effects.length&&(!hasActiveRun()||Date.now()-lastCheckpoint<checkpointInterval))return;
 const worldCheckpoint=captureWorld(run,rate,boot,eventSeq);
 parentPort.postMessage({worldCheckpoint,depletion:stockCheckpoint(run),effects,shutdown});
 effects=[];dirty=false;lastCheckpoint=Date.now();
}
function clock(now){
 const epoch=rotation(now),seconds=now/1000-epoch*lifetime;
 if(run?.epoch!==epoch){
  if(run)for(const [key,p] of run.parties)end(key,p,'rotation');
  rate=extractionRate();run=createWorld(epoch,seconds);idleAt=0;dirty=true;
  restoreStock(run,workerData?.stock);
  bindStock();
  dead=[];events=[];
 }
 if(movement?.world!==run&&process.env.EXTRACTION_MOVEMENT_WORKER!=="0"){
  movement?.close();movement=movementWorker(run);
 }
 if(regional?.world!==run&&regionalEnabled()){
  regional?.close();regional=encounters(run);
 }
 run.clock=seconds;
 refreshStock(run);
}
function send(key,full=true,batch){
 const p=run.parties.get(key);
 const inventory=full||!!p?.done;
 const text=batch?batch(p,inventory):JSON.stringify(snapshot(run,p,events,dead,inventory));
 const posts=p?undefined:run.world.sites.filter(s=>s.kind==='start').map(s=>s.id);
 parentPort.postMessage({key,text,posts,playing:!!p&&!p.done});
}
parentPort.on('message',({key,kind,cmd,deployment})=>{
 if(stopped)return;
 clock(Date.now());
 if(kind==='shutdown'){stopped=true;regional?.close();movement?.close();save(true,true);return;}
 save();
 if(kind==='disconnect'){
  clients.delete(key);
  // A transport closing never abandons an admitted party.
  return;
 }
 if(kind==='connect'){
  clients.add(key);send(key);return;
 }
 let admitted=false;
 if(deployment&&(!clients.has(key)||deployment.epoch!==run.epoch||run.parties.has(key))){
  parentPort.postMessage({key,rejected:deployment.ticket});
  if(clients.has(key))send(key);
  return;
 }
 if(!clients.has(key))return;
 try{
  if(cmd.epoch!==run.epoch)return send(key);
  if(cmd.action==='Join'){
   if(!deployment)throw Error('Choose an available squad.');
   const p=join(run,key,cmd,null,deployment);
   p.published=0;admitted=true;
   effects.push({key,clear:true,accepted:deployment.ticket});
  }else if(cmd.action==='Reset'){
   if(run.parties.get(key)?.done||!run.parties.has(key))effects.push({key,clear:true});
   depart(key,'abandoned');
  }
  else if(run.parties.has(key)){
   const p=run.parties.get(key);
   if(cmd.action!=='Activity'||cmd.runId===p.runId)command(p,cmd,run.clock);
  }
 }catch(error){
  if(deployment&&!admitted)parentPort.postMessage({key,rejected:deployment.ticket});
  parentPort.postMessage({key,text:JSON.stringify({error:error.message})});
  return;
 }
 save();
 if(cmd.action!=='Activity')send(key);
});
let inventoryAt=0,idleAt=0;
if(workerData?.world){({run,rate,boot,eventSeq}=restoreWorld(workerData.world));bindStock();clock(Date.now());save(true);}
function hasActiveRun(){
 if(run)for(const p of run.parties.values())if(!p.done&&!p.rival)return true;
 return false;
}
setInterval(()=>{
 const started=performance.now(),now=Date.now(),elapsed=Math.max(0,now-previous);
 let simulated=0;
 // The world stays alive for offline human parties, not just viewers.
 // Stop ticking only once nobody is watching and all human runs are settled.
 if(stopped||!clients.size&&!hasActiveRun()){previous=now;return;}
 clock(now);
 const playing=hasActiveRun();
 if(playing){
  simulated=pump(rate,run.state,elapsed,dt=>{
   const step=()=>advance(run,run.clock,dt,regional?.combat);
   dead.push(...((movement?movement.run(step):step())||[]));
   for(const event of run.state.visualEvents)events.push({...event,eventSeq:++eventSeq});
   for(const [key,p] of run.parties)publish(key,p);
  });
 }else{
  rate=extractionRate();
  run.state.time=run.clock;
  if(run.state.units.length||run.state.projectiles.length)advance(run,run.clock);
 }
 save();
 previous=now;
 if(now-lastSend>=125){
  let batch;
  for(const key of clients){
   const p=run.parties.get(key);
   if(!p||p.done){if(now-idleAt<2000&&(!p||p.notified))continue;}
   if(clients.size>1)batch??=snapshotBatch(run,events,dead);
   send(key,now-inventoryAt>=1000,batch);
   if(p?.done)p.notified=true;
  }
  if(now-inventoryAt>=1000)inventoryAt=now;
  if(now-idleAt>=2000)idleAt=now;
  lastSend=now;dead=[];events=[];
 }
 if(playing)observeRate(rate,elapsed,performance.now()-started,simulated);
},16);
