import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {createDescent,advanceDepth} from '../src/dungeon-descent.js';
import {arenaWidth,arenaHeight} from '../src/engine/world-bounds.js';
import {visibleActor} from '../src/browser/viewport-culling.js';
import {bound,STEP} from '../src/simulation.js';

test('expanded existing circuit uses one continuous world and unique legal resident identities',()=>{
 for(const [worldPreset,scale,residents] of [['expanded',2,24],['large',3,60],['stress',4,96],['benchmark150',5,147],['benchmark225',6,222],['benchmark325',7,322],['benchmark500',9,497]]){
  const run=createCourse(8127,{worldPreset,workload:'local'}),b=run.battle;
  assert.equal(arenaWidth(b.arena),720*scale);
  assert.equal(arenaHeight(b.arena),520*scale);
  assert.equal(b.units.length,residents+3);
  assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
  assert.equal(new Set(b.units.map(u=>u.x+','+u.y)).size,b.units.length);
  assert.equal(b.workloadPolicy.mode,'local');
  for(const u of b.units){
   const old={x:u.x,y:u.y};
   bound(u,b.arena);assert.deepEqual({x:u.x,y:u.y},old);
  }
  assert.ok(b.units.some(u=>u.x>720&&u.owner===1));
  assert.ok(b.units.some(u=>u.y>520&&u.owner===1));
 }
});

test('expanded descent carries configuration between floors and advances every resident on the shared clock',()=>{
 const run=createDescent(8127,{worldPreset:'expanded',workload:'local'});
 const b=run.battle;
 const resident=b.units.find(u=>u.owner===1&&u.x>720);
 stepDescentClock();
 function stepDescentClock(){stepCourse(run);assert.equal(b.tick,1);assert.equal(b.time,STEP);assert.equal(resident.stateTime,b.time);}
 run.status='complete';assert.ok(advanceDepth(run));
 assert.equal(run.worldPreset,'expanded');
 assert.equal(run.battle.workloadPolicy.mode,'local');
 assert.equal(run.battle.units.length,27);
});

test('world cameras cull only presentation at ordinary zoom',()=>{
 const camera={left:720,top:520,zoom:1,world:true},canvas={width:720,height:520};
 assert.equal(visibleActor({x:100,y:100},camera,canvas),false);
 assert.equal(visibleActor({x:800,y:600},camera,canvas),true);
 assert.equal(visibleActor({x:100,y:100},{...camera,world:false},canvas),true);
});
