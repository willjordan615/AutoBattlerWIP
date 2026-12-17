import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {dungeonSnapshot} from '../src/browser/dungeon-worker-snapshot.js';
test('worker presentation packets are cloneable and preserve authoritative pose/HP without RNG or checkpoints functions',()=>{
 const run=createCourse(8127,{worldPreset:'benchmark150'});
 for(let i=0;i<8;i++)stepCourse(run);
 const snapshot=structuredClone(dungeonSnapshot(run,{staticFields:true}));
 assert.equal(snapshot.battle.tick,run.battle.tick);
 assert.deepEqual(snapshot.battle.units.map(u=>[u.id,u.x,u.y,u.hp]),run.battle.units.map(u=>[u.id,u.x,u.y,u.hp]));
 assert.deepEqual(snapshot.meta.summary,courseSummary(run));
 assert.equal(snapshot.meta.layout.checkpoints.length,run.layout.checkpoints.length);
 assert.equal(snapshot.battle.random,undefined);
 assert.equal(dungeonSnapshot(run).battle.arena,undefined);
});
