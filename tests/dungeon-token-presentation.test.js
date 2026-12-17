import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenMotionSnapshot,tokenRenderBattle} from '../src/browser/render-interpolation.js';
test('lightweight token interpolation preserves positions, discrete HP, discovery and route data without mutating snapshots',()=>{
 const a={tick:1,units:[{id:1,owner:0,hp:10,x:10,y:20},{id:2,owner:1,hp:10,x:30,y:40}],projectiles:[]};
 const prev=tokenMotionSnapshot(a);
 const b={tick:2,units:[{...a.units[0],x:14,hp:8,attack:{phase:'windup'},chassis:{mods:{}},navigation:{path:[{x:50,y:60}]}},{...a.units[1],x:100}],projectiles:[]},before=JSON.stringify(b);
 const r=tokenRenderBattle(prev,b,.5,new Set());
 assert.equal(r.units[0].x,12);assert.equal(r.units[0].hp,8);assert.equal(r.units[0].attack.phase,'windup');assert.equal(r.units[0].chassis,undefined);
 assert.deepEqual(r.units[0].navigation,b.units[0].navigation);assert.equal(r.units[1].x,100);assert.equal(r.units[1].actorOpacity,.45);assert.equal(JSON.stringify(b),before);
 assert.equal(tokenRenderBattle(prev,{...b,tick:4},.5).units[0].x,14);
});
