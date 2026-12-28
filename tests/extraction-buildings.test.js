import {loaded} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld,open} from '../src/expedition/world.js';
import {deploy,landscape} from '../src/expedition/travel.js';
import {navigationPath,physicalLineClear} from '../src/engine/navigation.js';
import {pack} from '../src/expedition/loot.js';
import {containers} from '../src/expedition/furniture.js';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {snapshot} from '../server/extraction-stream.js';
import {command} from '../server/extraction-party.js';

test('all 36 oriented plans have reachable search points and clear escape routes',()=>{
 const covered=new Set();
 for(let seed=0;seed<100;seed++){
  const w=generateWorld(seed),arena=landscape(w),bag=pack(w);
  for(const r of w.rooms){
   const {style,orientation,doors}=r.plan;
   const key=style+orientation;
   if(covered.has(key))continue;
   covered.add(key);
   for(const door of doors){
    assert.ok(open(w,door.id));
    for(const c of containers(bag.caches.get(r.id))){
     let from=deploy(door.id);
     const path=navigationPath(from,c.stand,arena,22);
     assert.ok(path?.length,key);
     for(const to of path){
      assert.ok(physicalLineClear(from,to,arena,22),key);
      from=to;
     }
     assert.ok(physicalLineClear(from,c.center,arena,22));
    }
   }
  }
  if(covered.size===36)break;
 }
 assert.equal(covered.size,36);
});
test('opposing trios, undead, reconnect and forced escape in each facing',()=>{
 const covered=new Set();
 for(let seed=0;seed<15&&covered.size<4;seed++){
  const r=createWorld(seed,0);
  const room=r.world.rooms.find(s=>!covered.has(s.plan.orientation));
  if(!room)continue;
  covered.add(room.plan.orientation);
  const goal=r.world.sites[0].id,a=join(r,'a',{goal}),b=join(r,'b',{goal});
  const center=deploy(room.plan.lot);
  function position(x,y){
   for(let i=0;i<room.plan.orientation;i++)[x,y]=[-y,x];
   const pos={x:center.x+x,y:center.y+y};
   assert.ok(physicalLineClear(pos,pos,r.arena,22));
   return pos;
  }
  for(const [j,p] of [a,b].entries()){
   p.team.forEach((u,i)=>Object.assign(u,position((i-1)*54,j*68)));
   command(p,{action:'Hold'});
  }
  const z=r.factory.live.spawnAt({...position(0,-112),bodyMod:'skeletal'});
  r.factory.state.units.pop();z.id=r.nextId++;r.state.units.push(z);
  command(a,{action:'Relation',partyId:b.runId,value:true});
  for(let i=0;i<6;i++)advance(r,0);
  assert.equal(join(r,'a',{}),a);
  assert.equal(snapshot(r,a).furnitureRoom,room.id);
  loaded(a);command(a,{action:'Extract'});
  command(b,{action:'Flee',x:center.x,y:center.y});
  const outside=u=>Math.max(Math.abs(u.x-center.x),Math.abs(u.y-center.y))>215;
  for(let i=0;i<420&&![...a.team,...b.team].every(outside);i++)advance(r,0);
  assert.equal(a.team.length+b.team.length,6);
  assert.ok([...a.team,...b.team].every(outside),room.name);
 }
 assert.equal(covered.size,4);
});

test('blocking the main entrance still leaves a usable second exit',()=>{
 const w=generateWorld(617),arena=landscape(w);
 for(const r of w.rooms.filter(s=>s.plan.doors.length===2)){
  const [front,back]=r.plan.doors.map(d=>deploy(d.id)),origin=deploy(r.plan.lot);
  const block={x:(front.x+origin.x)/2-108,y:(front.y+origin.y)/2-108,w:216,h:216};
  const blocked={...arena,obstacles:[...arena.obstacles,block]};
  assert.ok(!physicalLineClear(origin,front,blocked,22));
  assert.ok(physicalLineClear(origin,back,blocked,22));
  const path=navigationPath(origin,front,blocked,22);
  assert.ok(path?.length);
  let prev=origin;
  for(const next of path){
   assert.ok(physicalLineClear(prev,next,blocked,22));
   prev=next;
  }
 }
});
