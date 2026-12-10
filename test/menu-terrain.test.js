import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,makeChassis} from '../src/simulation.js?v=engine-360-r16';
import {runtimeTerrainLayers,terrainActive} from '../src/engine/terrain.js?v=engine-360-r16';
import {createMenuTerrain,MENU_TERRAIN_TYPES,MENU_TERRAIN_SIZE} from '../src/browser/menu-terrain.js';
import {createMenuEncounter} from '../src/browser/menu-encounter.js';

test('doubling milestones bank exactly one patch each; placement and rolling cycle are independent',()=>{
 const battle={arena:ARENAS[0],units:[]},r=createMenuTerrain(battle);
 r.update(19);assert.equal(r.pending,0);assert.equal(r.tap(100,100,0),false);
 r.update(20);r.update(20);assert.equal(r.pending,1);
 r.update(160);assert.equal(r.pending,4);assert.equal(r.next,320);
 assert.ok(r.tap(300,200,1000));assert.equal(r.pending,3);
 const first=battle.arena.terrain[0];assert.deepEqual([first.x,first.y,first.w,first.h],[236,136,MENU_TERRAIN_SIZE,MENU_TERRAIN_SIZE]);
 assert.deepEqual(first.tags,['damage']);
 for(let i=1;i<=MENU_TERRAIN_TYPES.length;i++){
  assert.ok(r.tap(50,50,1000+i*1900));assert.equal(r.pending,3);assert.equal(r.count,1);
  assert.deepEqual([battle.arena.terrain[0].x,battle.arena.terrain[0].y],[236,136]);
 }
 assert.deepEqual(battle.arena.terrain[0].tags,['damage']);
 assert.ok(r.tap(999,-50,1000+MENU_TERRAIN_TYPES.length*1900+2001));assert.equal(r.count,2);
 assert.equal(r.pending,2);assert.deepEqual([battle.arena.terrain[1].x,battle.arena.terrain[1].y],[572,20]);
 assert.equal(ARENAS[0].terrain,undefined);
});

test('cycling changes the shared terrain cache and each encounter resets independently',()=>{
 const a=createMenuEncounter([makeChassis('bruiser')],1),b=createMenuEncounter([makeChassis('bruiser')],1);
 a.terrain.update(20);a.terrain.tap(350,250,0);
 const fire=runtimeTerrainLayers(a.battle.arena).regions[0];assert.equal(fire.damagePerSecond,12);
 a.terrain.tap(0,0,1000);const spikes=runtimeTerrainLayers(a.battle.arena).regions[0];
 assert.equal(spikes.periodic,true);assert.equal(terrainActive(spikes,0),false);assert.equal(terrainActive(spikes,1),true);
 a.terrain.tap(0,0,2000);assert.equal(runtimeTerrainLayers(a.battle.arena).regions[0].speedMultiplier,.5);
 a.terrain.tap(0,0,3000);assert.equal(runtimeTerrainLayers(a.battle.arena).regions[0].healingPerSecond,8);
 a.terrain.tap(0,0,4000);assert.equal(runtimeTerrainLayers(a.battle.arena).regions[0].blocksSight,true);
 assert.equal(b.terrain.count,0);assert.equal(b.terrain.pending,0);assert.equal(runtimeTerrainLayers(b.battle.arena),null);
});

test('spike visual follows the real periodic active window',async()=>{
 const {spikeFrame}=await import('../src/browser/menu-spike-art.js');
 const region={cycle:{period:3.5,active:1.25,offset:.5}};
 for(let i=0;i<9;i++){
  assert.equal(spikeFrame(region,.1,i),0);
  assert.equal(spikeFrame(region,1,i),8);
  assert.equal(spikeFrame(region,2,i),0);
  assert.equal(spikeFrame(region,4.5,i),8);
  assert.equal(spikeFrame(region,1,i,true),8);
  assert.equal(spikeFrame(region,2,i,true),0);
 }
});

