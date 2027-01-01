import test from 'node:test';
import assert from 'node:assert/strict';
import {bakeGridNavigation,bakedTilePath} from '../src/engine/baked-grid-navigation.js?v=navmesh1';
import {bakedObstacleCandidates} from '../src/engine/baked-obstacle-index.js?v=navmesh1';
import {gridRoute} from '../src/engine/grid-route.js';
import {navigationPath,physicalLineClear} from '../src/engine/navigation.js';
import {generateWorld,randomStream} from '../src/expedition/world.js';
import {rotation} from '../src/expedition/archetypes.js';
import {landscape,deploy} from '../src/expedition/travel.js';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';

// Force the unsmoothed route to expose its exact ordered tile sequence.
function reference(grid,from,to){
 const center=i=>({x:i%grid.width+.5,y:Math.floor(i/grid.width)+.5});
 const clear=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=1;
 const path=gridRoute(grid,center(from),center(to),clear);
 if(!path)return null;
 return [from,...path.map(p=>Math.floor(p.y)*grid.width+Math.floor(p.x))].filter((v,i,a)=>i===0||a[i-1]!==v);
}

test('baked routes preserve ordered BFS ties, doors, disconnected cells, and cache eviction',()=>{
 const width=12,cells=new Uint8Array(width*12).fill(1),doors={13:[14],26:[27]};
 cells[13]=cells[26]=2;
 for(let y=0;y<12;y++)cells[y*width+6]=0;
 const control={width,size:1,cells,doors};
 const grid=bakeGridNavigation({...control},[5,8]);
 for(let to=0;to<cells.length;to++)for(let from=0;from<cells.length;from+=3)
  assert.deepEqual(bakedTilePath(grid,from,to),reference(control,from,to),`${from} to ${to}`);
 assert.deepEqual(bakedTilePath(grid,13,14),[13,14]);
 assert.equal(bakedTilePath(grid,13,8),null);
 assert.equal(bakedTilePath(control,13,14),undefined);
});

test('all archetypes preserve exact continuous paths and radius clearance against the reference',()=>{
 for(const [i,name] of rotation.entries()){
  const w=generateWorld(12345+i,name),arena=landscape(w),control=landscape(w,{baked:false});
  const rand=randomStream(i),open=Array.from(arena.routeGrid.cells.keys()).filter(id=>arena.routeGrid.cells[id]);
  const randomPoint=()=>({x:rand()*arena.bounds.right,y:rand()*arena.bounds.bottom});
  const randomDestination=()=>{const p=deploy(open[Math.floor(rand()*open.length)]);return {x:p.x+rand()*100-50,y:p.y+rand()*100-50};};
  assert.ok(bakedObstacleCandidates(arena,deploy(w.sites[0].id),deploy(w.sites[0].id),20),name);
  for(let k=0;k<120;k++){
   const a=randomPoint(),b=k%3===0?randomPoint():{x:a.x+rand()*1000-500,y:a.y+rand()*1000-500},radius=[0,14,21,36,200][k%5];
   assert.equal(physicalLineClear(a,b,arena,radius,k%2===0),physicalLineClear(a,b,control,radius,k%2===0),`${name} clearance ${k}`);
  }
  for(let k=0;k<48;k++){
   const start=randomDestination(),end=k%2?randomDestination():deploy(w.sites[k%w.sites.length].id),radius=[14,21,36][k%3];
   assert.deepEqual(navigationPath(start,end,arena,radius),navigationPath(start,end,control,radius),`${name} route ${k}`);
  }
 }
});

test('shared map bakes do not change deterministic squad decisions',()=>{
 const make=bakedNavigation=>{
  const r=createWorld(131,0,{bakedNavigation}),gate=r.world.sites.find(s=>s.kind==='exit').id;
  for(let i=0;i<5;i++){
   const p=join(r,String(i),{goal:r.world.sites[i].id});
   command(p,{action:'Rally',goal:gate});
  }
  r.lastSecond=0;return r;
 };
 const a=make(true),b=make(false);
 for(let i=0;i<90;i++){
  advance(a,0);advance(b,0);
  assert.deepEqual(a.state.units,b.state.units,`tick ${i}`);
 }
});
