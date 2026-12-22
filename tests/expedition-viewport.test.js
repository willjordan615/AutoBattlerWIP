import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldSize,cameraBounds} from '../src/expedition/viewport.js';
import {worldZoomScale} from '../src/browser/arena-lod.js';

test('field fills the available aspect and keeps the camera within the world',()=>{
 for(const [w,h] of [[924,1194],[370,550],[370,650],[320,380],[360,800],[540,350],[950,480]]){
  const {width,height}=fieldSize(w,h);
  assert(Math.abs(width/height-w/h)<.006);
  assert(width<=720&&height<=1440);
  const fit=Math.max(width/1080,height/1440);
  for(const progress of [0,.01,.5,1]){
   const z=20*worldZoomScale(fit/20,progress);
   for(const lead of [{x:10,y:20},{x:21580,y:28780},{x:7200,y:9600}]){
    const r=cameraBounds(width,height,z,20,lead);
    assert(r.left>=0&&r.top>=0);
    assert(r.left+r.width<=21600.001&&r.top+r.height<=28800.001);
    assert(r.left<=lead.x&&r.left+r.width>=lead.x);
    assert(r.top<=lead.y&&r.top+r.height>=lead.y);
    assert(Math.abs(r.width/r.height-width/height)<.00001);
   }
  }
 }
});
test('extra portrait height reveals more ground at the same fighter scale',()=>{
 const a=fieldSize(370,550),b=fieldSize(370,650);
 assert.equal(a.width,b.width);
 assert(b.height>a.height);
});
