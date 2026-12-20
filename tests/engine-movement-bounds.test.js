import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {movementBoundMetrics} from '../src/engine/packed-bound-kernel.js?v=engine-360-r16';
function trace(seed,benchmark,mode){
 const c=createCourse(seed,{worldPreset:'benchmark100',benchmark,utilities:true,workload:'balanced'});
 c.battle.movementBoundPruning=mode;c.battle.movementBoundMetrics=true;
 const frames=[];for(let i=0;i<30;i++){
  stepCourse(c);frames.push(c.battle.units.map(u=>[u.id,u.x,u.y,u.hp,u.focus,u.cd,u.attack?.phase]));
 }
 assert.equal(c.battle.tick,30);return {frames,metrics:movementBoundMetrics(c.battle)};
}
test('dense movement bounds reject provably losing candidates without changing fighter decisions',()=>{
 for(const seed of [71,8127]){
  const a=trace(seed,'ffa-concentrated',false),b=trace(seed,'ffa-concentrated','verify');
  assert.deepEqual(b.frames,a.frames);assert.ok(b.metrics?.pruned>0);assert.ok(b.metrics.rowsSkipped>b.metrics.pruned);
 }
});
test('distributed FFA retains exact decisions with production candidate rejection enabled',()=>{
 const a=trace(8127,'ffa-distributed',false),b=trace(8127,'ffa-distributed',undefined);
 assert.deepEqual(b.frames,a.frames);
});
