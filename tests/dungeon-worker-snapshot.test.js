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

import {encodeDungeonTransfer,decodeDungeonTransfer} from '../src/browser/dungeon-worker-transfer.js';
test('transfer snapshot round trip preserves all projected fields and reuses returned storage',()=>{
 const run=createCourse(8127,{worldPreset:'benchmark150'});
 for(let i=0;i<30;i++)stepCourse(run);
 const original=dungeonSnapshot(run,{staticFields:true});
 const first=encodeDungeonTransfer(original),buffer=first.unitNumbers;
 const sent=structuredClone(first,{transfer:[buffer]});
 assert.equal(buffer.byteLength,0);
 const decoded=decodeDungeonTransfer(sent);
 assert.deepEqual(decoded,original);
 const returned=structuredClone(sent.unitNumbers,{transfer:[sent.unitNumbers]});
 const next=encodeDungeonTransfer(original,returned);
 assert.equal(next.unitNumbers,returned);
 assert.deepEqual(decodeDungeonTransfer(next),original);
});
test('numeric masks preserve null, undefined, negative zero, infinity and bit 31',()=>{
 const units=[{id:1,owner:0,x:-0,y:Infinity,hp:NaN,focus:null,attackElapsed:0.125},{id:2,x:undefined,hp:0,attackElapsed:null}];
 const original={battle:{units},meta:{}};
 assert.deepEqual(decodeDungeonTransfer(structuredClone(encodeDungeonTransfer(original))),original);
});
