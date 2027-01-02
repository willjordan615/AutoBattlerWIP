import {Worker} from 'node:worker_threads';
import {perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';
import {terrainTeamworkEnabled} from '../src/engine/terrain-decisions.js?v=engine-360-r16';

// Rebuild from the stationary intent snapshot. A report is a chain of
// observer-to-ally and ally-to-enemy edges. Keep both inside one component.
// Square bounds can over-merge, but never drop a circular sight contact.
export function regions({units,exploration}){
 const groups=[],seen=new Set();
 const ranges=units.map(u=>Math.max(150,u.awarenessDistance??exploration.awarenessDistance??200));
 if(!ranges.every(Number.isFinite)||units.some(u=>!Number.isFinite(u.x)||!Number.isFinite(u.y)))return [];
 for(let i=0;i<units.length;i++){
  if(seen.has(i)||units[i].hp<=0)continue;
  const group=[i];seen.add(i);
  for(const j of group){
   const a=units[j];
   for(let k=0;k<units.length;k++){
    const b=units[k];
    if(seen.has(k)||b.hp<=0)continue;
    const reach=Math.max(ranges[j],ranges[k]);
    if(Math.abs(a.x-b.x)<=reach&&Math.abs(a.y-b.y)<=reach){
     seen.add(k);group.push(k);
    }
   }
  }
  groups.push(group.sort((a,b)=>a-b));
 }
 return groups.sort((a,b)=>b.length-a.length);
}

const limit=256;
const spawn=workerData=>new Worker(new URL('./region-worker.js',import.meta.url),{workerData});
export function regionWorker(world,start=spawn){
 const {arena,epoch,state}=world;
 const signal=new Int32Array(new SharedArrayBuffer(4));
 const output=new Uint8Array(new SharedArrayBuffer(limit*limit));
 let worker,ready=false,closed=false,jobs=0,completed=0,timer;
 function close(){
  if(closed)return;
  closed=true;ready=false;clearTimeout(timer);
  worker?.terminate().catch(()=>{});
 }
 function launch(){
  try{
   worker=start({arena,signal,output,limit});
   worker.once('error',close);worker.once('exit',close);
   timer=setTimeout(close,10000);
   worker.once('message',msg=>{
    clearTimeout(timer);
    if(msg==='ready'&&!closed)ready=true;
    else close();
   });
  }catch{close();}
 }
 function intent(s,index){
  const {units,exploration:x,time}=s;
  if(!ready||s!==state||s.arena!==arena||world.epoch!==epoch||units.length>limit||units.length<24)return;
  const groups=regions(s);
  if(groups.length<2||groups[1].length<6)return;
  const local=[],remote=[];
  let a=0,b=0;
  for(const g of groups){
   if(a<=b){local.push(...g);a+=g.length*g.length;}
   else{remote.push(g);b+=g.length*g.length;}
  }
  // Resolve live diplomacy, retaliation and leash rules on authority.
  // No worker receives mutable parties, RNG, or references to live units.
  const rows=remote.map(g=>g.map(i=>{
   const u=units[i],{x:px,y,owner,hp,stasisUntil,awarenessDistance}=u;
   const allowed=g.map(j=>{
    const e=units[j];
    return e.owner!==owner&&!(e.stasisUntil>time)&&x.canAttack(u,e)&&x.mayPursue(u,e,time);
   });
   return {i,x:px,y,owner,hp,stasisUntil,awarenessDistance,allowed};
  }));
  if(jobs===2147483647){close();return;}
  const id=++jobs;
  try{worker.postMessage({id,rows,time,range:x.awarenessDistance,teamwork:terrainTeamworkEnabled(s)});}
  catch{close();return;}
  const result=new Map();
  for(const i of local)result.set(units[i],perceivedOpponents(s,units[i],index));
  // Publish only complete generations. Retire stalled buffers forever and
  // let the normal intent loop fill missing rows before each decision.
  Atomics.wait(signal,0,id-1,25);
  if(Atomics.load(signal,0)!==id){close();return result;}
  completed++;
  for(const g of remote)for(const i of g){
   const opponents=[];
   for(const j of g)if(output[i*limit+j])opponents.push(units[j]);
   result.set(units[i],opponents);
  }
  return result;
 }
 return {close,get ready(){return ready;},get completed(){return completed;},run(fn){
  if(!closed&&!worker&&state.units.length>=24&&state.units.length<=limit)launch();
  if(!ready||state.exploration.regionalIntent)return fn();
  state.exploration.regionalIntent=intent;
  try{return fn();}finally{delete state.exploration.regionalIntent;}
 }};
}
