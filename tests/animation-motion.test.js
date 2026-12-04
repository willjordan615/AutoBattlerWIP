import test from 'node:test';
import assert from 'node:assert/strict';
import {weightedPose,createAnimationMotion,mobilityActor,animationFields} from '../src/browser/animation-motion.js';
test('measured movement eases in and out without touching the engine state',()=>{
 const m=createAnimationMotion(),u={id:1,type:'bruiser',x:0,y:0,hp:100},battle={time:0,units:[u]};
 assert.equal(m.decorate(battle).units[0].motionBlend,0);battle.time=.05;u.x=3;
 const first=m.decorate(battle).units[0].motionBlend;assert.ok(first>0&&first<1);
 battle.time=.1;u.x=6;const moving=m.decorate(battle).units[0].motionBlend;assert.ok(moving>first);
 battle.time=.15;const settling=m.decorate(battle).units[0].motionBlend;assert.ok(settling>0&&settling<moving);assert.equal(u.motionBlend,undefined);
 m.reset();assert.equal(m.decorate(battle).units[0].motionBlend,0);
 assert.notDeepEqual(weightedPose({type:'rogue',id:1,motionBlend:1},.2),weightedPose({type:'bruiser',id:1,motionBlend:1},.2));
});

test('stride tracks distance, settles at rest, and ignores large displacements; recoil is cosmetic',()=>{
 const m=createAnimationMotion(),u={id:2,type:'rogue',x:0,y:0,hp:100,maxHp:100},battle={time:0,units:[u]};
 const initial=m.decorate(battle).units[0];battle.time=.05;u.x=4;const moving=m.decorate(battle).units[0];assert.ok(moving.gaitPhase>initial.gaitPhase);assert.ok(moving.motionInertia>0);
 battle.time=.1;u.hp=80;const hit=m.decorate(battle).units[0];assert.equal(hit.gaitPhase,moving.gaitPhase);assert.ok(hit.visualRecoil>.5);
 battle.time=.15;u.x=100;const displaced=m.decorate(battle).units[0];assert.equal(displaced.gaitPhase,hit.gaitPhase);assert.ok(displaced.visualRecoil<hit.visualRecoil);assert.equal(u.visualRecoil,undefined);
 m.reset();assert.equal(m.decorate(battle).units[0].visualRecoil,0);
});
test('Rogue stays upright through movement, attack and recoil without changing other styles',()=>{
 for(const phase of [null,'windup','recovery'])for(const motionBlend of [0,.5,1])for(const attackElapsed of [0,.1,.2]){
  const p={type:'rogue',id:1,motionBlend,attackPhase:phase,attackDuration:.2,attackElapsed,motionInertia:1,visualRecoil:1};
  const pose=weightedPose(p,.2);assert.equal(pose.lean,0);assert.ok(Math.abs(pose.bob)<=.85);
 }
 assert.notEqual(weightedPose({type:'bruiser',motionBlend:1},.2).lean,0);
 assert.notEqual(weightedPose({type:'ranged',motionBlend:1},.2).lean,0);
});


test('cosmetic attack choices cycle once per attack and remain stable through recovery',()=>{
 const m=createAnimationMotion(),u={id:0,type:'bruiser',x:0,y:0,hp:100},battle={time:0,units:[u]};
 const sample=(phase,elapsed=0)=>{battle.time+=.04;u.attack=phase?{phase,elapsed}:null;return m.decorate(battle).units[0].visualAttackVariant;};
 for(let i=0;i<6;i++){assert.equal(sample('windup'),i%3);assert.equal(sample('windup',.08),i%3);assert.equal(sample('recovery'),i%3);assert.equal(sample('recovery',.12),i%3);sample(null);}
 assert.equal(u.visualAttackVariant,undefined);
});

