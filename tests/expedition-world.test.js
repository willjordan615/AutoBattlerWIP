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
import {landscape,deploy,rally,advance,scale,formation} from '../src/expedition/travel.js';
import {physicalLineClear} from '../src/engine/navigation.js';
import {CHASSIS} from '../src/engine/config.js';
test('continuous formation clears terrain, including redirects and crossings',()=>{
 for(let seed=0;seed<50;seed++){
  const w=generateWorld(seed),arena=landscape(w),s=deploy(w.sites[0].id);
  for(const [n,site] of w.sites.slice(1).entries()){
   const order=rally(w,s,site.id);
   for(let k=0;k<1500;k++){
    const old={...s},done=advance(w,arena,s,order,1.7);
    for(const f of formation){
     const at=p=>({x:p.x+scale*f.dx,y:p.y+scale*f.dy});
     assert(physicalLineClear(at(old),at(s),arena,CHASSIS[f.type].radius),String(seed));
    }
    if(done||n===0&&k===7)break;
    assert(k<1499);
   }
   if(n!==0)assert.equal(s.id,site.id);
  }
 }
});
