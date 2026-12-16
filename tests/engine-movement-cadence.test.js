import test from 'node:test';
import assert from 'node:assert/strict';
import {movementCadenceActive,movementCadenceFrame,retainedLocalDirection,recordLocalCadence} from '../src/engine/movement-cadence.js?v=engine-360-r16';
import {makeScalingState,fingerprint} from '../scripts/scalability-benchmark.js';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {tick,STEP} from '../src/simulation.js?v=engine-360-r16';
test('movement retention requires a fresh, legal, context-matched nonzero direction',()=>{
 const state=makeScalingState(12,17),u=state.units[0],target=state.units.find(a=>a.owner!==u.owner),st=stats(u);
 state.decisionCadence={movementTicks:3};u.cd=1;state.tick=3-(u.id%3);
 const args={state,u,target,st,step:st.speed*STEP,valid:()=>true,exposed:false,recovering:false,frustration:0,terrainBlocked:false,hasGoal:true,currentRisk:0};
 assert.equal(movementCadenceActive(state,u),true);
 const frame=movementCadenceFrame(args),dir={x:1,y:0};recordLocalCadence(state,u,frame,dir,false);
 state.tick++;assert.deepEqual(retainedLocalDirection(args,movementCadenceFrame(args)),dir);
 for(const change of [{valid:()=>false},{exposed:true},{recovering:true},{frustration:.7},{currentRisk:.4},{hasGoal:false}]){
  const next={...args,...change};assert.equal(retainedLocalDirection(next,movementCadenceFrame(next)),null);
 }
 recordLocalCadence(state,u,movementCadenceFrame(args),dir,true);
 state.tick+=2;assert.equal(retainedLocalDirection(args,movementCadenceFrame(args)),null);
});
test('combined cadence overrides are deterministic',()=>{
 const a=makeScalingState(12,71),b=makeScalingState(12,71);
 a.decisionCadence={targetTicks:3,movementTicks:2};b.decisionCadence={targetTicks:3,movementTicks:2};
 for(let i=0;i<60;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));}
 assert.ok(a.movementCadenceCounts.full>0&&a.movementCadenceCounts.retained>0);
});

test('explicit null workload preserves the verified 10/10 policy',()=>{
 for(const seed of [17,71]){
  const a=makeScalingState(12,seed),b=makeScalingState(12,seed),control=makeScalingState(12,seed);
  a.workloadPolicy=null;b.decisionCadence={targetTicks:3,movementTicks:3};
  control.decisionCadence={targetTicks:1,movementTicks:1};
  for(let i=0;i<60;i++){
   assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));
   tick(control,STEP);
  }
  assert.deepEqual(a.decisionCadence,{targetTicks:3,movementTicks:3});
  assert.deepEqual(a.decisionCadenceCounts,b.decisionCadenceCounts);
  assert.deepEqual(a.movementCadenceCounts,b.movementCadenceCounts);
  assert.ok(a.decisionCadenceCounts.retained>0&&a.movementCadenceCounts.retained>0);
  assert.equal(control.decisionCadenceCounts,undefined);
  assert.equal(control.movementCadenceCounts,undefined);
  assert.notEqual(fingerprint(a),fingerprint(control));
 }
});
