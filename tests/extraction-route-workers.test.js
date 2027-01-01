import test from 'node:test';
import assert from 'node:assert/strict';
import {serialize} from 'node:v8';
import {equivalent} from '../scripts/capacity/checkpoint-parity.js';
import {batches,routeLookup,routePool} from '../scripts/capacity/route-pool.js';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {navigationPath,withRouteLookup} from '../src/engine/navigation.js?v=navmesh1';
import {regionPlanner} from '../scripts/capacity/regions.js';
import {command} from '../server/extraction-party.js';

test('checkpoint comparison preserves aliases, loops, iteration order, typed data and RNG',()=>{
 const graph=(reverse=false)=>{
  const actor={x:1};actor.self=actor;
  return {actor,ref:actor,random:42,m:new Map(reverse?[[2,1],[1,2]]:[[1,2],[2,1]]),tiles:new Uint8Array([1])};
 };
 const a=serialize(graph());
 assert.ok(equivalent(a,serialize(graph())));
 for(const obj of [graph(true),{...graph(),random:43},{...graph(),ref:graph().actor},{...graph(),tiles:new Uint8Array([0])}]){
  assert.equal(equivalent(a,serialize(obj)),false);
 }
});

test('speculative routes require exact live inputs and stay scoped even on exceptions',()=>{
 const arena={obstacles:[]},world={arena,state:{tick:42}};
 const start={id:3,x:0,y:1},end={x:30,y:0,label:'gate'},metrics={hits:0};
 const entries=new Map([[3,{radius:10,start,end,path:[{x:1,y:1},end]}]]);
 const lookup=routeLookup(world,42,entries,metrics);
 for(const args of [[{...start,x:1},end,arena,10],[start,{...end,x:31},arena,10],
  [start,end,{},10],[start,end,arena,11]])assert.equal(lookup(...args),undefined);
 world.state.tick++;
 assert.equal(lookup(start,end,arena,10),undefined);
 world.state.tick--;
 assert.throws(()=>withRouteLookup(lookup,()=>{
  const path=navigationPath(start,end,arena,10);
  assert.equal(path.at(-1),end);
  path[0].x=2;
  assert.equal(navigationPath(start,end,arena,10)[0].x,1);
  assert.deepEqual(navigationPath(start,end,arena,10,{damageWeight:4}),[end]);
  throw Error('stop');
 }),/stop/);
 assert.equal(metrics.hits,2);
 assert.deepEqual(navigationPath(start,end,arena,10),[end]);
});

test('two workers return the serial routes across separate regions and fall back when closed',async t=>{
 const world=createWorld(128),s=world.state,posts=world.world.sites.filter(p=>p.kind==='start');
 for(let i=0;i<4;i++){
  const p=join(world,String(i),{goal:posts[i].id});
  command(p,{action:'Rally',goal:posts[i+1].id});
 }
 advance(world,.1,.1);
 for(const u of s.units)u.assistedRoute=null;
 const bins=batches(s,regionPlanner()(s),2,.1);
 assert.ok(bins.every(bin=>bin.length>0));
 const jobs=bins.flat(),path=j=>navigationPath({...j.start,id:j.id},j.end,s.arena,j.radius);
 const reference=jobs.map(path);
 const pool=await routePool(world,2);
 t.after(()=>pool.close());
 await pool.step(.1,()=>{
  s.tick++;
  assert.deepEqual(jobs.map(path),reference);
 });
 assert.equal(pool.metrics.hits,jobs.length);
 assert.equal(pool.metrics.failures,0);
 await pool.close();
 let calls=0;
 await pool.step(.1,()=>calls++);
 assert.equal(calls,1);
 assert.equal(pool.metrics.failures,1);
});
