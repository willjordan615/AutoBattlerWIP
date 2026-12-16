import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState,runScalingCase,fingerprint} from '../scripts/scalability-benchmark.js';

test('scaling fixtures have stable identities, exact populations and ordinary actor state',()=>{
 for(const count of [12,24,60,120,240]){
  const state=makeScalingState(count,17);
  assert.equal(state.units.length,count);
  assert.equal(new Set(state.units.map(u=>u.id)).size,count);
  assert.equal(state.players.reduce((n,p)=>n+p.squad.length,0),count);
  assert.equal(state.units.filter(u=>u.chassis.aiPolicy==='shambler').length,0);
  assert.ok(state.units.every(u=>u.hp>0&&Number.isFinite(u.x)&&Number.isFinite(u.y)));
  assert.equal(fingerprint(state),fingerprint(makeScalingState(count,17)));
 }
 const mixed=makeScalingState(120,17,'mixed');
 assert.equal(mixed.units.filter(u=>u.chassis.aiPolicy==='shambler').length,60);
});
test('short standard simulation benchmark is deterministic and reports samples',()=>{
 const args={count:12,seed:17,warmup:1,ticks:2,budgetMs:60000};
 const a=runScalingCase(args),b=runScalingCase(args);
 assert.equal(a.termination,'complete');
 assert.equal(a.samplesCompleted,2);
 assert.equal(a.warmupCompleted,1);
 assert.equal(a.fingerprint,b.fingerprint);
 assert.ok(a.meanMs>=0&&a.p95Ms>=a.medianMs);
});
