import test from 'node:test';
import assert from 'node:assert/strict';
import {makeChassis} from '../src/engine/stats.js';
import {draftTableau,draftSceneCamera,draftScenePoint,draftSlotLabels,DRAFT_CROP} from '../src/browser/draft-scene.js';
test('preparation tableau shows only the confirmed local roster, without consuming match RNG',()=>{
 const match={round:2,seed:42,players:[{hp:12,squad:[makeChassis('bruiser'),makeChassis('ranged')]},{hp:10,squad:[makeChassis('rogue')]}],random:()=>{throw Error('presentation must not consume RNG');}};
 const before=JSON.stringify(match),scene=draftTableau(match,0);
 assert.equal(scene.arena.name,'Twin Pillars');
 assert.deepEqual(scene.units.map(u=>[u.id,u.type,u.owner]),[[0,'bruiser',0],[1,'ranged',0]]);
 assert.ok(scene.units.every(u=>u.hp===u.maxHp&&u.x>DRAFT_CROP.left&&u.x<DRAFT_CROP.left+DRAFT_CROP.width));
 assert.equal(JSON.stringify(match),before);
 assert.deepEqual(draftTableau({...match,players:[{...match.players[0],hp:0},match.players[1]]},0).units,[]);
});
test('draft canvas is bounded and tap projection maps directly to staged fighters',()=>{
 for(const scale of [.75,1,1.5]){
  const canvas={width:0,height:0};
  const camera=draftSceneCamera(canvas,scale);
  assert.equal(camera.width/camera.height,2.5);
  assert.equal(canvas.width/canvas.height,2.5);
  assert.equal(camera.zoom,1);
 }
 assert.deepEqual(draftScenePoint({left:10,top:20,width:300,height:120},160,80),{x:360,y:72});
});

test('draft slot labels use roster numbering and the selected recipient',()=>{
 const match={round:1,players:[{hp:10,squad:[makeChassis('bruiser'),makeChassis('ranged')]}]};
 const tableau=draftTableau(match,0),labels=draftSlotLabels(tableau,{owner:0,slot:1});
 assert.deepEqual(labels.map(x=>[x.slot,x.selected]),[[1,false],[2,true]]);
 assert.ok(labels.every(x=>x.y+10<=DRAFT_CROP.height));
 assert.ok(draftSlotLabels(tableau).every(x=>!x.selected));
});
