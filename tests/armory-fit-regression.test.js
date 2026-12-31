import test from 'node:test';
import assert from 'node:assert/strict';
import {ARMORY} from '../src/armory-data.js';
import {armoryDrawList,HEADWEAR_OCCLUSION} from '../src/armory-renderer.js';
import {ARMOR_SLEEVES} from '../src/armory-layers.js';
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
 for(const id of ['head-03','head-15','head-18','head-49','head-62','head-65','head-09','head-21','head-26','head-30','head-32','head-39','head-40','head-44','head-46','head-50','head-53','head-55','head-57','head-58','head-60','head-63']){
  for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
   const parts=armoryDrawList({head:id,face:{hair:'hair-01',beard:'beard-04',eyes:'eyes-01'}},sampleArmoryClip(role+pose,.6));
   const gear=parts.find(x=>x.id===id),under=parts.find(x=>x.kind==='face'&&x.layer==='under'),over=parts.find(x=>x.kind==='face'&&x.layer==='over');
   assert.deepEqual(under.hairFit.dest,gear.dest);assert.deepEqual(under.hairFit.clip,[HEADWEAR_OCCLUSION[id].hair]);
   if(['head-55','head-57','head-60'].includes(id))assert.equal(over,undefined);else{assert.ok(over);assert.equal(over.hairFit,undefined);}assert.equal(under.headGroup,true);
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

test('headwear eye-fit defaults remain registered across chassis, facial layers and motion',()=>{
 const fitted={
  "head-08":[51,25,140,135],
  "head-09":[39,4,166,125],
  "head-10":[49,2,151,140],
  "head-11":[32,-7,179,150],
  "head-12":[47,6,151,143],
  "head-13":[39,0,168,149],
  "head-15":[39,2,162,122],
  "head-17":[48,-23,157,178],
  "head-18":[51,-7,146,149],
  "head-19":[51,1,146,146],
  "head-20":[40,-15,167,146],
  "head-21":[37,-14,169,144],
  "head-22":[48,4,150,144],
  "head-23":[44,-9,159,159],
  "head-25":[40,-6,165,167],
  "head-26":[37,-3,166,145],
  "head-28":[32,22,169,135],
  "head-29":[43,-19,160,173],
  "head-30":[38,1,169,131],
  "head-32":[50,5,146,120],
  "head-33":[38,-13,167,142],
  "head-34":[43,-12,161,146],
  "head-35":[31,-8,170,167],
  "head-36":[45,0,155,158],
  "head-38":[39,-17,166,148],
  "head-39":[42,3,160,126],
  "head-40":[47,1,155,131],
  "head-41":[31,-23,183,183],
  "head-42":[46,1,155,154],
  "head-44":[34,-3,179,136],
  "head-46":[49,-18,151,149],
  "head-48":[48,1,147,147],
  "head-49":[43,-6,158,129],
  "head-50":[44,2,159,129],
  "head-52":[44,-15,160,151],
  "head-53":[40,-5,167,143],
  "head-54":[42,5,161,152],
  "head-55":[40,4,163,142],
  "head-57":[33,-14,182,167],
  "head-58":[38,1,171,130],
  "head-59":[50,-32,146,150],
  "head-60":[39,3,167,138],
  "head-61":[38,-16,169,149],
  "head-62":[48,-23,149,143],
  "head-63":[35,-5,173,134],
  "head-65":[39,-4,165,133]
 };
 for(const [head,dest] of Object.entries(fitted)){
  const item=ARMORY.items.find(x=>x.id===head);assert.deepEqual(item.dest,dest);
  for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
   const list=armoryDrawList({head,armor:'armor-02',face:{eyes:'eyes-01',hair:'hair-01',beard:'beard-04'}},sampleArmoryClip(role+pose,.6));
   const headParts=list.filter(p=>p.id===head);assert.ok(headParts.length);
   for(const p of headParts){assert.deepEqual(p.dest,dest);assert.ok(p.headGroup);}
   const face=list.find(p=>p.kind==='face'&&p.layer==='under');
   assert.ok(face&&face.headGroup);
   assert.ok(list.indexOf(face)<list.indexOf(headParts.at(-1)));
   const skull=list.find(p=>p.partId==='head-3q');
   if(skull.headFit)assert.deepEqual(skull.headFit.dest,dest);
   if(face.hairFit)assert.deepEqual(face.hairFit.dest,dest);
  }
 }
});

