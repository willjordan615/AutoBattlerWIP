// Matched control: the same static terrain values with the original mutable
// representation (runtimeTerrainLayers rebuilds on every query).
import assert from 'node:assert/strict';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {courseSummary} from '../src/dungeon-course.js';
function run(worldPreset,cached){
 const course=createCourse(8127,{worldPreset,utilities:true,loadout:'utility',workload:'balanced'});
 if(!cached)course.battle.arena=structuredClone(course.battle.arena);
 for(let i=0;i<60;i++)stepCourse(course);
 const first=course.battle.tick,samples=[],start=performance.now();
 while(course.status==='exploring'&&course.battle.tick-first<240){
  const t=performance.now();stepCourse(course);samples.push(performance.now()-t);
 }
 const elapsed=performance.now()-start; samples.sort((a,b)=>a-b);
 const row={worldPreset,cached,actors:course.battle.units.length,ticks:course.battle.tick-first,tps:(course.battle.tick-first)*1000/elapsed,p95:samples[Math.ceil(samples.length*.95)-1]};
 const state=JSON.stringify({summary:courseSummary(course),units:course.battle.units.map(u=>[u.id,u.x,u.y,u.hp,u.facing,u.focus,u.attack,u.effects]),events:course.battle.events,progress:course.progress,discovered:[...course.discovered]});
 return {row,state};
}
for(const worldPreset of ['benchmark325','benchmark500']){
 for(const [repeat,order] of [[1,[false,true]],[2,[true,false]]]){
  const results=order.map(cached=>run(worldPreset,cached));
  assert.equal(results[0].state,results[1].state);
  for(const {row} of results)console.log('DUNGEON_TERRAIN_CACHE '+JSON.stringify({repeat,...row,parity:true}));
 }
}
