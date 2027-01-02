import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {regions,regionWorker} from '../server/extraction-regions.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {equivalent} from './movement-checkpoint.js';

const save=w=>captureWorld(w,extractionRate(),'test');
function pair(){
 const seed=createWorld(128),posts=seed.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<8;i++){
  const p=join(seed,String(i),{goal:posts[i%2].id});
  command(p,{action:'Default',value:i===1?'Passive':'Hostile'});
 }
 const bytes=save(seed);
 return [restoreWorld(bytes).run,restoreWorld(bytes).run];
}

test('transitive sight and ally links merge and split in original unit order',()=>{
 const units=[0,670,150].map(x=>({x,y:0,hp:1,awarenessDistance:10}));
 const s={units,exploration:{}};
 units[1].awarenessDistance=520;
 assert.deepEqual(regions(s),[[0,1,2]]);
 units[2].x=149;
 assert.deepEqual(regions(s),[[0,2],[1]]);
 units[2].hp=0;
 assert.deepEqual(regions(s),[[0],[1]]);
});

test('restored parties cross into one encounter and split without stale sight',async()=>{
 const [w,control]=pair(),pool=regionWorker(w);
 try{
  pool.run(()=>{});
  for(let i=0;i<500&&!pool.ready;i++)await delay(10);
  assert.ok(pool.ready);
  const homes=w.state.units.map(({x,y})=>({x,y}));
  for(let tick=1;tick<=3;tick++){
   if(tick>1)for(const r of [w,control])for(const [i,pos] of homes.entries()){
    Object.assign(r.state.units[i],tick===2?homes[0]:pos);
   }
   advance(control,tick/10,.1);
   pool.run(()=>advance(w,tick/10,.1));
   assert.ok(equivalent(save(w),save(control)));
   assert.equal(pool.completed,tick===3?2:1);
  }
 }finally{pool.close();}
});

test('missing region reply retires the worker and preserves the tick',()=>{
 const [w,control]=pair(),worker=new EventEmitter();
 worker.postMessage=()=>{};worker.terminate=async()=>{};
 const pool=regionWorker(w,()=>worker);
 pool.run(()=>{});worker.emit('message','ready');
 advance(control,.1,.1);
 pool.run(()=>advance(w,.1,.1));
 assert.equal(pool.ready,false);
 assert.ok(equivalent(save(w),save(control)));
});
