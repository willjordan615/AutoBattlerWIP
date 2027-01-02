import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {movementWorker} from '../server/extraction-movement.js';
import {encounters,regionalEnabled} from '../server/extraction-encounters.js';
import {snapshotBatch} from '../server/extraction-stream.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';

import {tick} from '../src/simulation.js?v=engine-360-r16';
import {readFileSync} from 'node:fs';
import {PerformanceObserver} from 'node:perf_hooks';
const gc=[];
const observer=new PerformanceObserver(list=>gc.push(...list.getEntries()));
observer.observe({entryTypes:['gc']});
function throttle(){
 try{return Number(readFileSync('/sys/fs/cgroup/cpu.stat','utf8').match(/throttled_usec (\d+)/)[1])/1000;}
 catch{return NaN;}
}
const thread=()=>{const c=process.threadCpuUsage?.();return c?(c.user+c.system)/1000:NaN;};
import {availableParallelism} from 'node:os';
const now=()=>performance.now(),epoch=129;
if(process.env.RAILWAY_ENVIRONMENT_ID!=='01a99b77-830c-4c02-8957-6b8336dbbd60')throw Error('Staging only');
console.log('U18 start',process.version,availableParallelism());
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
 const rows=[];
 let before,after;
 function combat(s,dt){
  before=now();
  (pool?.combat??tick)(s,dt);
  after=now();
 }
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
   const base=throttle(),cpuStart=process.cpuUsage(),main=thread(),miss=workers.timeouts,hit=workers.commits;
   const start=now();
   dead.push(...movement.run(()=>advance(run,i/hz,1/hz,combat)));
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
    
   }
   if(i>hz){
    const stop=now(),used=process.cpuUsage(cpuStart);
    rows.push({start,stop,i,ms:stop-start,combat:after-before,world:end-after+before-start,frame:stop-end,
     thread:thread()-main,cpu:(used.user+used.system)/1000,throttle:throttle()-base,timeout:workers.timeouts-miss,commit:workers.commits-hit});
   }
   if(pool&&i===1&&posts>1)for(let j=0;j<200&&!pool.ready;j++)await delay(10);
   if(pool&&i===hz){commits=pool.commits;recovered=pool.recovered;timeouts=pool.timeouts;}
  }
  await delay(15);
  const stalls=rows.filter(r=>r.ms>=100);
  for(const r of stalls){
   r.gc=gc.reduce((n,g)=>n+Math.max(0,Math.min(r.stop,g.startTime+g.duration)-Math.max(r.start,g.startTime)),0);
   delete r.start;delete r.stop;
  }
  gc.length=0;
  const samples=rows.map(r=>r.ms);
  console.log('U18 row '+JSON.stringify({squads,posts,regional,hz,block,bytes,samples,stalls},
   (_,v)=>typeof v==='number'?Math.round(v*10)/10:v));
 }finally{current=null;}
}
try{
 await fight(20,2,true,-1);
 for(const [n,hz] of [[20,10],[20,15],[40,10]]){
  for(const [block,on] of [false,true,true,false].entries())await fight(n,2,on,block,hz);
 }
 console.log('U18 complete');
}finally{observer.disconnect();movement.close();workers.close();}
