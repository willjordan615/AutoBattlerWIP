// Offline 10 Hz stress test. Replay the opening fight to keep pressure high.
// node scripts/extraction-sustained.js [squads] [posts] [blocks] [ticks] [epoch]
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {movementWorker} from '../server/extraction-movement.js';
import {encounters} from '../server/extraction-encounters.js';
import {snapshotBatch} from '../server/extraction-stream.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';

const [squads=20,posts=2,blocks=3,ticks=60,epoch=129]=process.argv.slice(2).map(Number);
const seed=createWorld(epoch),sites=seed.world.sites.filter(s=>s.kind==='start');
if(![squads,posts,blocks,ticks,epoch].every(n=>Number.isSafeInteger(n)&&n>0)||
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
const regional=process.env.EXTRACTION_REGIONAL_WORKER==='1';
const now=()=>performance.now();
for(let block=0;block<blocks;block++){
 const {run}=restoreWorld(initial),movement=movementWorker(run),pool=regional?encounters(run):null;
 const sim=[],total=[],frames=[];
 let dead=[],events=[],seq=0,last=0,bytes=0,commits=0,recovered=0,timeouts=0;
 try{
  movement.run(()=>{});
  for(let j=0;j<500&&!movement.ready;j++)await delay(10);
  if(!movement.ready)throw Error('Movement worker unavailable');
  for(let i=1;i<=ticks+10;i++){
   const start=now();
   dead.push(...movement.run(()=>advance(run,i/10,.1,pool?.combat)));
   for(const e of run.state.visualEvents)events.push({...e,eventSeq:++seq});
   const end=now();
   if(Math.floor(i*4/5)>last){
    last=Math.floor(i*4/5);
    const batch=snapshotBatch(run,events,dead);
    for(const key of keys){
     const text=batch(run.parties.get(key),i%10===0);
     if(i>10)bytes+=Buffer.byteLength(text);
    }
    dead=[];events=[];
    if(i>10)frames.push(now()-end);
   }
   if(i>10){sim.push(end-start);total.push(now()-start);}
   if(pool&&i===1&&posts>1)for(let j=0;j<200&&!pool.ready;j++)await delay(10);
   if(pool&&i===10){commits=pool.commits;recovered=pool.recovered;timeouts=pool.timeouts;}
  }
  const stats=a=>{
   const sorted=a.slice().sort((a,b)=>a-b);
   return {mean:a.reduce((n,t)=>n+t,0)/a.length,p95:sorted[Math.ceil(.95*a.length)-1],max:sorted.at(-1),late:a.filter(t=>t>100).length};
  };
  console.log(JSON.stringify({squads,posts,epoch,block,ticks,regional,commits:pool?.commits-commits||0,timeouts:pool?.timeouts-timeouts||0,recovered:pool?.recovered-recovered||0,
   alive:keys.reduce((n,k)=>n+run.parties.get(k).team.filter(u=>u.hp>0).length,0),
   sim:stats(sim),total:stats(total),frames:stats(frames),bytes,ready:movement.ready},
   (_,v)=>typeof v==='number'?Math.round(v*10)/10:v));
 }finally{movement.close();pool?.close();}
}
