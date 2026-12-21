import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld,route,row,col,W,H} from '../src/expedition/world.js';
test('seed replay and world variation',()=>{
 assert.deepEqual(generateWorld(82),generateWorld(82));
 assert.notDeepEqual(generateWorld(82).sites,generateWorld(83).sites);
});
test('every deployment can reach every landmark and extraction by legal roads',()=>{
 for(let seed=0;seed<250;seed++){
  const w=generateWorld(seed);
  assert.equal(new Set(w.sites.map(s=>s.id)).size,10);
  for(const a of w.sites)for(const b of w.sites)if(a!==b)assert(Math.abs(col(a.id)-col(b.id))>=6||Math.abs(row(a.id)-row(b.id))>=6);
  for(const s of w.sites)assert(!w.water.has(s.id));
  for(const i of w.roads){
   assert(i>=0&&i<W*H&&!w.blocked.has(i));
   assert(!w.water.has(i)||w.bridges.has(row(i)));
  }
  for(const a of w.sites.filter(s=>s.kind==='start'))for(const b of w.sites){
   const path=route(w,a.id,b.id);
   assert.equal(path[0],a.id);assert.equal(path.at(-1),b.id);
   path.slice(1).forEach((v,i)=>assert.equal(Math.abs(col(v)-col(path[i]))+Math.abs(row(v)-row(path[i])),1));
  }
 }
});
