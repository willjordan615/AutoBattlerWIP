import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {ACTIVE_WORKLOADS,FFA_WORKLOADS} from '../src/dungeon-active-benchmark.js';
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

test('primary 3 vs 1497 uses ordinary full-capability fighters',()=>{
 const run=createCourse(8127,{worldPreset:'benchmark1500',residentProfile:'full',utilities:true});
 const residents=run.battle.units.filter(u=>u.owner===1);
 assert.equal(residents.length,1497);assert.equal(run.battle.units.filter(u=>u.owner===0).length,3);
 for(const u of residents){assert.equal(u.chassis.aiPolicy,undefined);assert.equal(u.bodyModOverride,undefined);assert.equal(u.squadSize,3);assert.equal(u.awarenessDistance,200);assert.ok(u.maxHp>20);assert.ok(u.chassis.modules.length>0);}
 assert.equal(new Set(residents.map(u=>u.chassis)).size,1497);
 assert.equal(dungeonSnapshot(run).meta.residentProfile,'full');
});
test('optional detailed diagnostics do not alter primary expedition results',()=>{
 const options={worldPreset:'benchmark150',residentProfile:'full',utilities:true};
 const a=createCourse(8127,options),b=createCourse(8127,{...options,diagnostics:false});
 const view=r=>JSON.stringify(r.battle.units.map(u=>[u.id,u.x,u.y,u.hp,u.focus,u.attack,u.move,u.intent,u.effects,u.mobilityCd,u.reactionCd]));
 for(let i=0;i<30;i++){stepCourse(a);stepCourse(b);assert.equal(view(a),view(b),'tick '+i);}
});

for(const benchmark of FFA_WORKLOADS)test(benchmark+' has 1500 independent equipped standard fighters',()=>{
 const run=createCourse(8127,{worldPreset:'benchmark1500',benchmark,utilities:true});
 const b=run.battle;assert.equal(b.units.length,1500);assert.equal(b.players.length,1500);assert.equal(new Set(b.units.map(u=>u.owner)).size,1500);assert.equal(new Set(b.units.map(u=>u.id)).size,1500);assert.equal(new Set(b.units.map(u=>u.chassis)).size,1500);assert.equal(b.exploration,undefined);
 for(const u of b.units){assert.equal(u.chassis.aiPolicy,undefined);assert.equal(u.squadSize,1);assert.ok(u.chassis.modules.length>0);assert.ok(u.hp>0);assert.equal(u.appearanceOwner,u.owner===0?0:1+(u.owner-1)%3);}
 const snap=dungeonSnapshot(run,{staticFields:true});assert.equal(new Set(snap.battle.units.map(u=>u.owner)).size,1500);assert.equal(new Set(snap.battle.units.map(u=>u.appearanceOwner)).size,4);
});
for(const benchmark of FFA_WORKLOADS)test(benchmark+' runs ordinary FFA targeting and deterministic shared ticks',()=>{
 const options={worldPreset:'benchmark36',benchmark,utilities:true};const a=createCourse(8127,options),b=createCourse(8127,options);
 const view=r=>r.battle.units.map(u=>[u.id,u.owner,u.x,u.y,u.hp,u.focus,u.attack,u.cast]);
 for(let i=0;i<3;i++){stepCourse(a);stepCourse(b);assert.deepEqual(view(a),view(b));}
 assert.equal(a.battle.tick,3);const metrics=courseSummary(a).benchmarkMetrics;assert.ok(metrics.engaged>=32,JSON.stringify(metrics));
 for(const u of a.battle.units)if(u.focus!=null)assert.notEqual(a.battle.units.find(v=>v.id===u.focus)?.owner,u.owner);
 assert.equal(dungeonSnapshot(a).meta.benchmark,benchmark);
});
