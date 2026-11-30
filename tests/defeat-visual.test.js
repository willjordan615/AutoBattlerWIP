import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefeatTracker,defeatPose,DEFEAT_DURATION} from '../src/browser/defeat-visual.js';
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
