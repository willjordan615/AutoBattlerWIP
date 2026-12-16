import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState} from '../scripts/scalability-benchmark.js';
import {speedOf,stats} from '../src/engine/stats.js?v=engine-360-r16';
test('speed-only arithmetic matches full stat records through status and chassis changes',()=>{
 const s=makeScalingState(12,17);
 for(const u of s.units)for(const tier of [-1,0,1])for(const active of [false,true]){
  u.chassis.mods.growth=Number(tier>0);u.chassis.mods.shrink=Number(tier<0);
  u.chassis.mods.speed=2;u.chassis.mods.resolve=Number(active);u.chassis.mods.coordinated=1;
  u.stateTime=1;u.hasteUntil=active?2:0;u.rallyUntil=active?2:0;u.rallyStrength=.2;
  u.effects={slowUntil:2,slowStrength:.3};u.terrainSpeed=.65;
  assert.equal(speedOf(u),stats(u).speed);
  u.hp=0;assert.equal(speedOf(u),stats(u).speed);u.hp=1;
 }
});
