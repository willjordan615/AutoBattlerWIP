import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {extractionRate} from '../../server/extraction-rate.js';
import {equivalent} from './checkpoint-parity.js';
import {sweepPool} from './sweep-pool.js';

const epoch=Number(process.argv[3]??128),steps=Number(process.argv[4]??100);
assert.ok(process.argv[2]&&Number.isSafeInteger(epoch)&&epoch>=0&&Number.isInteger(steps)&&steps>=10&&steps<=300);
const baseline=pathToFileURL(resolve(process.argv[2])+'/'),here=new URL('../../',import.meta.url);
assert.notEqual(baseline.href,here.href);
async function engine(root){
 const load=path=>import(new URL(path,root));
 return {...await load('scripts/capacity/combat-fixture.js'),...await load('server/extraction-world.js'),
  ...await load('server/extraction-checkpoint.js')};
}
const control=await engine(baseline),candidate=await engine(here);
const rate={...extractionRate(),hz:10,limit:10},runs=[];
try{
 for(const count of [-1,0,1,2]){
  const api=count<0?control:candidate,world=api.fight(epoch);
  const pool=count>0?await sweepPool(world,count):null;
  runs.push({count,world,api,pool,times:[]});
 }
 function step(r,i){
  const run=()=>r.api.advance(r.world,i/10,.1);
  if(r.pool)r.pool.run(run);else run();
 }
 for(const r of runs){
  for(let i=1;i<=5;i++)step(r,i);
  if(r.pool)await r.pool.close();
  r.world=r.api.fight(epoch);r.pool=r.count>0?await sweepPool(r.world,r.count):null;
 }
 for(let i=1;i<=steps;i++){
  for(let j=0;j<runs.length;j++){
   const r=runs[(i+j)%runs.length],start=performance.now();
   step(r,i);r.times.push(performance.now()-start);
  }
  const [base,...others]=runs.map(r=>r.api.captureWorld(r.world,rate,'sweep'));
  others.forEach((value,j)=>assert.ok(equivalent(base,value),'Mismatch at '+i+' workers '+j));
 }
 for(const {count,pool,times} of runs){
  times.sort((a,b)=>a-b);
  console.log(JSON.stringify({epoch,count,mean:+(times.reduce((a,b)=>a+b)/steps).toFixed(2),
   p95:+times[Math.ceil(.95*steps)-1].toFixed(2),over100:times.filter(t=>t>100).length,...pool?.metrics}));
  if(pool)assert.ok(pool.metrics.reads>0);
 }
}finally{await Promise.all(runs.map(r=>r.pool?.close()));}
