import test from 'node:test';
import assert from 'node:assert/strict';
import {tacticsFixture,auditTactics,tacticsTrial,benchmarkTactics,validateTactics,validateUtilityPolicy,TACTICS_CANDIDATES,HYBRID_BONUSES} from '../scripts/tactics-audit.js';
import {stats,spawn,makeChassis,ARENAS,tick,STEP} from '../src/simulation.js';
import {deliberateManeuver} from '../src/engine/movement.js';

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

test('deliberate waiting requires a real approach and respects attack commitments',()=>{
 const b=spawn(['bruiser','rogue'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],42);
 const [u,e]=b.units;
 Object.assign(u,{x:200,y:200,cd:.2});
 Object.assign(e,{x:290,y:200,cd:.8,intent:{x:-1,y:0}});
 u.chassis.tacticsExperiment={hold:true};
 const decide=()=>deliberateManeuver(b,u,e,stats(u),[e]);
 assert.equal(decide()?.mode,'hold');
 e.intent={x:1,y:0};assert.equal(decide(),null);
 e.intent={x:-1,y:0};u.attack={phase:'windup'};assert.equal(decide(),null);
 u.attack=null;delete u.chassis.tacticsExperiment;assert.equal(decide(),null);
});
test('withdrawal can reduce exposure during cooldown but does not abandon a finishing opportunity',()=>{
 const b=spawn(['bruiser','rogue'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],43);
 const [u,e]=b.units;
 Object.assign(u,{x:200,y:200,cd:.9,hp:35});
 Object.assign(e,{x:245,y:200,cd:0,intent:{x:0,y:0}});
 u.chassis.tacticsExperiment={retreat:true};
 const decide=()=>deliberateManeuver(b,u,e,stats(u),[e]);
 const result=decide();assert.equal(result?.mode,'retreat');assert.ok(result.direction.x<0);
 e.hp=1;assert.equal(decide(),null);
});
test('maneuver trial is deterministic and separate from the compound weights',()=>{
 const args={key:'adaptive',type:'bruiser',size:1,teams:4,seed:7101};
 const full=tacticsFixture({...args,arm:'candidate'}).players[0].squad[0];
 const weights=tacticsFixture({...args,arm:'weights'}).players[0].squad[0];
 assert.deepEqual(full.weights,weights.weights);
 assert.ok(full.tacticsExperiment.retreat);assert.equal(weights.tacticsExperiment,undefined);
 const result=tacticsTrial({...args,arm:'candidate'});
 assert.deepEqual(result,tacticsTrial({...args,arm:'candidate'}));
 assert.ok(result.deliberateHoldPct+result.deliberateRetreatPct<=100);
});

test('hybrid arms isolate small stats from behavior and preserve the developed background',()=>{
 const args={key:'vanguard',type:'bruiser',size:2,teams:4,seed:9201,build:'developed',stacks:2};
 const get=arm=>tacticsFixture({...args,arm}).players[0].squad[0];
 const control=get('control'),pure=get('candidate'),hybrid=get('hybrid'),statOnly=get('hybridStats');
 assert.deepEqual(control.mods,pure.mods);
 assert.deepEqual(hybrid.weights,pure.weights);
 assert.deepEqual(hybrid.mods,statOnly.mods);
 assert.deepEqual(control.weights,statOnly.weights);
 assert.deepEqual(hybrid.passives,control.passives);
 assert.equal(control.modules.length,3);
 assert.ok(Math.abs(hybrid.mods.hp-control.mods.hp-2*HYBRID_BONUSES.vanguard.hp)<1e-9);
 const reference=tacticsFixture({...args,key:'disengage',arm:'reference'}).players[0].squad[0];
 assert.equal(reference.mods.disengage,2);
 assert.equal(reference.modules.length,5);
});
test('tempo considers recovery but never interrupts an attack windup',()=>{
 const b=spawn(['bruiser','rogue'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],44);
 const [u,e]=b.units;
 Object.assign(u,{x:200,y:200,cd:.9,hp:35,attack:{phase:'recovery',elapsed:.1}});
 Object.assign(e,{x:245,y:200,cd:0,intent:{x:0,y:0}});
 const decide=()=>deliberateManeuver(b,u,e,stats(u),[e]);
 u.chassis.tacticsExperiment={retreat:true};
 assert.equal(decide(),null);
 u.chassis.tacticsExperiment={retreat:true,tempo:true};
 assert.equal(decide()?.mode,'retreat');
 u.attack.phase='windup';assert.equal(decide(),null);
});
test('independent validation reports separate pure, stat and hybrid arms and disengage',()=>{
 const report=validateTactics({seeds:1,sizes:[1],teams:[2],build:'developed',stacks:2,types:['rogue'],keys:['adaptive','disengage']});
 assert.equal(report.pairedRounds,4);
 assert.deepEqual(report.rows.map(r=>r.arm),['candidate','hybridStats','hybrid','reference']);
 assert.ok(report.rows.every(r=>Object.values(r.marginal).every(Number.isFinite)));
});

