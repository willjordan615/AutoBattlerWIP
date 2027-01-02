import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import {setTimeout as delay} from 'node:timers/promises';
import {movementWorker} from '../../server/extraction-movement.js';
import {createWorld,join,advance} from '../../server/extraction-world.js';
import {command} from '../../server/extraction-party.js';
import {captureWorld} from '../../server/extraction-checkpoint.js';
import {extractionRate} from '../../server/extraction-rate.js';
import {snapshot} from '../../server/extraction-stream.js';
import {enableIndexedLines} from '../../src/engine/indexed-lines.js?v=engine-360-r16';
import {equivalent} from '../../tests/movement-checkpoint.js';
import {fieldPool} from './field-pool.js';

const epoch=Number(process.argv[2]??128),steps=Number(process.argv[3]??100);
const layout=process.argv[4]??'fight',reverse=process.argv[5]==='reverse';
assert.ok(Number.isSafeInteger(epoch)&&epoch>=0&&Number.isInteger(steps)&&steps>=10&&steps<=300);
assert.ok(['fight','spread','volley'].includes(layout));
// Optional independent control without any experimental imports or branches.
const current={createWorld,join,advance,command,captureWorld,snapshot,movementWorker};
const refDir=process.env.FIELD_REFERENCE;
const baseline=refDir?Object.assign({},...await Promise.all(
 ['world','party','checkpoint','stream','movement'].map(name=>
  import(pathToFileURL(resolve(refDir,'server/extraction-'+name+'.js'))))
)):current;
const modes=refDir?['18F','grid']:['18F','helper','grid','grid+helper'];
if(reverse)modes.reverse();
const rate={...extractionRate(),hz:10,limit:10};
const runs=[];
function setup(mode){
 const api=mode==='18F'?baseline:current;
 // Cross the first event activation window during the travel and volley trials.
 const start=layout==='fight'?0:19;
 const world=api.createWorld(epoch,start),sites=world.world.sites.filter(s=>s.kind==='start');
 const parties=[];
 for(let i=0;i<20;i++){
  const n=layout==='spread'?i%sites.length:0;
  const types=layout==='volley'?Array(3).fill('ranged'):undefined;
  const party=api.join(world,String(i),{goal:sites[n].id,types});
  api.command(party,layout==='spread'?{action:'Rally',goal:sites[(n+1)%sites.length].id}:{action:'Default',value:'Hostile'});
  parties.push(party);
 }
 const indexed=mode.startsWith('grid');
 if(indexed)assert.ok(enableIndexedLines(world.arena));
 const movement=api.movementWorker(world,indexed?workerData=>new Worker(new URL('./indexed-movement.js',import.meta.url),{workerData}):undefined);
 return {api,mode,indexed,world,start,parties,movement,sim:[],frames:[],total:[],dead:[],events:[],seq:0};
}
const mean=a=>+(a.reduce((s,t)=>s+t,0)/a.length).toFixed(2);
async function step(r,i){
 const {world,start,parties,movement,pool}=r;
 const t=performance.now();
 const run=()=>movement.run(()=>r.api.advance(world,start+i/10,.1));
 r.dead.push(...((pool?pool.advance(.1,run):run())??[]));
 for(const e of world.state.visualEvents)r.events.push({...e,eventSeq:++r.seq});
 const middle=performance.now();
 r.sent=null;
 // Eight view updates per second at a fixed 10 Hz, one inventory per second.
 if(i%5!==4){
  const inventory=i%10===1;
  r.sent=pool?await pool.frames(parties,r.events,r.dead,inventory):
   parties.map(p=>JSON.stringify(r.api.snapshot(world,p,r.events,r.dead,inventory)));
  r.dead=[];r.events=[];
 }
 const end=performance.now();
 r.sim.push(middle-t);
 if(r.sent)r.frames.push(end-middle);
 r.total.push(end-t);
 if(!movement.ready){
  r.fallbackAt??=i;
  process.exitCode=1;
 }
}
try{
 for(const mode of modes){
  const r=setup(mode);
  runs.push(r);
  r.movement.run(()=>{});
  if(mode.includes('helper'))r.pool=await fieldPool(r.world,r.indexed);
  for(let n=0;n<500&&!r.movement.ready;n++)await delay(10);
  assert.ok(r.movement.ready);
 }
 const base=runs.find(r=>r.mode==='18F');
 let delivered=0,damage=0,events=0;
 for(let i=1;i<=steps;i++){
  for(let j=0;j<runs.length;j++)await step(runs[(i+j)%runs.length],i);
  const saved=r=>r.api.captureWorld(r.world,rate,'field',r.seq);
  const control=saved(base);
  events+=base.world.state.visualEvents.length;
  damage+=base.world.state.visualEvents.filter(e=>e.kind==='damage').length;
  delivered+=base.sent?.length??0;
  for(const r of runs)if(r!==base){
   const label=r.mode+' at step '+i;
   assert.ok(equivalent(control,saved(r)), 'Checkpoint mismatch '+label);
   assert.deepEqual(r.dead.map(u=>u.id),base.dead.map(u=>u.id),label);
   assert.ok(r.sent===null?base.sent===null:r.sent.length===base.sent.length&&r.sent.every((v,k)=>v===base.sent[k]),'Frame mismatch '+label);
  }
 }
 console.log(JSON.stringify({epoch,steps,layout,reverse,independent:!!refDir,delivered,events,damage}));
 for(const {mode,movement,pool,total,sim,frames,fallbackAt} of runs){
  total.sort((a,b)=>a-b);
  console.log(JSON.stringify({mode,sim:mean(sim),send:mean(frames),mean:mean(total),
   p95:+total[Math.ceil(.95*steps)-1].toFixed(2),late:total.filter(t=>t>100).length,
   fallbackAt,sweeps:movement.sweeps,...pool?.metrics}));
 }
}finally{
 await Promise.all(runs.map(r=>{r.movement.close();return r.pool?.close();}));
}