import {emitMenuTerrain} from '../src/browser/menu-terrain.js';
import {createParticles,BUDGETS,PALETTES} from '../src/browser/vfx-particles.js';
test('terrain emits bounded palette-specific particles inside its footprint, respects reduced motion and clears on cycling',()=>{
 for(const [tag,palette] of [['damage','ember'],['slow','frost'],['beneficial','emerald'],['obscure','mist']]){
  const p=createParticles(),region={x:100,y:120,w:128,h:128,tags:[tag]},b={arena:{terrain:[region]},time:0,tick:0,units:[],visualEvents:[]};
  for(let i=0;i<60;i++){b.tick=i;b.time=i/30;p.sync(b,{qualityFps:20});emitMenuTerrain(p,b,{qualityFps:20});}
  assert.ok(p.active.length>0);assert.ok(p.active.length<=BUDGETS[20]*.4+8);
  assert.ok(p.active.every(q=>q.terrainRegion===region&&Object.values(PALETTES[palette]).includes(q.color)));
  p.clearTerrain();assert.equal(p.active.length,0);emitMenuTerrain(p,b,{qualityFps:20},true);assert.equal(p.active.length,0);
 }
 assert.deepEqual(BUDGETS,{20:100,30:300,60:600});
});

import {terrainContains,terrainInterval,terrainAt,terrainRouteCost} from '../src/engine/terrain.js?v=engine-360-r16';
import {clearLine} from '../src/engine/geometry.js?v=engine-360-r16';
test('courtyard circles exclude corners, use the same radius for routes and sight',()=>{
 const b=createMenuEncounter([makeChassis('bruiser')],1);b.terrain.update(20);b.terrain.tap(200,200,0);
 const r=runtimeTerrainLayers(b.battle.arena).regions[0];assert.equal(r.shape,'circle');assert.equal(r.w,128);assert.equal(r.h,128);
 assert.equal(terrainContains({x:136,y:136},r),false);assert.equal(terrainContains({x:200,y:136},r),true);
 assert.equal(terrainAt(b.battle.arena,{x:138,y:138},0).length,0);assert.equal(terrainAt(b.battle.arena,{x:200,y:200},0).length,1);
 assert.deepEqual(terrainInterval({x:100,y:200},{x:300,y:200},r),[.18,.82]);
 assert.equal(terrainInterval({x:136,y:137},{x:138,y:136},r),null);
 assert.equal(terrainRouteCost({x:136,y:137},{x:138,y:136},[r]),Math.sqrt(5));
 for(let i=1;i<=4;i++)b.terrain.tap(200,200,i*100);
 assert.equal(clearLine({x:136,y:137},{x:138,y:136},b.battle.arena),true);
 assert.equal(clearLine({x:160,y:200},{x:240,y:200},b.battle.arena),false);
});


test('terrain selection shows real type only within rolling two-second window',()=>{
 const r=createMenuTerrain({arena:ARENAS[0],units:[]});assert.equal(r.selection(0),null);r.update(20);
 for(const [i,name] of MENU_TERRAIN_TYPES.entries()){
  const t=100+i*1900;assert.ok(r.tap(300,200,t));assert.equal(r.selection(t),name);assert.equal(r.selection(t+2000),name);assert.equal(r.count,1);
 }
 assert.equal(r.selection(9701),null);assert.equal(r.tap(300,200,9701),false);assert.equal(r.selection(9701),null);
});
test('terrain selection uses top center and actual selected name',async()=>{
 const {drawMenuTerrainSelection}=await import('../src/browser/menu-terrain.js');
 const calls=[],ctx={canvas:{width:360},save(){},restore(){},setTransform(...a){calls.push(a)},strokeText(...a){calls.push(a)},fillText(...a){calls.push(a)}};
 drawMenuTerrainSelection(ctx,null);assert.equal(calls.length,0);
 drawMenuTerrainSelection(ctx,'spikes');assert.equal(ctx.textAlign,'center');
 assert.deepEqual(calls,[[.5,0,0,.5,0,0],['Spikes',360,12],['Spikes',360,12]]);
});
