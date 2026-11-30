import test from 'node:test';
import assert from 'node:assert/strict';
import {createHealthTrails,drawHealthFill} from '../src/browser/health-trail.js';
test('HP damage leaves a brief delayed segment, healing and new rounds clear it',()=>{
 const h=createHealthTrails(),u={id:0,hp:100,maxHp:100},battle={time:0,units:[u]};
 h.reset(battle);u.hp=60;battle.time=.1;h.sync(battle);assert.equal(h.values.get(0),1);
 battle.time=.2;h.sync(battle);assert.equal(h.values.get(0),1);
 battle.time=.4;h.sync(battle);assert.ok(h.values.get(0)>.6&&h.values.get(0)<1);
 battle.time=.7;h.sync(battle);assert.ok(Math.abs(h.values.get(0)-.6)<1e-7);
 u.hp=75;battle.time=.8;h.sync(battle);assert.equal(h.values.get(0),.75);
 h.reset(null);assert.equal(h.values.size,0);
});
test('repeated small damage does not hold the original full bar indefinitely',()=>{
 const h=createHealthTrails(),u={id:0,hp:100,maxHp:100},battle={time:0,units:[u]};h.reset(battle);
 for(let i=1;i<=30;i++){battle.time=i/30;u.hp-=1;h.sync(battle);}
 assert.ok(h.values.get(0)>=.7&&h.values.get(0)<.9);
});
test('actual fill is exact, delayed fill sits only beyond actual HP',()=>{
 const rects=[],ctx={fillRect(...args){rects.push([this.fillStyle,...args]);}};
 drawHealthFill(ctx,0,0,40,4,.5,.75,'#abcdef');
 assert.deepEqual(rects,[['#e9ce96',20,0,10,4],['#abcdef',0,0,20,4]]);
});
