import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld,open,row,col,W,H} from '../src/expedition/world.js';
test('seed replay and world variation',()=>{
 assert.deepEqual(generateWorld(82),generateWorld(82));
 assert.notDeepEqual(generateWorld(82).sites,generateWorld(83).sites);
});
import {field,steer} from '../src/expedition/rally.js';
test('one shared central gate varies by world and is reachable from all open land',()=>{
 const gates=new Set();
 for(let seed=0;seed<500;seed++){
  const w=generateWorld(seed),exits=w.sites.filter(s=>s.kind==='exit');
  assert.equal(exits.length,1);
  const goal=exits[0].id;gates.add(goal);
  assert(col(goal)>=W/3&&col(goal)<2*W/3&&row(goal)>=H/3&&row(goal)<2*H/3);
  assert(!w.water.has(goal));
  const costs=field(w,goal);
  for(let i=0;i<W*H;i++)assert.equal(Number.isFinite(costs[i]),open(w,i));
  for(const s of w.sites){
   let i=s.id;
   while(i!==goal){
    const j=steer(w,costs,i,goal);
    assert(costs[j]<costs[i]&&open(w,j));i=j;
   }
  }
 }
 assert(gates.size>30);
});
test('change goal from open country with no road dependencies',()=>{
 const w=generateWorld(617),start=w.sites[0].id,gate=w.sites.at(-1).id;
 const i=steer(w,field(w,gate),start,gate);
 assert.equal(steer(w,field(w,start),i,start),start);
});