// Visual audit: each traced return has exactly one complementary foreground.
test("re-audited far brim and cloth returns render below the skull in all bodies and poses",()=>{
 const ids=["head-12","head-13","head-30","head-32","head-39","head-40","head-44","head-46","head-49","head-50","head-53","head-55","head-58","head-59","head-62","head-63","head-65","head-35","head-21"];
 for(const head of ids)for(const bodyMod of ["default","withered","skeletal","furry","spectral","construct"])for(const role of ["bruiser","rogue","ranged"])for(const pose of ["Idle","Walk","Windup","Attack","Recovery"]){
  const list=armoryDrawList({head,bodyMod,armor:"armor-02",face:{hair:"hair-01",beard:"beard-04",eyes:"eyes-01"}},sampleArmoryClip(role+pose,.6));
  const rear=list.findIndex(p=>p.id===head&&p.segment==="headRear"),skull=list.findIndex(p=>p.partId==="head-3q"),front=list.findIndex(p=>p.id===head&&p.segment==="headFront");
  assert.ok(rear>=0&&rear<skull&&skull<front,head);assert.deepEqual(list[rear].clip,HEADWEAR_OCCLUSION[head].rear);assert.deepEqual(list[rear].dest,list[front].dest);assert.deepEqual(list[front].exclude,[...(HEADWEAR_OCCLUSION[head].rear||[]),...(HEADWEAR_OCCLUSION[head].mid||[]),...(HEADWEAR_OCCLUSION[head].omit||[])]);
 }
});

test('second audit keeps recovered rear material behind the head across all rigs',()=>{
 for(const id of ['head-02','head-03','head-04','head-06','head-08','head-09','head-16','head-18','head-19','head-20','head-22','head-25','head-26','head-34','head-38','head-52','head-61','outer-01']){
  const fit=HEADWEAR_OCCLUSION[id];assert.ok(fit.rear?.length);assert.equal(fit.omit,undefined);
  for(const bodyMod of ['default','withered','skeletal','spectral','construct'])for(const role of ['bruiser','rogue','ranged'])for(const motion of ['Idle','Walk','Windup','Attack','Recovery']){
   const list=armoryDrawList({[id.startsWith('outer')?'outer':'head']:id,bodyMod,armor:'armor-02'},sampleArmoryClip(role+motion,.6));
   const rear=list.findIndex(p=>p.id===id&&p.segment==='headRear'),skull=list.findIndex(p=>p.partId==='head-3q'),front=list.findIndex(p=>p.id===id&&p.segment==='headFront');
   assert.ok(rear>=0&&rear<skull&&skull<front,id);assert.deepEqual(list[rear].clip,fit.rear);assert.deepEqual(list[front].exclude,fit.rear);assert.deepEqual(list[rear].dest,list[front].dest);
  }
 }
});
test('both animated sleeves cover their corresponding base arms before the hands',()=>{
 for(const armor of Object.keys(ARMOR_SLEEVES))for(const role of ['bruiser','rogue','ranged'])for(const motion of ['Idle','Walk','Windup','Attack','Recovery'])for(const t of [.2,.6,.9]){
  const list=armoryDrawList({armor},sampleArmoryClip(role+motion,t));
  for(const side of ['near','far']){
   const arms=list.filter(p=>p.kind==='base'&&p.side===side&&!p.partId.startsWith('hand-'));
   const sleeves=list.filter(p=>p.id===armor&&p.segment===side+'Sleeve');
   const hand=list.find(p=>p.kind==='base'&&p.side===side&&p.partId.startsWith('hand-'));
   assert.equal(arms.length,1);assert.equal(sleeves.length,1);
   assert.ok(list.indexOf(arms[0])<list.indexOf(sleeves[0])&&list.indexOf(sleeves[0])<list.indexOf(hand),armor+' '+side);
   assert.deepEqual(sleeves[0].pivot,arms[0].pivot);assert.equal(sleeves[0].angle,arms[0].angle);
  }
 }
});

test('iron nose guard uses its fitted full-mask geometry without removing the intentional face guard',()=>{
 const id='head-64',dest=[56,6,136,134];
 assert.deepEqual(ARMORY.items.find(x=>x.id===id).dest,dest);
 assert.deepEqual(HEADWEAR_OCCLUSION[id],{});
 for(const role of ['bruiser','rogue','ranged'])for(const pose of ['Idle','Walk','Windup','Attack','Recovery']){
  const list=armoryDrawList({head:id,armor:'armor-02',face:{eyes:'eyes-01',beard:'beard-16'}},sampleArmoryClip(role+pose,.6));
  const gear=list.filter(p=>p.id===id),face=list.findIndex(p=>p.kind==='face'&&p.layer==='under');
  assert.equal(gear.length,1);assert.deepEqual(gear[0].dest,dest);assert.ok(face<list.indexOf(gear[0]));assert.ok(!(gear[0].exclude||[]).length);
 }
});
