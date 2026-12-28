import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createWorld,join,leave} from '../server/extraction-world.js';
import {refreshStock,restoreStock,stockCheckpoint} from '../server/extraction-stock.js';
import {openExtractionStock} from '../server/extraction-stock-store.js';
import {updateBellChallenges,unlockBell} from '../server/extraction-fixture-bell.js';
import {snapshot} from '../server/extraction-stream.js';
import {collect,restock} from '../src/expedition/loot.js';
import {paintHeat} from '../src/expedition/heat-overlay.js';
import {deploy} from '../src/expedition/travel.js';
import {chunkOf} from '../server/extraction-pressure.js';

const party=(r,key)=>join(r,key,{goal:r.world.sites[0].id});
const prize=c=>c.items.filter(i=>i.kind==='treasure').map(i=>i.value);
function take(r,p,room,slot=0){
 const main=r.stock.caches.get(room.id),c=slot?main.side[slot-1]:main;
 const u=p.team[0];
 u.x=c.center.x;u.y=c.center.y;
 collect(p.bag,p,room,u,c);r.clock+=3;r.state.time+=3;
 return collect(p.bag,p,room,u,c);
}
function wave(r,t){r.state.time=r.clock=t;refreshStock(r);}

test('one shared prize per shift, including fresh primary stock after a late secondary claim',()=>{
 const r=createWorld(126),[high,low]=r.stock.cycle;
 const main=r.stock.caches.get(high.id),next=r.stock.caches.get(low.id);
 const room=id=>r.world.rooms.find(s=>s.id===id);
 const a=party(r,'a'),b=party(r,'b');
 assert.deepEqual(prize(main),[150]);assert.deepEqual(prize(next),[50]);
 take(r,a,room(high.id));take(r,a,room(high.id),1);
 assert.equal(take(r,b,room(high.id)),undefined);
 for(let t=10;t<596;t++)restock(r.stock,r.world,t);
 assert.equal(main.items.length,0);assert.equal(main.side[0].items.length,0);
 assert.ok(main.side[1].items.length);
 assert.equal(a.bag.items.filter(i=>i.kind==='treasure').length,1);
 wave(r,596);take(r,b,room(low.id));assert.equal(snapshot(r,a).claimed,3);
 leave(r,'a');leave(r,'b');wave(r,600);
 assert.deepEqual(prize(next),[150]);assert.deepEqual(prize(main),[]);
 assert.equal(snapshot(r).claimed,0);
 assert.equal(b.bag.items.find(i=>i.kind==='treasure').value,50);
 const c=party(r,'c');take(r,c,room(low.id));
 assert.equal(snapshot(r,c).claimed,1);assert.equal(c.bag.items.find(i=>i.kind==='treasure').value,150);
 leave(r,'c');wave(r,1199);assert.equal(next.items.length,0);
});
test('a separated player or rival blocks the entire region for that wave only',()=>{
 for(const rival of [false,true]){
  const r=createWorld(126),id=r.stock.cycle[1].id,main=r.stock.caches.get(id);
  const room=r.world.rooms.find(s=>s.id===id),a=party(r,'a');
  take(r,a,room);take(r,a,room,1);leave(r,'a');
  const b=party(r,'b');if(rival)b.rival={key:'b'};
  const near=b.team.at(-1),point=main.center;
  const far=deploy(r.world.sites.find(s=>s.kind==='start'&&chunkOf(deploy(s.id))!==chunkOf(point)).id);
  for(const u of b.team){u.x=far.x;u.y=far.y;}
  near.x=Math.floor(point.x/1600)*1600+800;near.y=Math.floor(point.y/1600)*1600+800;
  assert.equal(chunkOf(near),chunkOf(point));assert.ok(!b.room);
  wave(r,600);assert.equal(main.items.length,0);assert.equal(main.side[0].items.length,0);
  assert.equal(snapshot(r).claimed,1);
  leave(r,'b');wave(r,601);wave(r,1199);assert.equal(main.items.length,0);
  wave(r,1200);assert.ok(main.items.length);assert.ok(main.side[0].items.length);
  assert.deepEqual(prize(main),[]);assert.equal(main.cycle,1);
 }
});
test('unused prize rotates in place, occupied ordinary stock stays empty, idle gaps never stack refills',()=>{
 const r=createWorld(130),id=r.stock.cycle[1].id,c=r.stock.caches.get(id);
 const site=r.world.stashes[0],stash=r.stock.caches.get(site.id);
 const a=party(r,'a');take(r,a,site);
 wave(r,600);assert.deepEqual(prize(c),[150]);assert.equal(stash.items.length,0);
 leave(r,'a');wave(r,2400);assert.equal(stash.cycle,1);assert.ok(stash.items.length);
 wave(r,2401);assert.equal(stash.cycle,1);
});
test('restart keeps spent slots, preserves an unlocked bell deadline and cannot recreate a spent tower',()=>{
 const db=new DatabaseSync(':memory:'),store=openExtractionStock(db);
 try{
  const r=createWorld(131),a=party(r,'a'),id=r.stock.cycle[0].id;
  const room=r.world.rooms.find(s=>s.id===id);
  take(r,a,room);take(r,a,room,2);
  const bell=r.world.fixtures.find(s=>s.fixture==='bell'),cache=r.stock.caches.get(bell.id);
  unlockBell(r,{site:bell.id,point:cache.center,cache,ids:new Set()},175);
  store.save(stockCheckpoint(r));
  const resume=(time,epoch=131)=>{
   const world=createWorld(epoch,time);restoreStock(world,openExtractionStock(db).read());return world;
  };
  const s=resume(100),main=s.stock.caches.get(id);
  assert.equal(main.items.length,0);assert.equal(main.side[1].items.length,0);assert.ok(main.side[0].items.length);
  assert.equal(s.bellChallenges.get(bell.id).end,175);
  const t=resume(100);wave(t,175);updateBellChallenges(t);wave(t,600);
  assert.equal(t.stock.caches.get(bell.id).items.length,0);
  assert.equal(party(t,'t').signalFixture(t.stock.caches.get(bell.id)),false);
  const b=party(s,'b');take(s,b,bell);assert.equal(b.bag.value,220);
  store.save(stockCheckpoint(s));
  for(const clock of [105,601,4801]){
   const fresh=resume(clock),tower=fresh.stock.caches.get(bell.id);
   assert.ok(tower.bellSpent);assert.equal(tower.items.length,0);
   assert.equal(party(fresh,'b').signalFixture(tower),false);
  }
  assert.deepEqual(stockCheckpoint(resume(0,132)).slots,[]);
 }finally{db.close();}
});
test('the map replaces a claimed bonus amount while leaving the other amount visible',()=>{
 const r=createWorld(126),text=[];
 const g=new Proxy({createRadialGradient:()=>({addColorStop(){}}),fillText:s=>text.push(s)},{get:(o,k)=>o[k]??(()=>{})});
 paintHeat(g,r.stock.cycle,0,1);assert.deepEqual(text,['+50','Taken']);
});
