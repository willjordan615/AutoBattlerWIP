import test from 'node:test';
import assert from 'node:assert/strict';
import {fight} from '../scripts/capacity/combat-fixture.js';
import {advance} from '../server/extraction-world.js';
import {captureWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {equivalent} from '../scripts/capacity/checkpoint-parity.js';
import {sweepPool} from '../scripts/capacity/sweep-pool.js';
import {forecastPosition} from '../src/engine/positioning.js?v=engine-360-r16';
import {withMovementSweep} from '../src/engine/workload-movement.js?v=engine-360-r16';

test('two movement workers preserve live actor order and authoritative combat',async()=>{
 const world=fight(),reference=fight(),pool=await sweepPool(world),rate=extractionRate();
 let compared=0;
 const verify=split=>(args,dirs,context)=>{
  const read=split(args,dirs,context);
  if(!read)return;
  const {state,u,target,st}=args;
  const checked=p=>{
   const actual=read(p);
   if(actual){
    assert.deepEqual(actual,forecastPosition(state,u,target,p,st,context));
    compared++;
   }
   return actual;
  };
  checked.finish=read.finish;
  return checked;
 };
 try{
  for(let i=1;i<=6;i++){
   advance(reference,i/10,.1);
   pool.run(()=>advance(world,i/10,.1),verify);
   assert.ok(equivalent(captureWorld(reference,rate,'test'),captureWorld(world,rate,'test')));
  }
  assert.equal(compared,pool.metrics.reads);
  assert.ok(pool.metrics.sweeps>0&&pool.metrics.reads>0);
  assert.throws(()=>pool.run(()=>pool.run(()=>{})),/Unavailable/);
  assert.throws(()=>withMovementSweep(()=>{throw Error('leaked');},()=>{throw Error('stop');}),/stop/);
  advance(world,.7,.1);
 }finally{await pool.close();}
 assert.throws(()=>pool.run(()=>{}),/Unavailable/);
});

test('small sweeps fall through to local movement',async()=>{
 const world=fight(),pool=await sweepPool(world,1,Infinity);
 try{
  pool.run(()=>advance(world,.1,.1));
  assert.ok(pool.metrics.skipped>0);
  assert.equal(pool.metrics.reads,0);
 }finally{await pool.close();}
});

test('shared direction policies preserve ordered combat and recycle their buffers',async()=>{
 const reference=fight(129),rate=extractionRate();
 const saved=[];
 for(let i=1;i<=5;i++){
  advance(reference,i/10,.1);
  saved.push(captureWorld(reference,rate,'shared'));
 }
 for(const mode of ['first','quarter','dynamic']){
  const world=fight(129),pool=await sweepPool(world,1,0,mode);
  try{
   for(let i=1;i<=saved.length;i++){
    pool.run(()=>advance(world,i/10,.1));
    assert.ok(equivalent(saved[i-1],captureWorld(world,rate,'shared')),mode+' tick '+i);
   }
   const {local,reads,sweeps}=pool.metrics;
   assert.ok(reads>0&&local>0&&sweeps>1);
   if(mode==='first')assert.ok(local>=sweeps);
  }finally{await pool.close();}
 }
 await assert.rejects(sweepPool(reference,2,0,'dynamic'),/one worker/);
 await assert.rejects(sweepPool(reference,1,0,'unknown'),/known policy/);
});
