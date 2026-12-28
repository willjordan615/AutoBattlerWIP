import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld} from '../src/expedition/world.js';
import {heatCycle,heatAt,sources,radius,shiftSeconds,shiftClock} from '../src/expedition/heat.js';
import {pack,restock} from '../src/expedition/loot.js';
import {encounter,stepBattle} from '../src/expedition/undead.js';
import {sightRadius} from '../src/expedition/cover.js';
import {landscape} from '../src/expedition/travel.js';

test('two seeded sources rotate through every room and add treasure only once per chest',()=>{
 for(let seed=0;seed<30;seed++){
  const w=generateWorld(seed),bag=pack(w),cycle=heatCycle(w);
  assert.deepEqual(bag.cycle,cycle);
  assert.equal(new Set(cycle.map(p=>p.id)).size,w.rooms.filter(r=>!r.secondary).length);
  for(let i=0;i<2*cycle.length;i++){
   const time=i*shiftSeconds,active=sources(cycle,time);
   assert.equal(sources(cycle,time+shiftSeconds)[0],active[1]);
   restock(bag,w,time);
   assert.equal([...bag.caches.values()].flatMap(c=>c.items).filter(item=>item.kind==='treasure').length,2);
   for(const [tier,p] of active.entries()){
    assert.equal(heatAt(active,p),tier===0?1:.5);
    assert.equal(bag.caches.get(p.id).items.at(-1).value,tier===0?150:50);
    assert.equal(bag.caches.get(p.id).items.filter(item=>item.kind==='treasure').length,1);
   }
  }
 }
});
test('hot and cold rooms refill only on a vacant wave, never on departure',()=>{
 const w=generateWorld(617),bag=pack(w),active=sources(bag.cycle,60);
 const hot=active[0],cold=bag.cycle.find(p=>heatAt(active,p)===0);
 for(const p of [hot,cold])Object.assign(bag.caches.get(p.id),{items:[],refillAt:shiftSeconds});
 for(const t of [60,61,120,599.99])assert.deepEqual(restock(bag,w,t),[]);
 assert.deepEqual(restock(bag,w,600,hot.id).map(r=>r.id),[cold.id]);
 assert.equal(bag.caches.get(cold.id).refillAt,null);
 assert.deepEqual(restock(bag,w,601),[]);
 assert.deepEqual(bag.caches.get(hot.id).items,[]);
 assert.deepEqual(restock(bag,w,1200).map(r=>r.id),[hot.id]);
 assert.ok(bag.caches.get(hot.id).items.length);
 assert.ok(!bag.caches.get(hot.id).items.some(i=>i.kind==='treasure'));
});
test('hot patrols are larger and more frequent while staying outside vision',()=>{
 const w=generateWorld(617),arena=landscape(w),cycle=heatCycle(w);
 const active=sources(cycle,0),cold=cycle.find(p=>heatAt(active,p)===0);
 const sample=origin=>{
  const b=encounter(arena,origin,w.seed,undefined,cycle);
  stepBattle(b);
  const enemies=b.state.units.filter(u=>u.owner===1);
  for(const e of enemies)for(const u of b.team)assert(Math.hypot(e.x-u.x,e.y-u.y)>sightRadius);
  return {count:enemies.length,next:b.nextGroup};
 };
 const hot=sample(active[0]),secondary=sample(active[1]),quiet=sample(cold);
 assert.deepEqual(sample(active[0]),hot);
 assert(hot.count>secondary.count&&secondary.count>quiet.count&&quiet.count>0);
 assert(hot.next<secondary.next&&secondary.next<quiet.next);
});
test('patrol placement favors the hotter edge of open ground',()=>{
 const origin={x:6000,y:6000},cycle=[{x:origin.x+radius*.6,y:6000},{x:13000,y:13000}];
 const arena={bounds:{right:14400,bottom:19200},obstacles:[],terrain:[]};
 for(let seed=0;seed<12;seed++){
  const b=encounter(arena,origin,seed,undefined,cycle);
  stepBattle(b);
  const pack=b.state.units.filter(u=>u.owner===1);
  assert(pack.length&&pack.every(u=>u.x>origin.x));
 }
});
test('ten-minute shifts promote the gold room over two hours without changing collected loot',()=>{
 const w=generateWorld(617),bag=pack(w);
 assert.equal(shiftSeconds,600);
 assert.equal(shiftClock(0),'10:00');
 assert.equal(shiftClock(599.99),'0:01');
 assert.equal(shiftClock(600),'10:00');
 const carried=bag.caches.get(bag.cycle[1].id).items.at(-1);
 for(let i=1;i<=12;i++){
  const before=sources(bag.cycle,600*i-.01),after=sources(bag.cycle,600*i);
  assert.equal(before[1],after[0]);
  restock(bag,w,600*i);
  assert.equal(bag.caches.get(after[0].id).items.at(-1).value,150);
  assert(!bag.caches.get(before[0].id).items.some(item=>item.kind==='treasure'));
  assert.equal(carried.value,50);
 }
});
test('a claimed gold chest waits until promotion for its one primary prize',()=>{
 const w=generateWorld(617),bag=pack(w),gold=bag.cycle[1],cache=bag.caches.get(gold.id);
 Object.assign(cache,{items:[],refillAt:shiftSeconds});
 for(const t of [89.99,90,599.99])assert.deepEqual(restock(bag,w,t),[]);
 assert.deepEqual(cache.items,[]);
 assert.deepEqual(restock(bag,w,600).map(r=>r.id),[gold.id]);
 assert.deepEqual(cache.items.filter(i=>i.kind==='treasure').map(i=>i.value),[150]);
 assert.deepEqual(restock(bag,w,690),[]);
 assert.equal(cache.cycle,1);
});
