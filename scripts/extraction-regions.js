// Opt-in paired benchmark, including 18F in both arms.
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {regionWorker} from '../server/extraction-regions.js';
import {movementWorker} from '../server/extraction-movement.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {equivalent} from '../tests/movement-checkpoint.js';
import assert from 'node:assert/strict';

const save=w=>captureWorld(w,extractionRate(),'regions');
import {createPerceptionIndex,perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';

function measureSight(s,pool){
 const times=[[],[]];
 for(let i=0;i<120;i++){
  const rows=[];
  for(const k of i%2?[0,1]:[1,0]){
   const index=createPerceptionIndex(s,{phaseLocal:true});
   const start=performance.now();
   const pre=k?pool.run(()=>s.exploration.regionalIntent?.(s,index)):null;
   rows[k]=s.units.map(u=>pre?.get(u)??perceivedOpponents(s,u,index));
   if(i>=20)times[k].push(performance.now()-start);
  }
  for(const [j,row] of rows[0].entries()){
   assert.equal(row.length,rows[1][j].length);
   assert.ok(row.every((u,n)=>u===rows[1][j][n]));
  }
 }
 console.log('Sight median ms [local, regional]',times.map(t=>t.sort((a,b)=>a-b)[49]));
}
const ticks=Number(process.argv[2]??60);
for(const posts of [5,2,1]){
 const seed=createWorld(128),sites=seed.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<20;i++)command(join(seed,String(i),{goal:sites[i%posts].id}),{action:'Default',value:'Hostile'});
 const arms=[false,true].map(split=>{
  const world=restoreWorld(save(seed)).run;
  const movement=movementWorker(world),pool=split?regionWorker(world):null;
  movement.run(()=>{});pool?.run(()=>{});
  return {world,movement,pool,times:[]};
 });
 try{
  for(let i=0;i<500&&arms.some(a=>!a.movement.ready||a.pool&&!a.pool.ready);i++)await delay(10);
  assert.ok(arms.every(a=>a.movement.ready&&(!a.pool||a.pool.ready)));
  measureSight(arms[1].world.state,arms[1].pool);
  const before=arms[1].pool.completed;
  for(let i=1;i<=ticks+10;i++){
   for(const k of i%2?[0,1]:[1,0]){
    const {world,movement,pool,times}=arms[k];
    const step=()=>movement.run(()=>advance(world,i/10,.1));
    const start=performance.now();
    if(pool)pool.run(step);else step();
    if(i>10)times.push(performance.now()-start);
   }
   if(i%10===0||i===ticks+10)assert.ok(equivalent(...arms.map(a=>save(a.world))),'diverged at tick '+i);
  }
  for(const {times,movement,pool} of arms){
   times.sort((a,b)=>a-b);
   console.log({posts,ticks,split:!!pool,jobs:pool?pool.completed-before:0,ready:pool?.ready,sweeps:movement.sweeps,
    mean:times.reduce((a,b)=>a+b)/ticks,p95:times[Math.ceil(.95*ticks)-1],over100:times.filter(t=>t>100).length});
  }
 }finally{for(const a of arms){a.pool?.close();a.movement.close();}}
}
