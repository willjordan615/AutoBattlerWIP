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
const drafted=process.argv[4]==='drafted';
const advanced=process.argv[4]==='advanced';
for(const posts of process.argv[5]?[Number(process.argv[5])]:[5,2,1]){
 const seed=createWorld(epoch),sites=seed.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<20;i++)command(join(seed,String(i),{goal:sites[i%posts].id}),{action:'Default',value:'Hostile'});
 if(advanced)for(const u of seed.state.units){
  const c=u.chassis;
  if(c.type==='ranged')Object.assign(c.mods,{projectiles:2,piercing:1,velocity:1,dodge:1});
  if(c.type==='rogue')Object.assign(c.mods,{dash:1,precision:1,backstep:1,siphon:1});
  if(c.type==='bruiser')Object.assign(c.mods,{area:1,knockback:1,rally:1});
  c.passives.push(c.type==='bruiser'?'inspiration':'regen');
 }
 // Drafted utility cards occupy a passive slot and set a modifier.
 if(drafted)for(const {chassis:c} of seed.state.units){
  c.passives=c.type==='ranged'?['coordinated','dodge']:c.type==='rogue'?['dash','backstep']:['anchor','repulsion'];
  if(c.type!=='bruiser')for(const key of c.passives)c.mods[key]=1;
 }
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
    times.push(performance.now()-start);
   }
   if(i===1&&posts>1)for(let j=0;j<200&&!p.ready;j++)await delay(10);
   if(i===10)before=p.commits;
   const [x,y]=arms.map(a=>save(a.world));
   if(!equivalent(x,y)){
    throw Error('Checkpoint mismatch '+epoch+' posts '+posts+' tick '+i+' commits '+p.commits);
   }
  }
  const stats=arms.map(({times:all,movement})=>{
   const times=all.slice(10),warmupMax=Math.max(...all.slice(0,10));
   const max=Math.max(...times),maxTick=11+times.indexOf(max);
   const trace=process.env.EXTRACTION_TRACE_TICKS==='1'?all:undefined;
   times.sort((a,b)=>a-b);
   return {mean:times.reduce((a,b)=>a+b)/ticks,max,maxTick,warmupMax,trace,p95:times[Math.ceil(.95*ticks)-1],late:times.filter(t=>t>100).length,ready:movement.ready};
  });
  console.log(JSON.stringify({epoch,posts,ticks,advanced,drafted,commits:p.commits-before,timeouts:p.timeouts,rejected:p.rejected,stats}));
  if(posts>1&&p.commits===before||!arms.every(a=>a.movement.ready))process.exitCode=1;
 }finally{for(const a of arms){a.pool?.close();a.movement.close();}}
}
