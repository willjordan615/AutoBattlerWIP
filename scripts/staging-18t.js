import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {movementWorker} from '../server/extraction-movement.js';
import {encounters,regionalEnabled} from '../server/extraction-encounters.js';
import {snapshotBatch} from '../server/extraction-stream.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';

import {availableParallelism} from 'node:os';
const now=()=>performance.now(),epoch=129;
if(process.env.RAILWAY_ENVIRONMENT_ID!=='01a99b77-830c-4c02-8957-6b8336dbbd60')throw Error('Staging only');
console.log('T18B start',process.version,availableParallelism());
let current;
const arena=createWorld(epoch).arena;
const binding={epoch,arena,get state(){return current.state;},get roster(){return current.roster;}};
const movement=movementWorker(binding),workers=encounters(binding);
async function fight(squads,posts,regional,block,hz=10){
 const ticks=hz*5;
const seed=createWorld(epoch),sites=seed.world.sites.filter(s=>s.kind==='start');
if(![squads,posts,ticks,epoch].every(n=>Number.isSafeInteger(n)&&n>0)||
 squads>60||posts>sites.length||posts>squads)throw Error('Invalid stress fixture');
const keys=Array.from({length:squads},(_,i)=>String(i));
// Count earlier groups as NPCs only during admission. All parties have
// human IDs, human commands and normal occupancy before the first tick.
for(const [i,key] of keys.entries()){
 if(i&&i%20===0)for(const p of seed.parties.values())p.rival=true;
 join(seed,key,{goal:sites[i%posts].id,hostility:'Hostile'});
}
for(const p of seed.parties.values())p.rival=null;
for(const {chassis:c} of seed.state.units){
 c.passives=c.type==='ranged'?['coordinated','dodge']:c.type==='rogue'?['dash','backstep']:['anchor','repulsion'];
 if(c.type!=='bruiser')for(const key of c.passives)c.mods[key]=1;
}
const initial=captureWorld(seed,extractionRate(),'stress');
 const {run}=restoreWorld(initial),pool=regional?workers:null;
 current=run;
 run.arena=arena;run.state.arena=arena;
 for(const p of run.parties.values())p.arena=arena;
 const reject=workers.rejected;
 const sim=[],total=[],frames=[];
 let dead=[],events=[],seq=0,last=0,bytes=0,commits=0,recovered=0,timeouts=0;
 try{
  movement.run(()=>{});
  for(let j=0;j<500&&!movement.ready;j++)await delay(10);
  if(!movement.ready)throw Error('Movement worker unavailable');
  let due=0;
  const cpu=process.cpuUsage();
  for(let i=1;i<=ticks+hz;i++){
   if(i===hz+1)due=now();
   if(i>hz&&due>now())await delay(due-now());
   if(i>hz)due+=1000/hz;
   const start=now();
   dead.push(...movement.run(()=>advance(run,i/hz,1/hz,pool?.combat)));
   for(const e of run.state.visualEvents)events.push({...e,eventSeq:++seq});
   const end=now();
   if(Math.floor(i*8/hz)>last){
    last=Math.floor(i*8/hz);
    const batch=snapshotBatch(run,events,dead);
    for(const key of keys){
     const text=batch(run.parties.get(key),i%hz===0);
     if(i>hz)bytes+=Buffer.byteLength(text);
    }
    dead=[];events=[];
    if(i>hz)frames.push(now()-end);
   }
   if(i>hz){sim.push(end-start);total.push(now()-start);}
   if(pool&&i===1&&posts>1)for(let j=0;j<200&&!pool.ready;j++)await delay(10);
   if(pool&&i===hz){commits=pool.commits;recovered=pool.recovered;timeouts=pool.timeouts;}
  }
  const stats=a=>{
   const sorted=a.slice().sort((a,b)=>a-b);
   return {mean:a.reduce((n,t)=>n+t,0)/a.length,p95:sorted[Math.ceil(.95*a.length)-1],max:sorted.at(-1),late:a.filter(t=>t>1000/hz).length};
  };
  console.log("T18B row "+JSON.stringify({hz,rejected:workers.rejected-reject,rss:process.memoryUsage().rss/1048576,cpu:process.cpuUsage(cpu),lag:Math.max(0,now()-due),samples:total,squads,posts,epoch,block,ticks,regional,commits:pool?.commits-commits||0,timeouts:pool?.timeouts-timeouts||0,recovered:pool?.recovered-recovered||0,
   alive:keys.reduce((n,k)=>n+run.parties.get(k).team.filter(u=>u.hp>0).length,0),
   sim:stats(sim),total:stats(total),frames:stats(frames),bytes,ready:movement.ready},
   (_,v)=>typeof v==='number'?Math.round(v*10)/10:v));
 }finally{current=null;}
}

try{
 await fight(40,2,true,-1);
 for(const [n,hz] of [[20,15],[20,10],[40,10],[30,15],[30,10]]){
  for(const [block,on] of [false,true,true,false].entries())await fight(n,2,on,block,hz);
 }
 console.log('T18B complete');
}finally{movement.close();workers.close();}
