import test from 'node:test';
import assert from 'node:assert/strict';
import {rogueGaitState,animationFrame,frameParts,midpoint,blendedPose,warmAnimationFrames,weightedPose,createAnimationMotion,rangedFrameState} from '../src/browser/animation-motion.js';
import {bruiserWeaponPoint} from '../src/bruiser-paperdoll.js';
import {bruiserV2Transforms} from '../src/bruiser-v2-rig.js';
import {lightPaperdollPose} from '../src/standee-art.js';
import {rangedWeaponPoint} from '../src/ranged-paperdoll.js';
test('articulated midpoint blends joints without rotating through the long arc',()=>{
 const k=midpoint(11,12),p=bruiserV2Transforms(k),a=bruiserV2Transforms(11),b=bruiserV2Transforms(12);
 assert.deepEqual(frameParts(k),[11,12]);assert.equal(p.torso.a,(a.torso.a+b.torso.a)/2);
 assert.ok(Math.abs(Math.abs(blendedPose([[3],[-3]],midpoint(0,1),[0])[0])-Math.PI)<1e-8);
 assert.ok(Number.isFinite(bruiserWeaponPoint(k).x));assert.equal(lightPaperdollPose('rogue',midpoint(7,8)).rear,(lightPaperdollPose('rogue',7).rear+lightPaperdollPose('rogue',8).rear)/2);
 assert.ok(rangedFrameState(midpoint(7,8)).charge>.33);assert.ok(Number.isFinite(rangedWeaponPoint(1,midpoint(7,8)).y));
});
test('actual phase duration drives windup and recovery, with a release pose on the real transition',()=>{
 for(const type of ['bruiser','rogue','ranged'])for(let variant=0;variant<3;variant++){
  const p={id:1,type,motionBlend:0,attackPhase:'windup',attackDuration:.5,attackElapsed:0};
  assert.equal(animationFrame(p,0,variant),2);
  const held=animationFrame({...p,attackElapsed:.49},0,variant);
  assert.equal(held,(type==='bruiser'?7:9)+variant*6);
  const release=animationFrame({...p,attackPhase:'recovery',attackElapsed:0},0,variant);
  assert.equal(release,(type==='bruiser'?8:10)+variant*6);
  assert.equal(animationFrame({...p,attackPhase:'recovery',attackElapsed:.5},0,variant),2);
  for(let i=0;i<=50;i++)assert.ok(warmAnimationFrames(type).includes(animationFrame({...p,attackElapsed:i/100},0,variant)));
  assert.ok(warmAnimationFrames(type).length<=(type==='rogue'?54:50));
 }
});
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
test('cloth follows body release rather than peaking on the same frame',()=>{
 for(const type of ['rogue','ranged'])assert.ok(Math.abs(lightPaperdollPose(type,11).cape)>Math.abs(lightPaperdollPose(type,10).cape));
});

test('Rogue stays upright through movement, attack and recoil without changing other styles',()=>{
 for(const phase of [null,'windup','recovery'])for(const motionBlend of [0,.5,1])for(const attackElapsed of [0,.1,.2]){
  const p={type:'rogue',id:1,motionBlend,attackPhase:phase,attackDuration:.2,attackElapsed,motionInertia:1,visualRecoil:1};
  const pose=weightedPose(p,.2);assert.equal(pose.lean,0);assert.ok(Math.abs(pose.bob)<=.85);
 }
 assert.notEqual(weightedPose({type:'bruiser',motionBlend:1},.2).lean,0);
 assert.notEqual(weightedPose({type:'ranged',motionBlend:1},.2).lean,0);
});

test('Rogue uses eight ordered cyclic walk phases and four settling phases',()=>{
 for(const w of [1,.5]){const n=w===1?8:4,ids=[];for(let i=0;i<n;i++){
  const id=animationFrame({id:1,type:'rogue',motionBlend:w,gaitPhase:Math.PI*2*i/n},0);
  ids.push(id);assert.deepEqual(rogueGaitState(id),{phase:i/n,weight:w});assert.ok(warmAnimationFrames('rogue').includes(id));
 }assert.equal(new Set(ids).size,n);}
 assert.equal(warmAnimationFrames('rogue').length,54);
 assert.equal(weightedPose({type:'rogue',motionBlend:1},.2).bob,0);
});
