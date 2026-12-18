import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpatialGrid} from '../src/engine/spatial-grid.js?v=engine-360-r16';
import {actorClearance,clearanceContext} from '../src/engine/navigation.js?v=engine-360-r16';
import {makeChassis} from '../src/engine/stats.js?v=engine-360-r16';
import {resolveCollision} from '../src/engine/collision.js?v=engine-360-r16';
import {ARENAS} from '../src/engine/config.js?v=engine-360-r16';
test('grid covers all rectangle candidates at negative and positive boundaries, ordered after updates',()=>{
 const points=Array.from({length:100},(_,i)=>({x:(i*71)%700-140,y:(i*43)%520-100}));
 const grid=createSpatialGrid(points);
 for(let k=0;k<25;k++){
  const i=k*3;points[i]={x:k*64-128,y:64-k*3};grid.update(i,points[i]);
  for(const radius of [0,1,64,99,10000]){
   const q=points[(i+5)%points.length],after=k-1,actual=grid.query(q,radius,after);
   assert.deepEqual(actual,[...new Set(actual)].sort((a,b)=>a-b));
   assert.ok(actual.every(j=>j>after));
   for(let j=after+1;j<points.length;j++)if(Math.abs(points[j].x-q.x)<=radius&&Math.abs(points[j].y-q.y)<=radius)assert.ok(actual.includes(j));
  }
 }
});
function fixture(n){
 const types=['bruiser','rogue','ranged'];
 return {arena:ARENAS[0],time:2,units:Array.from({length:n},(_,id)=>{const type=types[id%3],chassis=makeChassis(type);return {id,owner:id%4,type,chassis,hp:100,maxHp:100,x:45+(id*37)%640,y:45+(id*41)%430,intent:{x:(id%3-1)*.7,y:(id%5-2)*.3},stateTime:2,squadSize:3};})};
}
test('indexed projected clearance exactly matches exhaustive pressure',()=>{
 for(const n of [12,24,60,120]){
  const state=fixture(n);state.units[2].hp=0;state.units[3].chassis.mods.growth=1;
  for(const u of state.units.slice(0,4)){
   const context=clearanceContext(state,u);
   for(const seconds of [0,.8/30,.35,1])for(const p of state.units)assert.equal(context(p,seconds),actorClearance(state,u,p,seconds));
  }
 }
});
test('indexed collisions deterministic in dense overlapping clusters',()=>{
 const a=fixture(60);
 for(const [i,u] of a.units.entries()){u.x=62+(i%9)*4;u.y=62+Math.floor(i/9)*4;}
 a.diagnostics={};
 const b=structuredClone(a);
 resolveCollision(a);resolveCollision(b);
 assert.deepEqual(a,b);assert.ok(a.diagnostics.collisions>0);
});
test('bounded synchronous clearance retains exact original contributions and falls back outside sweep',()=>{
 const state=fixture(150);
 for(const [i,u] of state.units.entries()){u.x*=4;u.y*=4;if(i%7===0)u.chassis.mods.speed=10;if(i%9===0)u.chassis.mods.growth=1;}
 for(const u of state.units.slice(0,12)){
  const context=clearanceContext(state,u,{radius:85,seconds:.35});
  for(const seconds of [0,.8/30,.35,.36,1,-.1])for(const dx of [-86,-85,-25,0,25,85,86])for(const dy of [-85,0,85]){
   const point={x:u.x+dx,y:u.y+dy};
   assert.equal(context(point,seconds),actorClearance(state,u,point,seconds));
  }
 }
});
