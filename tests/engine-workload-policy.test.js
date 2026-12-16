import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState,fingerprint} from '../scripts/scalability-benchmark.js';
import {tick,STEP,stats,attackLine} from '../src/simulation.js?v=engine-360-r16';
import {workloadPolicy,createIntentIntel,shortlistTargets,quietApproach,adaptiveMovementInterval} from '../src/engine/workload-policy.js?v=engine-360-r16';
import {shouldRefreshTarget} from '../src/engine/targeting.js?v=engine-360-r16';

test('workload policy is explicit and owner-scoped',()=>{
 const state=makeScalingState(12,17),u=state.units[0],other=state.units.find(e=>e.owner!==u.owner);
 assert.equal(workloadPolicy(state,u),null);
 state.workloadPolicy={mode:'balanced',owners:[u.owner]};
 assert.equal(workloadPolicy(state,u).shortlist,8);assert.equal(workloadPolicy(state,other),null);
 state.workloadPolicy.mode='unknown';assert.equal(workloadPolicy(state,u),null);
});
test('intent intel preserves opponent order, eligibility and stat values',()=>{
 const state=makeScalingState(24,17);state.units[1].hp=0;state.units[7].stasisUntil=1;
 const intel=createIntentIntel(state);
 for(const u of state.units){
  assert.deepEqual(intel.opponents(u),state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time)));
  assert.deepEqual(intel.statsFor(u),stats(u));
 }
});
test('shortlist is bounded, ordered, preserves focus and includes real attack access',()=>{
 const state=makeScalingState(24,17),u=state.units[0];state.arena={obstacles:[]};
 const enemies=state.units.filter(e=>e.owner!==u.owner);
 u.x=100;u.y=100;
 enemies.forEach((e,i)=>{e.x=350+i*2;e.y=300;});
 enemies[enemies.length-1].x=105;enemies[enemies.length-1].y=100;
 u.focus=enemies[0].id;state.workloadPolicy={mode:'aggressive'};
 const context={st:stats(u),allies:[],allyIds:new Set(),allyFocus:new Set(),statsFor:stats,standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0})};
 const chosen=shortlistTargets(state,u,enemies,context,workloadPolicy(state,u));
 assert.equal(chosen.length,6);assert.ok(chosen.includes(enemies[0]));assert.ok(chosen.includes(enemies.at(-1)));
 assert.deepEqual(chosen,enemies.filter(e=>chosen.includes(e)));
 assert.ok(chosen.some(e=>attackLine(u,e,state.arena,context.st)&&Math.hypot(e.x-u.x,e.y-u.y)<=context.st.range));
});
test('quiet travel wakes immediately on nearby enemy, obstruction, death or attack',()=>{
 const state=makeScalingState(12,17),u=state.units[0],target=state.units.find(e=>e.owner!==u.owner);
 state.units=[u,target];state.arena={obstacles:[]};u.x=80;u.y=80;target.x=620;target.y=420;
 state.workloadPolicy={mode:'balanced'};state.decisionCadence={targetTicks:3,movementTicks:3};state.tick=1;
 const st=stats(u),policy=workloadPolicy(state,u),args={state,u,target,st,enemies:[target],exposed:false,recovering:false,frustration:0,terrainBlocked:false,hasGoal:true,currentRisk:0};
 assert.ok(quietApproach(state,u,target,st,[target],0,policy));assert.equal(adaptiveMovementInterval(args,3),6);
 u.workloadTargetFrames={intent:{tick:0,quiet:true}};target.x=85;target.y=80;
 assert.equal(quietApproach(state,u,target,st,[target],0,policy),false);
 assert.equal(adaptiveMovementInterval(args,3),3);assert.equal(shouldRefreshTarget(state,u,[target],'intent',target),true);
 target.hp=0;assert.equal(shouldRefreshTarget(state,u,[],'intent',target),true);
 target.hp=10;target.x=620;target.y=420;u.attack={phase:'windup'};
 assert.equal(adaptiveMovementInterval(args,3),3);
});
test('all workload modes are deterministic; ordinary defaults are unaffected by explicit owner exclusion',()=>{
 for(const mode of ['conservative','balanced','aggressive']){
  const a=makeScalingState(24,71),b=makeScalingState(24,71);
  a.workloadPolicy={mode};b.workloadPolicy={mode};
  for(let i=0;i<25;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));}
  assert.ok(a.workloadCounts.shortlists>0);
 }
 const a=makeScalingState(12,17),b=makeScalingState(12,17);a.workloadPolicy=null;b.workloadPolicy={mode:'aggressive',owners:[]};
 for(let i=0;i<40;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));}
 assert.equal(b.workloadCounts,undefined);
});

test('dense policies preserve 12-fighter FFA and are deterministic in larger battles',()=>{
 for(const mode of ['dense','denseFast']){
  const a=makeScalingState(12,17),b=makeScalingState(12,17);
  a.workloadPolicy=null;b.workloadPolicy={mode};
  for(let i=0;i<40;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));}
  assert.equal(b.workloadCounts,undefined);
  const c=makeScalingState(36,71),d=makeScalingState(36,71);
  c.workloadPolicy={mode};d.workloadPolicy={mode};
  for(let i=0;i<25;i++){assert.deepEqual(tick(c,STEP),tick(d,STEP));assert.equal(fingerprint(c),fingerprint(d));}
  assert.ok(c.workloadCounts.shortlists>0);
  assert.ok(c.workloadCounts.denseIntentChecks>0);
 }
});

test('new default matches explicit Balanced, while null preserves the prior policy',()=>{
 for(const count of [12,36,60])for(const seed of [17,71]){
  const a=makeScalingState(count,seed),b=makeScalingState(count,seed),old=makeScalingState(count,seed),legacy=makeScalingState(count,seed);
  b.workloadPolicy={mode:'balanced'};old.workloadPolicy=null;legacy.decisionCadence={targetTicks:3,movementTicks:3};
  for(let i=0;i<35;i++){
   assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));
   assert.deepEqual(tick(old,STEP),tick(legacy,STEP));assert.equal(fingerprint(old),fingerprint(legacy));
  }
  assert.deepEqual(a.workloadPolicy,{mode:'balanced'});assert.deepEqual(a.workloadCounts,b.workloadCounts);
  assert.equal(old.workloadCounts,undefined);assert.equal(legacy.workloadPolicy,null);
  assert.ok(a.workloadCounts.shortlists>0);
 }
});
