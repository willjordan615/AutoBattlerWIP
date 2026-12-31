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
test('brim-specific hair masks follow the gear while beard and eyes remain separate',()=>{
 for(const id of ['head-03','head-15','head-18','head-49','head-62','head-65']){
  for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
   const parts=armoryDrawList({head:id,face:{hair:'hair-01',beard:'beard-04',eyes:'eyes-01'}},sampleArmoryClip(role+pose,.6));
   const gear=parts.find(x=>x.id===id),under=parts.find(x=>x.kind==='face'&&x.layer==='under'),over=parts.find(x=>x.kind==='face'&&x.layer==='over');
   assert.deepEqual(under.hairFit.dest,gear.dest);assert.deepEqual(under.hairFit.clip,[HEADWEAR_OCCLUSION[id].hair]);
   assert.ok(over);assert.equal(over.hairFit,undefined);assert.equal(under.headGroup,true);
   if(HEADWEAR_OCCLUSION[id].head)assert.deepEqual(parts.find(x=>x.partId==='head-3q').headFit.dest,gear.dest);
  }
 }
 assert.equal(armoryDrawList({head:'head-04',face:{hair:'hair-01'}}).find(x=>x.kind==='face').hairFit,undefined);
});
test('fitted cuffs partition each armor with the original arm pivots, and the raven mantle stays fixed',async()=>{
 const {ARMOR_SLEEVES}=await import('../src/armory-layers.js');
 const ids=['04','09','14','15','17','18','19','20','23','24','25','33','34','39','42','43','44','46','47','49','51','52','57','58','59','61'].map(id=>'armor-'+id);
 for(const id of ids){
  const gear=ARMORY.items.find(x=>x.id===id),masks=ARMOR_SLEEVES[id];
  for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
   const parts=armoryDrawList({armor:id},sampleArmoryClip(role+pose,.6)).filter(p=>p.id===id);
   assert.equal(parts.length,3);
   const torso=parts.find(p=>p.segment==='torso');assert.deepEqual(torso.exclude,masks);
   for(const [i,side] of ['near','far'].entries()){
    const sleeve=parts.find(p=>p.segment===side+'Sleeve');
    assert.deepEqual(sleeve.clip,[masks[i]]);assert.deepEqual(sleeve.dest,gear.dest);assert.deepEqual(sleeve.pivot,ARMORY.base.slots[side+'Arm'].pivot);
   }
   assert.deepEqual(torso.dest,gear.dest);
  }
 }
 assert.equal(ARMOR_SLEEVES['armor-40'],undefined);
 for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
  const mantle=armoryDrawList({armor:'armor-40'},sampleArmoryClip(role+pose,.6)).filter(p=>p.id==='armor-40');
  assert.equal(mantle.length,1);assert.equal(mantle[0].angle,undefined);assert.equal(mantle[0].clip,undefined);
 }
});
test('outer accessory defaults preserve their neck anchor and full front-drape geometry',()=>{
 const fitted={
  'outer-11':[59,119,126,81], 'outer-18':[57,119,130,84], 'outer-23':[55,119,134,86],
  'outer-29':[55,119,134,86], 'outer-31':[55,119,134,86], 'outer-33':[59,119,126,81],
  'outer-37':[57,119,130,84], 'outer-42':[57,119,130,84], 'outer-48':[61,119,122,79],
  'outer-04':[49,119,146,94], 'outer-09':[49,119,146,94], 'outer-10':[49,119,146,94]
 };
 for(const [id,dest] of Object.entries(fitted)){
  assert.deepEqual(ARMORY.items.find(x=>x.id===id).dest,dest);
  for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
   const pieces=armoryDrawList({armor:'armor-01',outer:id},sampleArmoryClip(role+pose,.6)).filter(p=>p.id===id);
   assert.equal(pieces.length,1);assert.deepEqual(pieces[0].dest,dest);
   assert.equal(pieces[0].clip,undefined);assert.equal(pieces[0].exclude,undefined);
  }
 }
});
test('combined hood skull trim follows the hood, including baked nonhuman heads',()=>{
 for(const outer of ['outer-01','outer-02'])for(const bodyMod of ['default','withered','skeletal','furry','spectral','construct']){
  const parts=armoryDrawList({head:'head-04',outer,bodyMod,armor:'armor-01'},'idle');
  const head=parts.find(x=>x.partId==='head-3q'),hood=parts.find(x=>x.id===outer);
  assert.ok(head&&hood);assert.deepEqual(head.headFit.dest,hood.dest);assert.deepEqual(head.headFit.clip,[HEADWEAR_OCCLUSION[outer].head]);
  assert.ok(!parts.some(x=>x.id==='head-04'));assert.equal(head.headGroup,hood.headGroup);
 }
});
