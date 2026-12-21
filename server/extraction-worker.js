import {parentPort} from 'node:worker_threads';
import {STEP} from '../src/simulation.js';
import {rotation,lifetime,createWorld,advance,join,leave} from './extraction-world.js';
import {snapshot} from './extraction-stream.js';
import {command} from './extraction-party.js';

const clients=new Set(),expires=new Map();
let run,previous=Date.now(),bank=0,lastSend=0,dead=[],events=[];
function clock(now){
 const epoch=rotation(now),seconds=now/1000-epoch*lifetime;
 if(run?.epoch!==epoch){
  run=createWorld(epoch,seconds);idleAt=0;
  dead=[];events=[];expires.clear();bank=0;
 }
 run.clock=seconds;
}
function send(key,full=true){
 const p=run.parties.get(key);
 const data=snapshot(run,p,events,dead,full||!!p?.done);
 parentPort.postMessage({key,text:JSON.stringify(data)});
}
parentPort.on('message',({key,kind,cmd})=>{
 clock(Date.now());
 if(kind==='disconnect'){
  clients.delete(key);
  if(run.parties.has(key))expires.set(key,Date.now()+20000);
  return;
 }
 if(kind==='connect'){
  clients.add(key);expires.delete(key);send(key);return;
 }
 if(!clients.has(key))return;
 try{
  if(cmd.epoch!==run.epoch)return send(key);
  if(cmd.action==='Join')join(run,key,cmd);
  else if(cmd.action==='Reset')leave(run,key);
  else if(run.parties.has(key))command(run.parties.get(key),cmd);
  send(key);
 }catch(error){
  parentPort.postMessage({key,text:JSON.stringify({error:error.message})});
 }
});
let inventoryAt=0,idleAt=0;
setInterval(()=>{
 const now=Date.now();
 if(!clients.size&&!expires.size){previous=now;return;}
 clock(now);
 for(const [key,end] of expires)if(now>=end){leave(run,key);expires.delete(key);}
 const playing=[...run.parties.values()].some(p=>!p.done);
 if(playing){
  bank=Math.min(.18,bank+(now-previous)/1000);
  while(bank>=STEP){
   bank-=STEP;
   dead.push(...(advance(run,run.clock)||[]));
   events.push(...run.state.visualEvents);
  }
 }else{
  run.state.time=run.clock;
  if(run.state.units.length||run.state.projectiles.length)advance(run,run.clock);
 }
 previous=now;
 if(now-lastSend<125)return;
 for(const key of clients){
  const p=run.parties.get(key);
  if(!p||p.done){if(now-idleAt<2000&&(!p||p.notified))continue;}
  send(key,now-inventoryAt>=1000);
  if(p?.done)p.notified=true;
 }
 if(now-inventoryAt>=1000)inventoryAt=now;
 if(now-idleAt>=2000)idleAt=now;
 lastSend=now;dead=[];events=[];
},16);
