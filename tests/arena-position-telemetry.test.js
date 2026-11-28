import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaObserver,mergeReports,summarizeArena} from '../scripts/arena-position-telemetry.js';
import {ARENAS,STEP,spawn,tick,makeChassis} from '../src/simulation.js';
const setup=()=>spawn([0,1].map(i=>({name:'P'+i,hp:100,squad:[makeChassis('ranged')]})),ARENAS[0],44);
test('position observer detects inaccessible wall positions and records grid occupancy',()=>{
 const b=setup(),[a,e]=b.units;Object.assign(a,{x:35,y:35,focus:e.id});Object.assign(e,{x:650,y:400,focus:a.id});
 b.tick=3;const o=createArenaObserver();o.sample(b);
 const r=o.report().groups['Open Arena / ranged'];
 assert.equal(r.samples,2);assert.equal(r.nearWall,1);assert.equal(r.nearCorner,1);assert.equal(r.wallNoAccess,1);assert.equal(r.access,0);
 assert.equal(r.heat.reduce((s,x)=>s+x,0),2);
 assert.equal(mergeReports([o.report(),o.report()]).groups['Open Arena / ranged'].samples,4);
 assert.equal(summarizeArena(o.report())['Open Arena / ranged'].wallPct,50);
});
test('spatial telemetry never mutates the simulation or consumes random values',()=>{
 const a=setup(),b=setup(),o=createArenaObserver();
 for(let i=0;i<90;i++){tick(a,STEP);tick(b,STEP);o.sample(b);}
 o.end(b);assert.deepEqual(b.units,a.units);assert.equal(a.random(),b.random());
});

test('sustained circling without access is distinct from productive movement',()=>{
 const b=setup(),[a,e]=b.units,o=createArenaObserver();Object.assign(e,{x:360,y:260,focus:a.id});a.focus=e.id;
 for(let i=0;i<=40;i++){b.tick=i*3;b.time=i*.1;const angle=i*.04;a.x=360+170*Math.cos(angle);a.y=260+170*Math.sin(angle);o.sample(b);}
 const r=o.report().groups['Open Arena / ranged'];assert.equal(r.orbitEpisodes,1);assert.ok(r.orbitSamples>0);
});
test('stationary indecision is not confused with deliberate holding',()=>{
 const b=setup(),[a,e]=b.units,o=createArenaObserver();Object.assign(a,{x:90,y:90,focus:e.id});Object.assign(e,{x:600,y:400,focus:a.id,holdingPosition:true});
 for(let i=0;i<=40;i++){b.tick=i*3;b.time=i*.1;o.sample(b);}
 const r=o.report().groups['Open Arena / ranged'];assert.equal(r.indecisionEpisodes,1);assert.ok(r.indecisionSamples>0);assert.equal(r.orbitEpisodes,0);
});

test('exposed idle counts an unproductive hold but exempts attack commitments and stuns',()=>{
 const b=spawn([0,1].map((i)=>({name:'P'+i,hp:100,squad:[makeChassis(i?'ranged':'bruiser')]})),ARENAS[0],42);
 const [a,e]=b.units;Object.assign(a,{x:180,y:200,focus:e.id,holdingPosition:true});Object.assign(e,{x:290,y:200,focus:a.id});
 const o=createArenaObserver();
 for(let i=0;i<=10;i++){b.tick=i*3;b.time=i*.1;o.sample(b);}
 const r=o.report().groups['Open Arena / bruiser'];assert.equal(r.exposedIdleEpisodes,1);assert.ok(r.exposedIdleSamples>0);
 assert.ok(o.report().groups['Open Arena / ranged'].stationaryExposedSamples===0);
 const safe=createArenaObserver();
 for(let i=0;i<=10;i++){b.tick=i*3;b.time=i*.1;a.ricochetStunUntil=2;safe.sample(b);}
 assert.equal(safe.report().groups['Open Arena / bruiser'].exposedIdleEpisodes,0);
});
