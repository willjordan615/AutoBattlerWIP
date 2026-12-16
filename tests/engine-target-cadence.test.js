import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldRefreshTarget,chooseTarget} from '../src/engine/targeting.js?v=engine-360-r16';
import {makeScalingState,fingerprint} from '../scripts/scalability-benchmark.js';
import {tick,STEP} from '../src/simulation.js?v=engine-360-r16';
test('full-frequency control and staggered targeting with immediate invalidation',()=>{
 const s=makeScalingState(12,17),u=s.units[0],e=s.units.find(a=>a.owner!==u.owner);
 u.cd=1;u.focus=e.id;s.tick=1;s.time=.03;s.decisionCadence={targetTicks:1,movementTicks:1};
 assert.equal(shouldRefreshTarget(s,u,[e],'intent',e),true);
 s.decisionCadence={targetTicks:6};
 s.tick=6-(u.id%6)+1;
 assert.equal(shouldRefreshTarget(s,u,[e],'intent',e),false);
 assert.equal(shouldRefreshTarget(s,u,[e],'utility',e),true);
 assert.equal(shouldRefreshTarget(s,u,[e],'intent',null),true);
 e.hp=0;assert.equal(shouldRefreshTarget(s,u,[e],'intent',e),true);
 e.hp=1;u.tauntedUntil=s.time+1;u.tauntedBy=e.id;
 assert.equal(shouldRefreshTarget(s,u,[e],'action',e),true);
 assert.equal(chooseTarget(s,u,[e],'action'),e);
 u.tauntedUntil=0;u.exposedIdleWatch={time:s.time-1};
 assert.equal(shouldRefreshTarget(s,u,[e],'intent',e),true);
});
test('scheduled policy is deterministic with finite state',()=>{
 const a=makeScalingState(12,71),b=makeScalingState(12,71);
 a.decisionCadence={targetTicks:6};b.decisionCadence={targetTicks:6};
 for(let i=0;i<30;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));}
 assert.ok(a.decisionCadenceCounts.full>0&&a.decisionCadenceCounts.retained>0);
 assert.ok(a.units.every(u=>[u.x,u.y,u.hp].every(Number.isFinite)));
});
