import test from 'node:test';
import assert from 'node:assert/strict';
import {weightedPose,createAnimationMotion} from '../src/browser/animation-motion.js';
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
