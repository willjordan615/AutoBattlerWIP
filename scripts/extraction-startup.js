// Offline restored-world probe. Includes JSON encoding, excludes persistence and transport.
// Budget stops catch-up between steps. Defer runs locally before worker launch.
// Zero for both selects production scheduling. Timings in ms. Counts include complete turns.
// Run each policy in a fresh process so the second arm cannot reuse JIT work.
// node scripts/extraction-startup.js [epoch] [posts] [budgetMs] [ticks] [deferMs]
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {movementWorker} from '../server/extraction-movement.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate,pump,observeRate} from '../server/extraction-rate.js';
import {snapshot} from '../server/extraction-stream.js';

const [epoch=129,posts=2,budget=0,ticks=60,defer=0]=process.argv.slice(2).map(Number);
const seed=createWorld(epoch),sites=seed.world.sites.filter(s=>s.kind==='start');
if(![epoch,posts,budget,ticks,defer].every(Number.isSafeInteger)||posts<1||posts>sites.length||ticks<1||budget<0||defer<0)
 throw Error('Expected integer epoch, available post count, nonnegative budget and positive ticks');
const keys=Array.from({length:20},(_,i)=>String(i));
for(const [i,key] of keys.entries()){
 command(join(seed,key,{goal:sites[i%posts].id}),{action:'Default',value:'Hostile'});
}
for(const {chassis:c} of seed.state.units){
 c.passives=c.type==='ranged'?['coordinated','dodge']:c.type==='rogue'?['dash','backstep']:['anchor','repulsion'];
 if(c.type!=='bruiser')for(const key of c.passives)c.mods[key]=1;
}
const {run,rate}=restoreWorld(captureWorld(seed,extractionRate(),'startup'));
const movement=movementWorker(run),now=()=>performance.now();
let previous=now(),origin=previous,lastSend=0,inventory=0,dead=[],events=[],seq=0;
const steps=[],turns=[],frames=[];
let dropped=0,bytes=0;
try{
 while(steps.length<ticks){
  await delay(Math.max(1,16-(now()-previous)));
  const start=now(),elapsed=start-previous,clock=(start-origin)/1000;
  previous=start;
  const before=steps.length;
  const simulated=pump(rate,run.state,elapsed,dt=>{
   const t=now();
   const step=()=>advance(run,clock,dt);
   dead.push(...(start-origin<defer?step():movement.run(step)));
   steps.push(now()-t);
   for(const e of run.state.visualEvents)events.push({...e,eventSeq:++seq});
  },budget?()=>now()-start>=budget:undefined);
  dropped+=elapsed-simulated;
  if(start-origin-lastSend>=125){
   const t=now(),full=start-origin-inventory>=1000;
   for(const key of keys)bytes+=Buffer.byteLength(JSON.stringify(snapshot(run,run.parties.get(key),events,dead,full)));
   frames.push(now()-t);
   if(full)inventory=start-origin;
   lastSend=start-origin;dead=[];events=[];
  }
  const work=now()-start;
  observeRate(rate,elapsed,work,simulated);
  if(steps.length>before)turns.push({work,count:steps.length-before});
 }
 const stats=a=>{
  const sorted=a.slice().sort((x,y)=>x-y);
  return {n:a.length,p95:sorted[Math.ceil(.95*a.length)-1],max:sorted.at(-1),late:a.filter(x=>x>100).length};
 };
 console.log(JSON.stringify({epoch,posts,budget,defer,first:steps[0],steps:stats(steps),turns:stats(turns.map(t=>t.work)),
  burst:Math.max(...turns.map(t=>t.count)),frames:stats(frames),bytes,dropped,elapsed:now()-origin,hz:rate.hz,ready:movement.ready},
  (_,v)=>typeof v==='number'?Math.round(v*10)/10:v));
}finally{movement.close();}
