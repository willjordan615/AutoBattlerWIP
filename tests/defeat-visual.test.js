import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefeatTracker,defeatPose,DEFEAT_DURATION,DEFEAT_VARIANTS,defeatVariant} from '../src/browser/defeat-visual.js';
test('defeat tracked once, burning and recent Chain contact preserved independently',()=>{
 const tracker=createDefeatTracker(),units=[{id:0,owner:0,type:'bruiser',x:100,y:120,hp:3,effects:{burn:{until:2}}},{id:100,owner:1,type:'rogue',x:140,y:120,hp:4},{id:200,owner:2,type:'ranged',x:180,y:120,hp:4,chassis:{mods:{chain:1}}}];
 const state={time:1,tick:30,units,visualEvents:[{kind:'chain',fromTargetId:0,toTargetId:100}]};
 assert.deepEqual(tracker.sync(state),[]);
 state.time=1.3;state.tick++;state.visualEvents=[];for(const u of units)u.hp=0;
 const events=tracker.sync(state);
 assert.deepEqual(events.map(e=>[e.id,e.burn,e.shock]),[[0,true,true],[100,false,true],[200,false,false]]);
 assert.deepEqual(tracker.sync(state),[]);assert.equal(events[0].duration,DEFEAT_DURATION);
 tracker.reset();state.tick=1;assert.equal(tracker.sync(state).length,3);
});
test('topple has bounded tilt and fades cleanly; reduced motion remains static',()=>{
 assert.equal(defeatPose(0,'bruiser').tilt,0);assert.ok(defeatPose(.25,'bruiser').tilt>1);
 assert.equal(defeatPose(.60,'bruiser').alpha,0);assert.equal(defeatPose(.25,'rogue',true).tilt,0);
});

test('four deterministic miniature exits retain duration, static accessibility and distinct silhouettes',async()=>{
 const {sampleArmoryDefeat,sampleHighFive,normalizeArmoryPose}=await import('../src/character-motion.js');
 assert.equal(new Set(Array.from({length:80},(_,i)=>defeatVariant(i,i*19,3))).size,4);
 for(const type of ['bruiser','rogue','ranged']){
  assert.equal(new Set(DEFEAT_VARIANTS.map(v=>JSON.stringify(sampleArmoryDefeat(type,v,.8)))).size,4);
  for(const v of DEFEAT_VARIANTS){const pose=defeatPose(.25,type,false,v),staticPose=defeatPose(.25,type,true,v);assert.ok(Number.isFinite(pose.tilt));assert.equal(staticPose.tilt,0);assert.equal(staticPose.sink,0);assert.equal(defeatPose(.6,type,false,v).alpha,0);}
  assert.equal(sampleHighFive(type,.48).freeFarHand,true);assert.equal(sampleHighFive(type,.48).farHand,2);
  assert.deepEqual(sampleHighFive(type,.48),normalizeArmoryPose(sampleHighFive(type,.48)));assert.deepEqual(sampleHighFive(type,0),sampleHighFive(type,1));
 }
});
