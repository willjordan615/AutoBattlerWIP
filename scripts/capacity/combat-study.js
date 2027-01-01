import assert from 'node:assert/strict';
import {fight,profileCombat} from './combat-fixture.js';
import {advance} from '../../server/extraction-world.js';
import {captureWorld} from '../../server/extraction-checkpoint.js';
import {extractionRate} from '../../server/extraction-rate.js';
import {equivalent} from './checkpoint-parity.js';
import {linePool} from './line-pool.js';

const epoch=Number(process.argv[2]??128),steps=Number(process.argv[3]??100);
assert.ok(Number.isSafeInteger(epoch)&&epoch>=0&&Number.isInteger(steps)&&steps>=10&&steps<=300);
const rate={...extractionRate(),hz:10,limit:10};
console.log(JSON.stringify(profileCombat(epoch,steps)));
const counts=[-1,0,1,2,4],runs=[];
try{
 for(const count of counts){
  const world=fight(epoch),pool=count<0?null:await linePool(epoch,count);
  runs.push({count,world,pool,times:[]});
 }
 for(let i=1;i<=steps;i++){
  // Rotate timing order. Compare decoded states after all five advances.
  for(let j=0;j<runs.length;j++){
   const {world,pool,times}=runs[(i+j)%runs.length];
   const run=()=>advance(world,i/10,.1);
   const start=performance.now();
   if(pool)await pool.step(world,run);else run();
   times.push(performance.now()-start);
  }
  const [reference,...others]=runs.map(r=>captureWorld(r.world,rate,'fight'));
  others.forEach((value,j)=>assert.ok(equivalent(reference,value),'Mismatch at '+i+' workers '+counts[j+1]));
 }
 for(const {count,pool,times} of runs){
  times.sort((a,b)=>a-b);
  console.log(JSON.stringify({count,mean:+(times.reduce((a,b)=>a+b)/steps).toFixed(2),
   p95:+times[Math.ceil(.95*steps)-1].toFixed(2),over100:times.filter(t=>t>100).length,...pool?.metrics}));
  if(count>0)assert.ok(pool.metrics.workerHits>0);
 }
}finally{await Promise.all(runs.map(r=>r.pool?.close()));}
