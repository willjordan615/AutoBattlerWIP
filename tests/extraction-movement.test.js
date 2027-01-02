import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {equivalent} from './movement-checkpoint.js';
import {movementWorker} from '../server/extraction-movement.js';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';

function fight(){
 const world=createWorld(128),goal=world.world.sites.find(s=>s.kind==='start').id;
 for(let i=0;i<20;i++)command(join(world,String(i),{goal}),{action:'Default',value:'Hostile'});
 return world;
}
const save=w=>captureWorld(w,extractionRate(),'movement');

test('dedicated movement preserves crowded combat after checkpoint restore',async()=>{
 const bytes=save(fight()),world=restoreWorld(bytes).run,control=restoreWorld(bytes).run;
 const pool=movementWorker(world);
 try{
  pool.run(()=>{});
  for(let i=0;i<300&&!pool.ready;i++)await delay(10);
  assert.ok(pool.ready);
  for(let i=1;i<=10;i++){
   advance(control,i/10,.1);
   pool.run(()=>advance(world,i/10,.1));
   assert.ok(equivalent(save(world),save(control)));
  }
  assert.ok(pool.sweeps>0);
 }finally{pool.close();}
 assert.equal(pool.ready,false);
});

test('stalled helper falls back mid-step without replaying combat',()=>{
 const world=fight(),control=fight(),worker=new EventEmitter();
 let stopped=0;
 worker.terminate=async()=>{stopped++;};
 const pool=movementWorker(world,()=>worker);
 pool.run(()=>{});
 worker.emit('message','ready');
 assert.ok(pool.ready);
 advance(control,.1,.1);
 pool.run(()=>advance(world,.1,.1));
 assert.equal(stopped,1);
 assert.equal(pool.ready,false);
 assert.ok(equivalent(save(world),save(control)));
 assert.equal(pool.run(()=>42),42);
});

test('small worlds stay local and worker startup failure preserves the step',()=>{
 let launches=0;
 const world=createWorld(128),pool=movementWorker(world,()=>{launches++;throw Error('unavailable');});
 assert.equal(pool.run(()=>1),1);
 assert.equal(launches,0);
 world.state.units=Array(24);
 assert.equal(pool.run(()=>2),2);
 assert.equal(pool.run(()=>3),3);
 assert.equal(launches,1);
});
