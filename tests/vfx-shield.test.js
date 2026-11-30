import test from 'node:test';
import assert from 'node:assert/strict';
import {standeeShieldBounds,artScale,poseFor} from '../src/standee-renderer.js';
test('shield surrounds scaled art and follows its bob, not its collision center',()=>{
 for(const type of ['bruiser','rogue','ranged']){
  const p={id:1,x:100,y:200,r:11,type,moving:true,facing:0};const s=artScale(p.r,p.y,0,type),b=standeeShieldBounds(p,0,false);
  assert.equal(b.x,p.x);assert.equal(b.y,p.y-40*s);assert.ok(b.rx>48*s&&b.ry>56*s);assert.ok(b.y+b.ry>p.y);assert.ok(b.y-b.ry<p.y-96*s);
  const pose=poseFor(p,1,true),moving=standeeShieldBounds(p,1,true);assert.ok(moving.y<p.y-pose.bob);
  const growth=standeeShieldBounds({...p,r:15},0,false);assert.ok(growth.rx>b.rx&&growth.ry>b.ry);
 }
});

import {bodyBounds,bodyPoint,eventBody} from '../src/browser/vfx-anchor.js';
test('body anchors use the identical shield bounds and respect classic and upper arena edge',()=>{
 for(const type of ['bruiser','rogue','ranged']){const u={id:0,type,owner:0,x:120,y:180,chassis:{mods:{}}};const b=bodyBounds(u,0,true,false);
  assert.ok(b.y<u.y);assert.ok(b.headY<b.y);assert.deepEqual(bodyPoint(b),{x:b.x,y:b.y});assert.deepEqual(bodyPoint(bodyBounds(u,0,false,false)),{x:u.x,y:u.y});
  assert.ok(bodyBounds({...u,y:23},0,true,false).headY>=5);
  assert.equal(eventBody([u],120,180,0,true,false,{id:0}).y,b.y);assert.equal(eventBody([u],400,400,0,true,false,{owner:0}).y,400);
 }
});
