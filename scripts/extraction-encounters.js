// Run node scripts/extraction-encounters.js [measured ticks] [epoch].
// Ten warmups. Each shadow starts from the same pre-combat world as 18H.
// Timings include split, clone, IPC and merge, or split plus baseline on fallback.
// Excludes party preparation, settlement, networking and result comparisons.
// Check combat noise in order, other visual cues as a multiset. Does not
// commit worker state, certify full checkpoint parity or exercise custom builds.
import {setTimeout as delay} from 'node:timers/promises';
import {isDeepStrictEqual as equal} from 'node:util';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {movementWorker} from '../server/extraction-movement.js';
import {tick} from '../src/simulation.js?v=engine-360-r16';
import {encounterPool} from './encounter-split.js';

const sorted=events=>events.map(e=>JSON.stringify(e)).sort();
const count=Number(process.argv[2]??60);
for(const posts of [2,5,1]){
 const world=createWorld(Number(process.argv[3]??128)),sites=world.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<20;i++)command(join(world,String(i),{goal:sites[i%posts].id}),{action:'Default',value:'Hostile'});
 const pool=await encounterPool(world),movement=movementWorker(world);
 const baseline=[],parallel=[],errors={},samples=[];
 let jobs=0;
 try{
  movement.run(()=>{});
  for(let i=0;i<500&&!movement.ready;i++)await delay(10);
  if(!movement.ready)throw Error('18F offline');
  for(let i=1;i<=count+10;i++){
   let reference,experiment;
   advance(world,i/10,.1,(s,dt)=>{
    const a=performance.now(),shadow=pool.run(dt),b=performance.now();
    movement.run(()=>tick(s,dt));
    const c=performance.now();
    reference=c-b;experiment=b-a+(shadow?0:reference);
    if(!shadow)return;
    jobs++;
    const actual={...s,events:sorted(s.visualEvents),
     noise:s.visualEvents.filter(e=>e.kind==='attackRelease'||e.kind==='impact'),alerts:new Map([...world.roster].map(([id,p])=>[id,p.alerts]))};
    shadow.events=sorted(shadow.events);
    for(const key of Object.keys(shadow)){
     if(equal(shadow[key],actual[key]))continue;
     errors[key]=(errors[key]??0)+1;
     if(errors[key]===1){
      const u=key==='units'?shadow.units.find((u,j)=>!equal(u,s.units[j])):null;
      const v=u&&s.units.find(v=>u.id===v.id);
      samples.push([i,key,u?.id,u&&Object.keys(u).filter(k=>!equal(u[k],v[k]))]);
     }
    }
   });
   if(i>10){baseline.push(reference);parallel.push(experiment);}
  }
  function stats(xs){
   if(!xs.length)return;
   xs.sort((a,b)=>a-b);
   return {mean:xs.reduce((a,b)=>a+b)/xs.length,p95:xs[Math.ceil(.95*xs.length)-1]};
  }
  if(Object.keys(errors).length||!movement.ready)process.exitCode=1;
  console.log(JSON.stringify({posts,jobs,errors,samples,baseline:stats(baseline),parallel:stats(parallel),movement:movement.ready}));
 }finally{movement.close();await pool.close();}
}
