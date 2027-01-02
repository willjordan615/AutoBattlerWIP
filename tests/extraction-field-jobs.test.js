import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advance,join} from '../server/extraction-world.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {snapshot} from '../server/extraction-stream.js';
import {enableIndexedLines,indexedShapes} from '../src/engine/indexed-lines.js?v=engine-360-r16';
import {clearLine,projectileLine,movementLine,segmentBoxHit} from '../src/engine/geometry.js?v=engine-360-r16';
import {terrainLayer} from '../src/engine/terrain.js?v=engine-360-r16';
import {rotation} from '../src/expedition/archetypes.js';
import {randomStream} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {fieldPool,wallLookup} from '../scripts/capacity/field-pool.js';
import {equivalent} from './movement-checkpoint.js';
import {testShot} from './simulation-fixtures.js';

test('indexed sight, movement and ordered projectile contacts match every map family',()=>{
 for(let i=0;i<rotation.length;i++){
  const {arena}=createWorld(i),random=randomStream(i+77);
  const saved=terrainLayer(arena,'projectiles');
  const segment=({a,b,r})=>{
   const walls=indexedShapes(arena,a,b,r,'projectiles',true)??saved;
   return [clearLine(a,b,arena,r),movementLine(a,b,arena,r),projectileLine(a,b,arena,r),
    walls.filter(o=>segmentBoxHit(a,b,o,r)!==null).map(o=>saved.indexOf(o))];
  };
  const points=Array.from({length:240},(_,k)=>{
   const o=arena.obstacles[Math.floor(random()*arena.obstacles.length)];
   const a=k%4?{x:o.x+random()*800-400,y:o.y+random()*800-400}:{x:o.x-1e-10,y:o.y};
   const span=k%7?900:9000;
   return {a,b:{x:a.x+span*(random()-.5),y:a.y+span*(random()-.5)},r:[0,3,18,36,125][k%5]};
  });
  for(const o of arena.terrain)points.push({a:{x:o.x+1,y:o.y+1},b:{x:o.x+6,y:o.y+6},r:0});
  const before=points.map(segment);
  assert.ok(enableIndexedLines(arena));
  const p=deploy(500);
  assert.ok(indexedShapes(arena,p,p,0,'sight').length<saved.length);
  assert.deepEqual(points.map(segment),before,rotation[i]);
 }
});

test('wall jobs reject late answers, changed paths, new shots and another map',()=>{
 const arena={obstacles:[{}]},shot={x:1,y:2,vx:1,vy:0,radius:3,speed:100,remaining:30};
 const metrics={used:0,submitted:0};
 let job;
 const lookup=wallLookup(arena,[shot],.1,args=>job=args,metrics);
 const {from,to}=job.shots[0];
 assert.equal(lookup(arena,shot,from,to),undefined);
 Atomics.store(job.result,0,1);
 assert.deepEqual(lookup(arena,shot,from,to),arena.obstacles);
 assert.equal(lookup({},shot,from,to),undefined);
 assert.equal(lookup(arena,{...shot},from,to),undefined);
 assert.equal(lookup(arena,shot,from,{...to,x:12}),undefined);
 shot.radius++;
 assert.equal(lookup(arena,shot,from,to),undefined);
 assert.deepEqual(metrics,{used:1,submitted:1});
});

test('restored fight keeps impacts, RNG, event activation and private views identical',async()=>{
 const fixture=createWorld(128,19.9);
 const sites=fixture.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<3;i++)join(fixture,String(i),{goal:sites[i%2].id,hostility:'Hostile'});
 const shooter=fixture.state.units[2];
 testShot(fixture.state,shooter);
 const save=w=>captureWorld(w,extractionRate(),'field');
 const initial=save(fixture),base=restoreWorld(initial).run,trial=restoreWorld(initial).run;
 enableIndexedLines(trial.arena);
 const pool=await fieldPool(trial,true);
 try{
  for(let i=0;i<4;i++){
   const step=w=>advance(w,20+i/10,.1);
   const deaths=step(base),actual=pool.advance(.1,()=>step(trial));
   const frames=await pool.frames([...trial.parties.values()],trial.state.visualEvents,actual,true);
   const control=[...base.parties.values()].map(p=>JSON.stringify(snapshot(base,p,base.state.visualEvents,deaths,true)));
   assert.deepEqual(frames,control);
   assert.ok(equivalent(save(trial),save(base)));
  }
  assert.ok(trial.environment.active.length>0);
  assert.ok(pool.metrics.submitted>0);
  assert.equal(pool.metrics.views,4);
  trial.epoch++;
  assert.throws(()=>pool.advance(.1,()=>{}),/World changed/);
 }finally{await pool.close();}
});

test('worker returns the last tied wall and an explicit empty result for open travel',async()=>{
 const {Worker}=await import('node:worker_threads');
 const {once}=await import('node:events');
 const arena={obstacles:[{x:10,y:0,w:1,h:10},{x:10,y:1,w:4,h:5}]};
 const worker=new Worker(new URL('../scripts/capacity/field-worker.js',import.meta.url),{workerData:{arena}});
 try{
  await once(worker,'message',{signal:AbortSignal.timeout(5000)});
  const shot={x:0,y:3,vx:1,vy:0,radius:1,speed:200,remaining:50};
  const miss={...shot,y:30};
  let batch;
  const lookup=wallLookup(arena,[shot,miss],.1,data=>{
   batch=data;worker.postMessage(data);
  },{submitted:0,used:0});
  await Atomics.waitAsync(batch.result,0,0,5000).value;
  const read=(shot,i)=>lookup(arena,shot,batch.shots[i].from,batch.shots[i].to);
  assert.deepEqual(read(shot,0),[arena.obstacles[1]]);
  assert.deepEqual(read(miss,1),[]);
 }finally{await worker.terminate();}
});
