// End-to-end world advance timing, including regional planning, worker traffic
// and the serial fallback. Checkpoint comparison is outside the timed section.
import assert from 'node:assert/strict';
import {equivalent} from './checkpoint-parity.js';
import {createWorld,join,advance} from '../../server/extraction-world.js';
import {captureWorld} from '../../server/extraction-checkpoint.js';
import {extractionRate} from '../../server/extraction-rate.js';
import {command} from '../../server/extraction-party.js';
import {routePool} from './route-pool.js';

const epoch=Number(process.argv[2]??128),steps=Number(process.argv[3]??150);
assert.ok(Number.isSafeInteger(epoch)&&epoch>=0&&Number.isInteger(steps)&&steps>0&&steps<=900);
const rate={...extractionRate(),hz:10,limit:10};
const round=x=>+x.toFixed(2);
function fixture(layout){
 const world=createWorld(epoch),sites=world.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<20;i++){
  const n=layout==='spread'?i%sites.length:0;
  const p=join(world,String(i),{goal:sites[n].id});
  command(p,{action:'Rally',goal:sites[(n+1)%sites.length].id});
 }
 return world;
}
for(const layout of ['spread','crowded']){
 const warm=fixture(layout);
 for(let i=1;i<=20;i++)advance(warm,i/10,.1);
 const reference=[];
 for(const workers of [0,1,2,4]){
  const world=fixture(layout),times=[];
  const start=performance.now();
  const pool=workers?await routePool(world,workers):null;
  const startupMs=round(performance.now()-start);
  try{
   for(let i=1;i<=steps;i++){
    const run=()=>advance(world,i/10,.1);
    const t=performance.now();
    if(pool)await pool.step(.1,run);else run();
    times.push(performance.now()-t);
    const checkpoint=captureWorld(world,rate,'study');
    if(!workers)reference.push(checkpoint);
    else assert.ok(equivalent(checkpoint,reference[i-1]),layout+' checkpoint diverged at tick '+i);
   }
   times.sort((a,b)=>a-b);
   console.log(JSON.stringify({epoch,layout,workers,steps,startupMs,meanMs:round(times.reduce((a,b)=>a+b)/steps),
    p95Ms:round(times[Math.ceil(.95*steps)-1]),over100:times.filter(t=>t>100).length,...pool?.metrics}));
   if(pool){assert.equal(pool.metrics.failures,0);if(steps>=20)assert.ok(pool.metrics.hits>0,'No path reuse');}
  }finally{await pool?.close();}
 }
}
