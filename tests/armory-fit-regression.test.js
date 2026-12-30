import test from 'node:test';
import assert from 'node:assert/strict';
import {ARMORY} from '../src/armory-data.js';
import {armoryDrawList,HEADWEAR_OCCLUSION} from '../src/armory-renderer.js';
import {sampleArmoryClip} from '../src/character-motion.js';
const corrected={
 'outer-24':[62,120,120,77], 'outer-27':[57,119,130,84], 'outer-36':[57,119,130,84],
 'outer-39':[67,119,110,71], 'outer-41':[61,119,122,79], 'outer-43':[55,119,134,86],
 'outer-47':[55,119,134,86], 'outer-49':[61,119,122,79]
};
test('per-item fitted defaults remain attached to the torso across all chassis poses',()=>{
 for(const [id,dest] of Object.entries(corrected)){
  assert.deepEqual(ARMORY.items.find(x=>x.id===id).dest,dest);
  for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
   const pieces=armoryDrawList({armor:'armor-02',outer:id},sampleArmoryClip(role+pose,.6)).filter(x=>x.id===id);
   assert.equal(pieces.length,1);assert.deepEqual(pieces[0].dest,dest);
  }
 }
});
test('edge debris masks are item-specific and bandit skull trim preserves eye opening',()=>{
 for(const id of ['head-56','head-57']){
  assert.equal(HEADWEAR_OCCLUSION[id].omit.length,1);
  const p=armoryDrawList({head:id,armor:'armor-02'}).find(x=>x.id===id);
  assert.deepEqual(p.exclude,HEADWEAR_OCCLUSION[id].omit);
 }
 const p=armoryDrawList({head:'head-28',armor:'armor-02'}).find(x=>x.partId==='head-3q');
 assert.deepEqual(p.headFit.clip,[HEADWEAR_OCCLUSION['head-28'].head]);
});