test('conditional utility experiments preserve the real drafted module',()=>{
 const args={key:'disengage',type:'rogue',size:2,teams:4,seed:12401,build:'developed'};
 const a=tacticsFixture({...args,arm:'reference'}).players[0].squad[0];
 const b=tacticsFixture({...args,arm:'conditionalUtility'}).players[0].squad[0];
 assert.deepEqual(a.mods,b.mods);
 assert.deepEqual(a.weights,b.weights);
 assert.deepEqual(a.modules,b.modules);
 assert.equal(a.utilityExperiment,undefined);
 assert.equal(b.utilityExperiment.disengage,true);
});
test('utility policy comparisons are finite and deterministic',()=>{
 for(const key of ['disengage','followthrough']){
  const args={key,seeds:1,seed:12401,sizes:[1],teams:[2],types:['rogue'],stacks:2};
  const result=validateUtilityPolicy(args);
  assert.equal(result.pairedRounds,1);
  assert.ok(Object.values(result.rows[0].policyDelta).every(Number.isFinite));
  assert.deepEqual(result,validateUtilityPolicy(args));
 }
});

import {applyFollowthrough,advanceFollowthrough,finishFollowthrough} from '../src/engine/followthrough.js';
import {resolveCollision} from '../src/engine/collision.js';

test('impulse Follow Through continues in the original direction and rewards a completed crossing once',()=>{
 const b=spawn(['rogue','bruiser'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],57);
 b.arena={...b.arena,obstacles:[]};
 const [u,t]=b.units;
 Object.assign(u,{x:200,y:200,cd:.8});
 Object.assign(t,{x:240,y:200});
 u.chassis.mods.followthrough=2;u.chassis.utilityExperiment={impulse:true};
 assert.equal(applyFollowthrough(b,{source:u,target:t,attackId:100,attackDirection:0}),true);
 const attacks=[];
 let bonusAt=null;
 for(let i=0;i<30&&u.followthroughCommit;i++){
  b.time+=1/30;
  advanceFollowthrough(b,u,1/30);resolveCollision(b);
  if(finishFollowthrough(b,u,attacks))bonusAt=u.x;
  delete u.followthroughStepStart;
 }
 assert.ok(bonusAt!==null);
 assert.ok(u.x>bonusAt+1);
 assert.equal(u.combatStats.followthroughBonus,1);
 assert.equal(u.followthroughCommit,null);
});
test('blocked impulse cannot award a crossing bonus',()=>{
 const b=spawn(['rogue','bruiser'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],57);
 b.arena={...b.arena,obstacles:[{x:225,y:160,w:10,h:80}]};
 const [u,t]=b.units;
 Object.assign(u,{x:200,y:200,cd:.8});
 Object.assign(t,{x:260,y:200});
 u.chassis.mods.followthrough=2;u.chassis.utilityExperiment={impulse:true};
 assert.equal(applyFollowthrough(b,{source:u,target:t,attackId:101,attackDirection:0}),true);
 for(let i=0;i<30&&u.followthroughCommit;i++){
  b.time+=1/30;advanceFollowthrough(b,u,1/30);resolveCollision(b);
  finishFollowthrough(b,u,[]);delete u.followthroughStepStart;
 }
 assert.equal(u.combatStats.followthroughBonus||0,0);
 assert.ok(u.x<225);
});

test('both overlapping fighters retain ordinary attack eligibility during an impulse',()=>{
 const b=spawn(['rogue','bruiser'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],58);
 b.arena={...b.arena,obstacles:[]};
 const [u,t]=b.units;
 Object.assign(u,{x:200,y:200,cd:0});
 Object.assign(t,{x:240,y:200,cd:0});
 u.chassis.mods.followthrough=2;u.chassis.utilityExperiment={impulse:true};
 assert.equal(applyFollowthrough(b,{source:u,target:t,attackId:102,attackDirection:0}),true);
 assert.equal(u.followthroughCommit.phaseTargetId,t.id);
 u.x=230;
 tick(b,STEP);
 assert.equal(u.attack?.phase,'windup');
 assert.equal(t.attack?.phase,'windup');
});
test('insufficient impulse shifts a braced front-line token without a false crossing bonus',()=>{
 const b=spawn(['bruiser','bruiser'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],59);
 b.arena={...b.arena,obstacles:[]};
 const [u,t]=b.units;
 Object.assign(u,{x:200,y:200,cd:.8});
 Object.assign(t,{x:254,y:200});
 u.chassis.mods.followthrough=1;u.chassis.utilityExperiment={impulse:true};
 assert.equal(applyFollowthrough(b,{source:u,target:t,attackId:103,attackDirection:0}),true);
 assert.equal(u.followthroughCommit.phaseTargetId,null);
 for(let i=0;i<30&&u.followthroughCommit;i++){
  b.time+=STEP;advanceFollowthrough(b,u,STEP);resolveCollision(b);
  finishFollowthrough(b,u,[]);delete u.followthroughStepStart;
 }
 assert.ok(t.x>254);
 assert.equal(u.combatStats.followthroughBonus||0,0);
 assert.equal(u.followthroughCommit,null);
});
