import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,bound,distance,stats} from '../src/simulation.js';
import {createCourse,stepCourse,courseGoal,courseSummary,COURSE_ARENA,COURSE_ENEMIES,COURSE_CHECKPOINTS,COURSE_BRIDGES} from '../src/dungeon-course.js';
import {recoverClearance,physicalLineClear} from '../src/engine/navigation.js?v=engine-360-r16';
import {defineTerrain,terrainActive} from '../src/engine/terrain.js?v=engine-360-r16';
import {perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';
test('expedition has all resident enemies and all eight terrain tags at tick zero',()=>{
 const run=createCourse(),b=run.battle;
 assert.equal(b.arena,COURSE_ARENA);
 assert.equal(b.units.length,3+COURSE_ENEMIES.length);
 assert.equal(new Set(b.arena.terrain.flatMap(o=>o.tags)).size,8);
 for(const u of b.units){
  const p={...u};bound(p,b.arena);assert.equal(distance(u,p),0);
  if(u.owner===1){assert.equal(u.hp,10);assert.equal(stats(u).speed,24);}
  assert.equal(perceivedOpponents(b,u).length,0);
 }
 const before=b.units.filter(u=>u.owner===1).map(u=>({x:u.x,y:u.y}));
 stepCourse(run);
 assert.deepEqual(b.units.filter(u=>u.owner===1).map(u=>({x:u.x,y:u.y})),before);
 assert.ok(b.units.filter(u=>u.owner===0).some(u=>u.x>80));
});
test('local awareness is opt-in and respects walls and distance',()=>{
 const b=createCourse().battle,u=b.units[0],e=b.units[3];
 u.x=350;u.y=120;e.x=350;e.y=240;
 assert.ok(!perceivedOpponents(b,u).includes(e));
 e.x=360;e.y=120;assert.ok(perceivedOpponents(b,u).includes(e));
 e.x=610;e.y=120;assert.ok(!perceivedOpponents(b,u).includes(e));
 delete b.exploration;assert.ok(perceivedOpponents(b,u).includes(e));
});
test('continuous expedition traverses all halls using real combat without resetting opponents or time',()=>{
 const run=createCourse(),b=run.battle,initial=b.units.slice();
 for(let i=0;i<5401&&run.status==='exploring';i++){
  const time=b.time;stepCourse(run);
  assert.equal(run.battle,b);
  assert.ok(b.time>time);
  assert.equal(b.units.length,initial.length);
  for(const [j,u] of b.units.entries())assert.equal(u,initial[j]);
 }
 const summary=courseSummary(run);
 const detail=JSON.stringify({summary,status:run.status,progress:run.progress,units:b.units.map(u=>({id:u.id,x:u.x,y:u.y,hp:u.hp,focus:u.focus,nav:u.navigation?.path?.[0],route:u.assistedRoute?.steps?.[0]}))});
 assert.equal(run.status,'complete',detail);
 assert.ok(summary.discovered>=4,detail);
 assert.ok(summary.defeated>=3,detail);
 assert.equal(summary.checkpoints,COURSE_CHECKPOINTS.length,detail);
 assert.ok(summary.wakePatches>0,detail);
 for(const u of b.units.filter(u=>u.owner===0&&u.hp>0))assert.ok(distance(u,courseGoal(u.id))<=3);
});

test('bridge is walkable through the pit using standard movement geometry',()=>{
 const bridge=COURSE_BRIDGES[0],mid=bridge.y+bridge.h/2;
 const a={x:bridge.x-30,y:mid},b={x:bridge.x+bridge.w+30,y:mid};
 assert.ok(physicalLineClear(a,b,COURSE_ARENA,18,true));
 assert.equal(physicalLineClear({...a,y:45},{...b,y:45},COURSE_ARENA,18,true),false);
});
test('shared clearance recovery releases a fighter nudged into a bridge safety margin',()=>{
 const b=createCourse().battle,u=b.units[2];
 Object.assign(u,{x:415.2170003292652,y:118.0011619663697});
 assert.equal(physicalLineClear(u,u,b.arena,14,true),false);
 const dir=recoverClearance(b,u,stats(u).speed*STEP);
 assert.ok(dir&&dir.y<0,JSON.stringify(dir));
 const p={x:u.x+dir.x*stats(u).speed*STEP,y:u.y+dir.y*stats(u).speed*STEP};
 assert.ok(physicalLineClear(p,p,b.arena,14,true));
 assert.ok(physicalLineClear(u,p,b.arena,14,false));
});
test('traps activate independently using normal periodic terrain rules',()=>{
 const traps=COURSE_ARENA.terrain.filter(z=>z.tags.includes('periodic')).map(defineTerrain);
 assert.equal(traps.length,2);
 assert.notEqual(traps[0].cycle.period,traps[1].cycle.period);
 assert.ok(terrainActive(traps[0],1));assert.equal(terrainActive(traps[1],1),false);
 assert.equal(terrainActive(traps[0],3),false);assert.ok(terrainActive(traps[1],3));
});
