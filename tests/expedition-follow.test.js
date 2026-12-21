import test from 'node:test';
import assert from 'node:assert/strict';
import {followCamera,nextFighter} from '../src/expedition/follow.js';

test('selection skips fallen fighters, wraps and handles a wiped squad',()=>{
 const team=[{id:0,hp:12},{id:1,hp:0},{id:2,hp:10}];
 assert.equal(nextFighter(team,null).id,0);
 assert.equal(nextFighter(team,0).id,2);
 assert.equal(nextFighter(team,2).id,0);
 team[0].hp=0;
 assert.equal(nextFighter(team,2).id,2);
 team[2].hp=0;
 assert.equal(nextFighter(team,2),null);
});
test('camera sweeps from the last displayed position and respects zoom and reduced motion',()=>{
 const camera=followCamera();
 const rect=left=>({left,top:60,width:720,height:960});
 camera.frame(0,rect(0),0);
 assert.equal(camera.frame(1,rect(200),10).left,0);
 const mid=camera.frame(1,rect(210),300);
 assert(mid.left>0&&mid.left<210);
 assert.deepEqual(camera.frame(2,rect(400),301),mid);
 assert.deepEqual(camera.frame(2,rect(440),1300),rect(440));
 assert.deepEqual(camera.frame(0,rect(0),1310,true),rect(0));
 camera.frame(1,rect(100),1320);
 assert.equal(camera.frame(1,{...rect(80),width:800},1340).left,80);
 camera.reset();
 assert.equal(camera.frame(2,rect(500),1350).left,500);
});
