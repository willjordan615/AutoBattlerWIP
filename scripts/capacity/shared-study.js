import assert from 'node:assert/strict';
import {fight} from './combat-fixture.js';
import {advance} from '../../server/extraction-world.js';
import {captureWorld} from '../../server/extraction-checkpoint.js';
import {extractionRate} from '../../server/extraction-rate.js';
import {equivalent} from './checkpoint-parity.js';
import {sweepPool} from './sweep-pool.js';

const epoch=Number(process.argv[2]??128),steps=Number(process.argv[3]??100);
assert.ok(Number.isSafeInteger(epoch)&&epoch>=0&&Number.isInteger(steps)&&steps>=10&&steps<=300);
const rate={...extractionRate(),hz:10,limit:10};
const modes=['serial','worker','first','quarter','dynamic'];
if(process.argv[4]==='reverse')modes.reverse();
const runs=[];
try{
 for(const mode of modes){
  const world=fight(epoch);
  const pool=mode==='serial'?null:await sweepPool(world,1,0,mode);
  runs.push({mode,world,pool,times:[]});
 }
 const base=runs.find(r=>r.mode==='serial');
 for(let i=1;i<=steps;i++){
  for(let j=0;j<runs.length;j++){
   const {world,pool,times}=runs[(i+j)%runs.length];
   const fn=()=>advance(world,i/10,.1);
   const start=performance.now();
   if(pool)pool.run(fn);else fn();
   times.push(performance.now()-start);
  }
  const reference=captureWorld(base.world,rate,'shared');
  for(const r of runs)if(r!==base){
   assert.ok(equivalent(reference,captureWorld(r.world,rate,'shared')),r.mode+' diverged at '+i);
  }
 }
 for(const {mode,pool,times} of runs){
  times.sort((a,b)=>a-b);
  console.log(JSON.stringify({epoch,mode,mean:+(times.reduce((a,b)=>a+b)/steps).toFixed(2),
   p95:+times[Math.ceil(.95*steps)-1].toFixed(2),over100:times.filter(t=>t>100).length,...pool?.metrics}));
  if(pool)assert.ok(pool.metrics.reads>0);
 }
}finally{await Promise.all(runs.map(r=>r.pool?.close()));}
