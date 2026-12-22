import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld} from '../src/expedition/world.js';
import {rotation,archetypeAt} from '../src/expedition/archetypes.js';
import {deploy} from '../src/expedition/travel.js';
import {navigationPath,physicalLineClear} from '../src/engine/navigation.js';
import {createWorld} from '../server/extraction-world.js';

test('shared six-map rotation reproduces server geography and physical routes',()=>{
 assert.equal(new Set(rotation).size,6);
 for(const [i,name] of rotation.entries()){
  const epoch=333000+i,r=createWorld(epoch),w=r.world;
  assert.equal(w.archetype,name);
  assert.deepEqual(w,generateWorld(r.seed,archetypeAt(epoch+6)));
  const gate=w.sites.find(s=>s.kind==='exit').id;
  for(const s of w.sites.filter(s=>s.kind==='start')){
   for(const id of [gate,...w.rooms.map(room=>room.plan.lot)]){
    let from=deploy(s.id);
    const path=navigationPath(from,deploy(id),r.arena,21);
    assert(path?.length,name);
    for(const to of path){
     assert(physicalLineClear(from,to,r.arena,21,true),name);
     from=to;
    }
    assert.equal(from.x,deploy(id).x);
    assert.equal(from.y,deploy(id).y);
   }
  }
 }
});
