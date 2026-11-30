import test from 'node:test';
import assert from 'node:assert/strict';
import {createHealthTrails,drawHealthFill,healthImpact,healthBarShake} from '../src/browser/health-trail.js';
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

test('damage kicks the bar and lifts gold only, then settles; replay poses stay immutable',()=>{
 const h=createHealthTrails(),u={id:0,hp:100,maxHp:100},battle={time:0,units:[u]};h.reset(battle);
 battle.time=.1;u.hp=65;h.sync(battle);const pose=h.poses.get(0);
 assert.ok(pose.lift>0&&Math.abs(healthBarShake(pose))>0);
 const rects=[],ctx={fillRect(...args){rects.push([this.fillStyle,...args]);}};
 drawHealthFill(ctx,0,10,40,4,.65,pose,'#abcdef');
 assert.ok(rects[0][2]<10);assert.equal(rects[1][2],10);assert.equal(rects[1][3],26);
 battle.time=.4;h.sync(battle);assert.equal(h.poses.get(0).lift,0);assert.equal(h.poses.get(0).shake,0);assert.ok(pose.lift>0);
 assert.deepEqual(healthImpact(.3),{lift:0,shake:0});
});
test('tiny continuous damage does not shake the bar',()=>{
 const h=createHealthTrails(),u={id:0,hp:100,maxHp:100},battle={time:0,units:[u]};h.reset(battle);
 for(let i=1;i<20;i++){battle.time=i/30;u.hp-=1;h.sync(battle);assert.equal(h.poses.get(0).shake,0);}
});