test('movement events decorate only the moving actor, persist briefly, and do not advance the walk cycle',()=>{
 const m=createAnimationMotion(),a={id:0,owner:0,type:'rogue',x:0,y:0,hp:100},b={id:1,owner:0,type:'rogue',x:60,y:60,hp:100},battle={time:0,units:[a,b],visualEvents:[]};
 const before=m.decorate(battle).units[0];a.x=18;battle.time=.03;battle.visualEvents=[{kind:'mobility',ability:'dash',id:0,toX:18,toY:0}];
 const [u,v]=m.decorate(battle).units;assert.equal(u.visualMobility.ability,'dash');assert.equal(v.visualMobility,undefined);assert.equal(u.gaitPhase,before.gaitPhase);assert.equal(a.visualMobility,undefined);assert.equal(animationFields(u).visualMobility,u.visualMobility);
 battle.visualEvents=[];battle.time=.15;assert.equal(m.decorate(battle).units[0].visualMobility.ability,'dash');battle.time=.48;assert.equal(m.decorate(battle).units[0].visualMobility,undefined);
 a.evadingUntil=.62;b.evadingUntil=.62;battle.time=.5;assert.equal(mobilityActor({ability:'dodge',owner:0,type:'rogue',toX:18,toY:0},[a,b],.5),0);
 b.x=18;b.y=0;assert.equal(mobilityActor({ability:'dodge',owner:0,type:'rogue',toX:18,toY:0},[a,b],.5),undefined);
});
test('continuous movement windows remain visual only and settle when the window ends',()=>{
 const m=createAnimationMotion(),u={id:1,type:'bruiser',x:0,y:0,hp:100,followthroughCommit:{until:.4}},b={time:0,units:[u]};
 assert.equal(m.decorate(b).units[0].visualMobility.ability,'followthrough');b.time=.2;assert.equal(m.decorate(b).units[0].visualMobility.active,true);
 b.time=.4;assert.equal(m.decorate(b).units[0].visualMobility.active,false);b.time=.8;assert.equal(m.decorate(b).units[0].visualMobility,undefined);
 u.disengageUntil=1.5;b.time=1;assert.equal(m.decorate(b).units[0].visualMobility.ability,'disengage');
});

test('movement-linked attack is selected once and survives expiration of the movement cue',()=>{
 const m=createAnimationMotion(),u={id:1,type:'rogue',x:0,y:0,hp:100},b={time:0,units:[u],visualEvents:[]};
 m.decorate(b);b.time=.03;b.visualEvents=[{kind:'mobility',ability:'dash',id:1,x:0,y:0,toX:18,toY:0}];u.x=18;
 assert.equal(m.decorate(b).units[0].visualAttackMobility,undefined);
 b.visualEvents=[];b.time=.08;u.attack={phase:'windup',elapsed:0};
 assert.equal(m.decorate(b).units[0].visualAttackMobility,'dash');
 b.time=.50;u.attack={phase:'recovery',elapsed:0};const hit=m.decorate(b).units[0];
 assert.equal(hit.visualMobility,undefined);assert.equal(animationFields(hit).visualAttackMobility,'dash');
 b.time=.55;u.attack=null;assert.equal(m.decorate(b).units[0].visualAttackMobility,undefined);
 b.time=.58;u.attack={phase:'windup',elapsed:0};assert.equal(m.decorate(b).units[0].visualAttackMobility,undefined);
});

test('movement attack remembers entry progress instead of restarting a completed jump',()=>{const m=createAnimationMotion(),u={id:1,type:'rogue',x:0,y:0,hp:100},b={time:0,units:[u],visualEvents:[]};m.decorate(b);b.time=.03;b.visualEvents=[{kind:'mobility',ability:'flank',id:1,x:0,y:0,toX:18,toY:0}];m.decorate(b);b.visualEvents=[];b.time=.33;u.attack={phase:'windup',elapsed:0};const first=m.decorate(b).units[0];assert.equal(first.visualAttackMobility,'flank');assert.ok(first.visualAttackMobilityProgress>.65);b.time=.45;u.attack.elapsed=.12;assert.equal(animationFields(m.decorate(b).units[0]).visualAttackMobilityProgress,first.visualAttackMobilityProgress);});
