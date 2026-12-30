import test from 'node:test';
import assert from 'node:assert/strict';
import {largeDraftFrame} from '../src/browser/large-draft-frame.js';
const units=[{owner:0,x:100,y:85},{owner:0,x:130,y:120},{owner:1,x:650,y:465}];
test('large board fits an actual corner spawn without extreme magnification',()=>{
 for(const view of [{width:1363,height:936},{width:1024,height:768},{width:1920,height:1080}]){
  const frame=largeDraftFrame(units,0,view,112);
  assert.ok(frame.width>=560&&frame.width<=760);
  assert.ok(Math.abs(frame.width/frame.height-view.width/view.height)<1e-9);
  for(const u of units.filter(x=>x.owner===0)){
   assert.ok((u.x-frame.left)/frame.width>.6);
   assert.ok((u.x-frame.left)/frame.width<.95);
   assert.ok((u.y-frame.top)/frame.height>.4);
   assert.ok((u.y-frame.top)/frame.height<.8);
  }
 }
});
test('compact phone and portrait draft camera remain unchanged',()=>{
 for(const view of [{width:380,height:840},{width:820,height:390},{width:768,height:1024}]){
  assert.equal(largeDraftFrame(units,0,view,112),null);
 }
 assert.equal(largeDraftFrame(units,2,{width:1363,height:936},112),null);
});
