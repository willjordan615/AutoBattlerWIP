import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {ACTIVE_WORKLOADS} from '../src/dungeon-active-benchmark.js';
import {dungeonSnapshot} from '../src/browser/dungeon-worker-snapshot.js';
for(const benchmark of ACTIVE_WORKLOADS)test(benchmark+' uses active shared simulation',()=>{
 const run=createCourse(8127,{worldPreset:'benchmark150',benchmark});
 const b=run.battle;assert.equal(b.units.length,150);assert.equal(new Set(b.units.map(u=>u.id)).size,150);
 assert.equal(b.units.filter(u=>u.chassis.aiPolicy==='shambler').length,0);
 const start=b.units.map(u=>[u.x,u.y]);
 stepCourse(run);assert.equal(b.tick,1);
 const m=courseSummary(run).benchmarkMetrics;
 if(benchmark==='roaming'){assert.equal(m.traveling,150);assert.ok(b.units.filter((u,i)=>u.x!==start[i][0]||u.y!==start[i][1]).length>=135);}
 else{assert.ok(m.engaged>=135,JSON.stringify(m));assert.equal(new Set(b.units.map(u=>u.owner)).size,2);}
 const snap=dungeonSnapshot(run,{staticFields:true});assert.equal(snap.meta.benchmark,benchmark);assert.deepEqual(snap.meta.summary.benchmarkMetrics,m);
});
for(const benchmark of ACTIVE_WORKLOADS)test(benchmark+' has 1500 unique actors',()=>{
 const run=createCourse(8127,{worldPreset:'benchmark1500',benchmark});
 assert.equal(run.battle.units.length,1500);assert.equal(new Set(run.battle.units.map(u=>u.id)).size,1500);
});
