import test from 'node:test';
import assert from 'node:assert/strict';
import {tacticsFixture,auditTactics,tacticsTrial} from '../scripts/tactics-audit.js';
import {stats} from '../src/simulation.js';

test('tactics audit matches the draft stat bonuses and isolates preference effects',()=>{
 const args={key:'duelist',type:'rogue',size:3,teams:4,seed:6101,stacks:2};
 const control=tacticsFixture({...args,arm:'control'});
 const statOnly=tacticsFixture({...args,arm:'stats'});
 const module=tacticsFixture({...args,arm:'module'});
 const get=f=>f.players[0].squad[0];
 assert.deepEqual(control.players.map(p=>p.hp),module.players.map(p=>p.hp));
 assert.equal(new Set(control.players.map(p=>p.hp)).size,4);
 assert.deepEqual(get(control).weights,get(statOnly).weights);
 assert.deepEqual(get(module).mods,get(statOnly).mods);
 assert.equal(get(module).weights.isolation-get(control).weights.isolation,2);
 const speed=f=>stats({type:get(f).type,chassis:get(f)}).speed;
 assert.ok(Math.abs(speed(module)-speed(control)-9)<1e-8);
 assert.equal(tacticsFixture({...args,standings:'even'}).players.every(p=>p.hp===100),true);
});
test('tactics audit produces deterministic finite matched decision metrics',()=>{
 const args={key:'executioner',type:'ranged',size:1,teams:4,seed:6101,arm:'module'};
 const first=tacticsTrial(args);
 assert.deepEqual(tacticsTrial(args),first);
 assert.ok(first.actionFrames>0);
 assert.ok(first.missedAccessPct>=0&&first.missedAccessPct<=100);
 const report=auditTactics({keys:['hunter'],seeds:1,sizes:[1],teams:[2],standings:['even']});
 assert.equal(report.pairedRounds,3);
 for(const row of report.rows){
  assert.equal(row.n,1);
  assert.deepEqual(row.delta,row.preferenceDelta);
  assert.ok(Object.values(row.delta).every(Number.isFinite));
 }
});
