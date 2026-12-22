import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join} from '../server/extraction-world.js';
import {guardianEncounter,updateEvents,eventDeaths,eventGoals} from '../server/extraction-events.js';
import {deploy} from '../src/expedition/travel.js';
import {fullIntelligencePopulation} from '../src/dungeon-tick-rate.js';
import {spotted} from '../src/expedition/cover.js';

test('authored guardian groups share a window with independent AI, placement and rewards',()=>{
 const r=createWorld(18),e=r.dynamic.plan.find(e=>e.kind==='warden');
 const a=join(r,'a',{goal:r.world.sites[0].id});
 const home=deploy(e.site);
 for(const [i,u] of a.team.entries())Object.assign(u,{x:home.x+1050+i*60,y:home.y});
 r.clock=r.state.time=e.start+1;
 const kinds=['warden','oracle','warden'];
 r.dynamic.plan=guardianEncounter(e,kinds);
 updateEvents(r);updateEvents(r);eventGoals(r);
 const group=r.state.units.filter(u=>u.eventKind);
 assert.deepEqual(group.map(u=>u.eventKind),kinds);
 assert.equal(fullIntelligencePopulation(r.state),6);
 for(const u of group){
  assert.ok(!spotted(r.arena,a.team,u));
  assert.ok(r.state.exploration.goals[u.id]);
 }
 assert.equal(new Set(group.map(u=>[u.x,u.y].join())).size,3);
 for(const u of group){
  u.hp=0;
  eventDeaths(r,[u]);eventDeaths(r,[u]);
  r.state.units=r.state.units.filter(v=>v!==u);
  updateEvents(r);
 }
 assert.equal(r.dynamic.actors.size,0);
 assert.equal(r.dynamic.completed.size,3);
 assert.equal(r.stock.drops.length,3);
 assert.throws(()=>guardianEncounter(e,['carrier']));
});
