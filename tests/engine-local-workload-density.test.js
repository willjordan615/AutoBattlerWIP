import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState,fingerprint} from '../scripts/scalability-benchmark.js';
import {tick,STEP} from '../src/simulation.js?v=engine-360-r16';
import {workloadPolicy} from '../src/engine/workload-policy.js?v=engine-360-r16';
import {LOCAL_DENSITY,localDensitySnapshot,localDensityCount,localDensityMode,updateLocalWorkload} from '../src/engine/local-workload-density.js?v=engine-360-r16';

test('local hysteresis requires nearby opponents and exact thresholds',()=>{
 for(const [previous,n,hostiles,expected] of [
  ['balanced',35,1,'balanced'],['balanced',36,1,'denseFast'],
  ['denseFast',35,1,'denseFast'],['denseFast',24,1,'denseFast'],
  ['denseFast',23,1,'balanced'],['denseFast',40,0,'balanced']
 ])assert.equal(localDensityMode(previous,{nearby:n,hostiles}),expected);
});
test('index counts circular proximity, not total population; excludes dead and stasised bodies',()=>{
 const s=makeScalingState(120,17),u=s.units[0];s.workloadPolicy={mode:'local'};s.tick=1;
 u.x=100;u.y=100;
 for(const a of s.units.slice(1)){a.x=1200;a.y=1200;}
 for(const a of s.units.slice(1,38)){a.x=100;a.y=100;}
 s.units[1].hp=0;s.units[2].stasisUntil=1;
 const diagonal=s.units[38];diagonal.x=250;diagonal.y=250;
 const boundary=s.units[39];boundary.x=300;boundary.y=100;
 assert.equal(localDensityCount(s,u,localDensitySnapshot(s)).nearby,36);
 // One large crowd elsewhere cannot change an isolated fighter's policy.
 const lone=s.units[40];lone.x=4000;lone.y=4000;
 assert.equal(localDensityCount(s,lone,localDensitySnapshot(s)).nearby,0);
});
test('staggered transitions invalidate planning but retain current combat state',()=>{
 const s=makeScalingState(60,17),u=s.units[0];s.workloadPolicy={mode:'local'};s.tick=6;
 u.x=100;u.y=100;for(const a of s.units.slice(1)){a.x=2000;a.y=2000;}
 for(const a of s.units.slice(1,37)){a.x=100;a.y=100;}
 u.localCadence={frame:{tick:5}};u.workloadTargetFrames={intent:{tick:5}};
 const attack={phase:'windup'},navigation={path:[{x:20,y:20}]};u.attack=attack;u.navigation=navigation;
 updateLocalWorkload(s);assert.equal(s.localWorkloadRows.get(u).mode,'denseFast');assert.equal(workloadPolicy(s,u).shortlist,10);
 assert.equal(u.localCadence,null);assert.equal(u.workloadTargetFrames,null);assert.equal(u.attack,attack);assert.equal(u.navigation,navigation);
 for(const a of s.units.slice(25,37)){a.x=2000;a.y=2000;}
 s.tick+=LOCAL_DENSITY.interval;updateLocalWorkload(s);assert.equal(s.localWorkloadRows.get(u).mode,'denseFast');
 s.units[24].x=2000;s.units[24].y=2000;
 s.tick++;updateLocalWorkload(s);assert.equal(s.localWorkloadRows.get(u).mode,'denseFast');
 s.tick+=LOCAL_DENSITY.interval-1;updateLocalWorkload(s);assert.equal(s.localWorkloadRows.get(u).mode,'balanced');assert.equal(workloadPolicy(s,u).shortlist,8);
});
test('owner-scoped selection does not assign policy to simple archetypes',()=>{
 const s=makeScalingState(60,17,'mixed');s.workloadPolicy={mode:'local',owners:[0]};s.tick=1;updateLocalWorkload(s);
 for(const u of s.units)assert.equal(s.localWorkloadRows?.has(u)??false,u.owner===0&&u.chassis.aiPolicy!=='shambler');
});
test('exploration never counts concealed enemies',()=>{
 const s=makeScalingState(36,17),u=s.units[0];s.exploration={awarenessDistance:80};u.x=100;u.y=100;
 s.arena={obstacles:[]};
 for(const a of s.units.slice(1)){a.x=a.owner===u.owner?1000:250;a.y=100;}
 const result=localDensityCount(s,u,localDensitySnapshot(s));
 assert.equal(result.hostiles,0);
});
test('local mode matches Balanced exactly at ordinary populations and is deterministic at density',()=>{
 for(const seed of [17,71]){
  const a=makeScalingState(12,seed),b=makeScalingState(12,seed);b.workloadPolicy={mode:'local'};
  for(let i=0;i<60;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));}
  assert.deepEqual(a.workloadCounts,b.workloadCounts);assert.equal(b.localWorkloadRows,undefined);assert.equal(b.localWorkloadCounts,undefined);
 }
 const a=makeScalingState(60,71),b=makeScalingState(60,71);a.workloadPolicy={mode:'local'};b.workloadPolicy={mode:'local'};
 for(let i=0;i<30;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));assert.equal(fingerprint(a),fingerprint(b));}
 assert.deepEqual(a.localWorkloadCounts,b.localWorkloadCounts);
});
