import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld,mapWidth,mapHeight} from '../src/expedition/world.js';
import {rotation} from '../src/expedition/archetypes.js';
import {landscape} from '../src/expedition/travel.js';
import {paintTerrain,riverEdges} from '../src/expedition/terrain-art.js';
import {bridgeStyle} from '../src/expedition/crossing-art.js';
import {densityForZoom,visibleTerrainTiles,createTerrainCache,terrainRasterBudget,terrainTileLimit,terrainBaseSize} from '../src/expedition/terrain-cache.js';

function recording(){
 const calls=[];
 const ctx=new Proxy({},{get(o,k){return k in o?o[k]:(...args)=>calls.push([k,...args]);},set(o,k,v){o[k]=v;return true;}});
 return {ctx,calls};
}
test('terrain levels scale with live zoom, preserve the old raster budget and avoid threshold chatter',()=>{
 assert.deepEqual([0,6.4,14,26,38].map(z=>densityForZoom(z)),[0,4,8,16,24]);
 assert.equal(densityForZoom(12.2,4),4);
 assert.equal(densityForZoom(12.5,4),8);
 assert.equal(densityForZoom(12.01,8),8);
 assert.equal(densityForZoom(11.99,8),4);
 assert(terrainRasterBudget<1440*1920*4);
 assert.deepEqual(terrainBaseSize,[720,960]);
 for(const z of [6.4,12,24,38])for(const [width,height] of [[720,1440],[720,1288],[720,430]]){
  const view={z,width,height,left:123.4,top:567.8},density=densityForZoom(z);
  const tiles=visibleTerrainTiles(view,density);
  assert(tiles.length<=terrainTileLimit);
  assert(tiles.every(t=>t.x>=0&&t.y>=0&&t.x+t.w<=mapWidth&&t.y+t.h<=mapHeight));
 }
});
test('bounded cache fills one visible tile per frame, reuses hits, snaps joins, evicts and releases on rotation',()=>{
 const made=[],paints=[],draws=[];
 const cache=createTerrainCache(generateWorld(8),{
  makeCanvas(){const canvas={width:0,height:0,getContext:()=>({setTransform(){}})};made.push(canvas);return canvas;},
  paint(g,w,p){paints.push(p);}
 });
 const view={left:36.22,top:54.3,z:38,width:720,height:1288},ctx={drawImage(...args){draws.push(args);}};
 for(let i=0;i<12;i++){
  const before=cache.stats().builds;cache.draw(ctx,view);
  assert(cache.stats().builds-before<=1);
 }
 const needed=visibleTerrainTiles(view,24),ready=cache.stats();
 assert.equal(ready.builds,needed.length);
 draws.length=0;cache.draw(ctx,view);assert.equal(cache.stats().builds,ready.builds);
 assert.equal(draws.length,needed.length);
 for(const a of draws)for(const b of draws)if(a[6]===b[6]&&a[5]<b[5]&&b[5]-a[5]<a[7]+2)assert.equal(a[5]+a[7],b[5]);
 assert(paints.every(p=>p.region&&p.detail&&p.fine));
 for(let i=0;i<100;i++){
  cache.draw(ctx,{...view,left:i*9,top:i*11,z:[6.4,15,25,38][i%4]});
  assert(cache.stats().tiles<=terrainTileLimit);
  assert(cache.stats().bytes+720*960*4<=terrainRasterBudget);
 }
 assert(made.some(c=>c.width===0));
 cache.clear();assert.equal(cache.stats().tiles,0);assert(made.every(c=>c.width===0&&c.height===0));
});
test('terrain allocation failure leaves the overview and disables retry churn',()=>{
 let attempts=0;
 const cache=createTerrainCache(generateWorld(9),{makeCanvas(){attempts++;return {getContext:()=>null};}});
 const view={left:0,top:0,z:20,width:720,height:1288};
 for(let i=0;i<10;i++)cache.draw({drawImage(){assert.fail('no failed tile should be drawn');}},view);
 assert.equal(attempts,1);assert.equal(cache.stats().disabled,true);
});
test('region painting preserves crossing geometry and draws far fewer operations than the full-detail world',()=>{
 const variants=new Set();
 for(const archetype of rotation){
  const w=generateWorld(128,archetype),before=landscape(w),r=[...w.bridges][0],x=w.river[r]*20;
  const region={left:x-15,top:r*20-10,right:x+65,bottom:r*20+38};
  const full=recording(),local=recording();
  paintTerrain(full.ctx,w,{detail:true});
  paintTerrain(local.ctx,w,{detail:true,region});
  assert(local.calls.length<full.calls.length/8,archetype+': local '+local.calls.length+' full '+full.calls.length);
  // Bridge is rendered in world coordinates, same span and full walkable deck.
  const span=local.calls.find(v=>v[0]==='roundRect'&&v[3]===60&&v[4]===21.8);
  assert(span,archetype);
  assert.deepEqual(landscape(w),before);
  assert.equal(riverEdges(w)[r].right-riverEdges(w)[r].left,40);
  for(const row of w.bridges)variants.add(bridgeStyle(w,row));
 }
 assert.equal(variants.size,3);
});
