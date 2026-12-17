import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {createDescent,advanceDepth} from '../src/dungeon-descent.js';
import {arenaWidth,arenaHeight} from '../src/engine/world-bounds.js';
import {visibleActor} from '../src/browser/viewport-culling.js';
import {bound,STEP} from '../src/simulation.js';

test('expanded existing circuit uses one continuous world and unique legal resident identities',()=>{
 for(const [worldPreset,scale,residents] of [['expanded',2,24],['large',3,60],['stress',4,96],['benchmark150',5,147],['benchmark225',6,222],['benchmark325',7,322],['benchmark500',9,497],['benchmark750',11,747],['benchmark1000',13,997],['benchmark1250',15,1247],['benchmark1500',16,1497]]){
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

import {runtimeTerrainLayers,terrainLayers} from '../src/engine/terrain.js?v=engine-360-r16';
import {immutableDungeonArena} from '../src/dungeon-world.js';
test('scaled terrain uses immutable cached layers; mutable controls remain live',()=>{
 const {battle:{arena}}=createCourse(8127,{worldPreset:'benchmark325'});
 assert.ok(Object.isFrozen(arena.terrain)&&arena.terrain.every(Object.isFrozen));
 assert.ok(arena.terrain.every(o=>Object.isFrozen(o.tags)&&Object.isFrozen(o.properties)&&(!o.cycle||Object.isFrozen(o.cycle))));
 const layers=runtimeTerrainLayers(arena);
 assert.equal(runtimeTerrainLayers(arena),layers);
 assert.deepEqual(layers,terrainLayers(arena));
 const clone=structuredClone(arena);
 const old=runtimeTerrainLayers(clone);clone.terrain[0].x+=1;
 assert.notEqual(runtimeTerrainLayers(clone).regions[0].x,old.regions[0].x);
 const restored=immutableDungeonArena(clone);
 assert.equal(runtimeTerrainLayers(restored),runtimeTerrainLayers(restored));
 assert.deepEqual(runtimeTerrainLayers(restored),terrainLayers(clone));
});
test('cached and mutable scaled terrain produce identical seeded course state',()=>{
 const options={worldPreset:'benchmark325',utilities:true,loadout:'utility'};
 const cached=createCourse(8127,options),control=createCourse(8127,options);
 control.battle.arena=structuredClone(control.battle.arena);
 const view=run=>JSON.stringify({tick:run.battle.tick,status:run.status,units:run.battle.units.map(u=>[u.id,u.x,u.y,u.hp,u.facing,u.focus,u.attack,u.intent,u.moveDecision,u.effects,u.mobilityCd,u.reactionCd]),progress:run.progress,events:run.battle.events,visual:run.battle.visualEvents,discovered:[...run.discovered],telemetry:run.battle.moduleTelemetry});
 for(let i=0;i<180;i++){stepCourse(cached);stepCourse(control);assert.equal(view(cached),view(control),'tick '+i);}
});

test('cached immutable terrain invalidates on array replacement and preserves mutable fallback',()=>{
 const region=Object.freeze({x:0,y:0,w:40,h:40,tags:Object.freeze(['slow'])});
 const arena={terrain:Object.freeze([region]),obstacles:Object.freeze([])};
 const first=runtimeTerrainLayers(arena);
 assert.equal(runtimeTerrainLayers(arena),first);
 arena.obstacles=Object.freeze([Object.freeze({x:10,y:10,w:10,h:10})]);
 const second=runtimeTerrainLayers(arena);assert.notEqual(second,first);
 assert.equal(second.movement.length,1);
 arena.terrain=[{...region}];arena.terrain[0].x=25;
 assert.equal(runtimeTerrainLayers(arena).regions[0].x,25);
 arena.terrain[0].x=50;assert.equal(runtimeTerrainLayers(arena).regions[0].x,50);
 arena.terrain=Object.freeze([Object.freeze({...region,x:75})]);
 assert.equal(runtimeTerrainLayers(arena).regions[0].x,75);
 assert.equal(runtimeTerrainLayers(arena),runtimeTerrainLayers(arena));
});
