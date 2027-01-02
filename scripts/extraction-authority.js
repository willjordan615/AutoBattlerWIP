// Paired end-to-end simulation steps, no network or view serialization.
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {encounters} from '../server/extraction-encounters.js';
import {movementWorker} from '../server/extraction-movement.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {equivalent} from '../tests/movement-checkpoint.js';

const save=w=>captureWorld(w,extractionRate(),'K');
const ticks=Number(process.argv[2]??60),epoch=Number(process.argv[3]??128);
for(const posts of [5,2,1]){
 const seed=createWorld(epoch),sites=seed.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<20;i++)command(join(seed,String(i),{goal:sites[i%posts].id}),{action:'Default',value:'Hostile'});
 const initial=save(seed);
 const arms=[false,true].map(regional=>{
  const world=restoreWorld(initial).run;
  const movement=movementWorker(world);
  movement.run(()=>{});
  return {world,movement,pool:regional?encounters(world):null,times:[]};
 });
 try{
  for(let j=0;j<500&&!arms.every(a=>a.movement.ready);j++)await delay(10);
  const p=arms[1].pool;
  let before=0;
  for(let i=1;i<=ticks+10;i++){
   for(const k of i%2?[0,1]:[1,0]){
    const {world,movement,pool,times}=arms[k];
    const start=performance.now();
    movement.run(()=>advance(world,i/10,.1,pool?.combat));
    if(i>10)times.push(performance.now()-start);
   }
   if(i===1&&posts>1)for(let j=0;j<200&&!p.ready;j++)await delay(10);
   if(i===10)before=p.commits;
   const [x,y]=arms.map(a=>save(a.world));
   if(!equivalent(x,y)){
    throw Error('Checkpoint mismatch '+epoch+' posts '+posts+' tick '+i+' commits '+p.commits);
   }
  }
  const stats=arms.map(({times,movement})=>{
   times.sort((a,b)=>a-b);
   return {mean:times.reduce((a,b)=>a+b)/ticks,p95:times[Math.ceil(.95*ticks)-1],late:times.filter(t=>t>100).length,ready:movement.ready};
  });
  console.log(JSON.stringify({epoch,posts,ticks,commits:p.commits-before,stats}));
  if(posts>1&&p.commits===before||!arms.every(a=>a.movement.ready))process.exitCode=1;
 }finally{for(const a of arms){a.pool?.close();a.movement.close();}}
}
