import test from 'node:test';
import assert from 'node:assert/strict';
import {tacticsFixture,auditTactics,tacticsTrial,benchmarkTactics,TACTICS_CANDIDATES} from '../scripts/tactics-audit.js';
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

test('candidate weights and actual legal alternative picks are isolated',()=>{
 const args={type:'rogue',size:1,teams:4,seed:7101};
 const base=tacticsFixture({...args,key:'hunter',arm:'control'}).players[0];
 const tactic=tacticsFixture({...args,key:'combatSense',arm:'candidate'}).players[0];
 assert.deepEqual(tactic.squad[0].mods,base.squad[0].mods);
 for(const [k,v] of Object.entries(TACTICS_CANDIDATES.combatSense))
  assert.ok(Math.abs(tactic.squad[0].weights[k]-base.squad[0].weights[k]-v)<1e-9);
 const recruit=tacticsFixture({...args,key:'bruiser',arm:'reference'}).players[0];
 assert.equal(recruit.squad.length,2);
 assert.equal(recruit.squad[1].type,'bruiser');
 const dash=tacticsFixture({...args,key:'dash',arm:'reference'}).players[0].squad[0];
 assert.equal(dash.mods.dash,1);
 assert.ok(dash.passives.includes('dash'));
 assert.throws(()=>tacticsFixture({...args,size:3,key:'rogue',arm:'reference'}));
});
test('cross-category benchmark produces paired deltas for legal picks',()=>{
 const report=benchmarkTactics({seeds:1,sizes:[1],teams:[2],standings:['even'],keys:['combatSense','resolve','ranged']});
 assert.equal(report.pairedRounds,9);
 assert.ok(report.rows.every(r=>Object.values(r.delta).every(Number.isFinite)));
});
