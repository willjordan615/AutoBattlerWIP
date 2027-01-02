import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {encounters,recoverRegion,regionalEnabled} from '../server/extraction-encounters.js';
import {decide} from '../server/encounter-actions.js';
import {equivalent} from './movement-checkpoint.js';

const save=w=>captureWorld(w,extractionRate(),'recovery');

// Deliver a real worker-shaped result during local recomputation without
// relying on a thread winning a wall-clock race on the CI runner.
for(const mode of ['during clone','during actions','wrong generation','error']){
 test('regional reply '+mode+' preserves the entire authoritative checkpoint',()=>{
  const ref=createWorld(128),posts=ref.world.sites.filter(s=>s.kind==='start');
  for(let i=0;i<8;i++)join(ref,String(i),{goal:posts[i%2].id,hostility:'Hostile'});
  const initial=save(ref),a=restoreWorld(initial).run,b=restoreWorld(initial).run;
  let data,reply,checks=0;
  const fake=new EventEmitter();
  fake.terminate=async()=>{};
  fake.postMessage=({job,id})=>{
   const result=decide(structuredClone(job),b.arena);
   reply=()=>{
    data.port.postMessage({id:mode==='wrong generation'?id-1:id,result,error:mode==='error'});
    Atomics.store(data.signal,0,id);
   };
  };
  function recover(world,ids,dt,ready){
   let polls=0;
   return recoverRegion(world,ids,dt,()=>{
    if(++polls===(mode==='during clone'?1:4)){reply();checks++;}
    return ready();
   });
  }
  const pool=encounters(b,d=>{data=d;return fake;},recover);
  try{
   for(let i=1;i<=4;i++){
    advance(a,i/10,.1);advance(b,i/10,.1,pool.combat);
    if(i===1)fake.emit('message','ready');
    assert.ok(equivalent(save(a),save(b)),'tick '+i);
   }
   const valid=mode.startsWith('during');
   assert.equal(checks,valid?3:1);
   assert.equal(pool.timeouts,checks);
   assert.equal(pool.recovered,valid?3:0);
   assert.equal(pool.ready,valid);
   if(valid)assert.ok(pool.commits>0);
  }finally{pool.close();data?.port.close();}
 });
}

test('regional processing defaults on and retains the operations override',()=>{
 assert.equal(regionalEnabled({}),true);
 assert.equal(regionalEnabled({EXTRACTION_REGIONAL_WORKER:'1'}),true);
 assert.equal(regionalEnabled({EXTRACTION_REGIONAL_WORKER:'0'}),false);
});
