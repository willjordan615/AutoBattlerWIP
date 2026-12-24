import test from 'node:test';
import assert from 'node:assert/strict';
import {W,H,generateWorld,open,row,col} from '../src/expedition/world.js';
import {deploy,landscape} from '../src/expedition/travel.js';
import {navigationPath,physicalLineClear} from '../src/engine/navigation.js';
import {watchPostAt,X,Y} from '../src/expedition/map.js';
import {fieldSize,mapFrame,mapPoint} from '../src/expedition/viewport.js';
import {heatCycle,sources,shiftSeconds} from '../src/expedition/heat.js';

function verifyRoute(arena,start,end,r){
 const path=navigationPath(start,end,arena,r);
 assert.ok(path?.length);
 for(const next of path){
  assert.ok(physicalLineClear(start,next,arena,r,true));
  start=next;
 }
 assert.equal(start.x,end.x);assert.equal(start.y,end.y);
}
test('expanded rotations preserve all entrances, bridge decks and nine hotspot turns',()=>{
 assert.deepEqual([W,H],[54,72]);
 for(let seed=0;seed<160;seed++){
  const w=generateWorld(seed);
  assert.equal(w.sites.filter(s=>s.kind==='start').length,5);
  assert.equal(w.sites.filter(s=>s.kind==='ruin').length,2);
  assert.equal(w.rooms.filter(r=>!r.secondary).length,9);
  const cycle=heatCycle(w);
  assert.equal(new Set(w.rooms.map((_,i)=>sources(cycle,i*shiftSeconds)[0].id)).size,9);
  for(const s of [...w.sites,...w.cottages])assert.ok(open(w,s.id));
  for(const s of w.rooms)assert.ok(w.blocked.has(s.id-W)&&!w.water.has(s.id-W));
  assert.equal(w.bridges.size,4);
  for(const y of w.bridges)for(let dx=-1;dx<3;dx++)assert.ok(open(w,y*W+w.river[y]+dx));
  for(const id of w.water)assert.equal(open(w,id),w.bridges.has(row(id)));
 }
});
test('all posts have physical routes to every room interior and Crown Gate',()=>{
 for(const seed of [18,91,617,0xfffffff1]){
  const w=generateWorld(seed),arena=landscape(w);
  const goals=[...w.rooms.map(s=>deploy(s.id-W)),deploy(w.sites.find(s=>s.kind==='exit').id)];
  for(const post of w.sites.filter(s=>s.kind==='start')){
   for(const goal of goals)for(const radius of [14,21])verifyRoute(arena,deploy(post.id),goal,radius);
  }
 }
});
test('each crossing provides a clear lane and the neighboring river bank blocks shortcuts',()=>{
 const w=generateWorld(128),arena=landscape(w);
 for(const y of w.bridges){
  const id=y*W+w.river[y];
  for(const dy of [-64,0,64]){
   const left=deploy(id-1),right=deploy(id+2);
   left.y+=dy;right.y+=dy;
   assert.ok(physicalLineClear(left,right,arena,21));
  }
  const a=deploy(id-1+W),b=deploy(id+2+W);
  assert.ok(!physicalLineClear(a,b,arena,21));
  verifyRoute(arena,a,b,21);
 }
});
test('touch projection reaches the five posts and far corner in both orientations',()=>{
 const w=generateWorld(918);
 for(const [x,y] of [[380,760],[780,360],[320,560]]){
  const {width,height}=fieldSize(x,y),d=width/x;
  const f=mapFrame(width,height,120*d,height-140*d,x>y?(x-290)*d:0);
  for(const s of w.sites.filter(s=>s.kind==='start')){
   const p=mapPoint(f,Math.round(f.x+X(s.id)*f.zoom),Math.round(f.y+Y(s.id)*f.zoom));
   assert.equal(watchPostAt(w,p.x,p.y,d/f.zoom)?.id,s.id);
  }
  const last=W*H-1,p=mapPoint(f,f.x+X(last)*f.zoom,f.y+Y(last)*f.zoom);
  assert.deepEqual([Math.floor(p.x/20),Math.floor(p.y/20)],[col(last),row(last)]);
 }
});

