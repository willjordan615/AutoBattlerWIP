import test from 'node:test';
import assert from 'node:assert/strict';
import {ARMORY_PROPS,armoryPropNames,armoryPropPoint,armoryPropTransform} from '../src/armory-props.js';
import {ARMORY_CLIPS,sampleArmoryClip,armoryMotionPose,armoryGrip} from '../src/character-motion.js';
import {ARMORY} from '../src/armory-data.js';
import {armoryDrawList,normalizeOutfit,outfitKey,readOutfit,saveOutfit,tintPixels,createArmoryRenderer} from '../src/armory-renderer.js';
test('shared assembly resolves every mixed outfit without mutating input',()=>{
 for(const head of ['',...ARMORY.items.filter(x=>x.slot==='head').map(x=>x.id)])
 for(const armor of ARMORY.items.filter(x=>x.slot==='armor').map(x=>x.id))
 for(const outer of ['',...ARMORY.items.filter(x=>x.slot==='outer').map(x=>x.id)]){
  const value=Object.freeze({head,armor,outer}),resolved=normalizeOutfit(value);
  for(const pose of Object.keys(ARMORY.base.poseExamples)){
   const parts=armoryDrawList(value,pose),gear=parts.filter(x=>x.id).map(x=>x.id);
   assert.ok(gear.includes(armor));assert.equal(gear.includes(head),!!resolved.head);assert.equal(gear.includes(outer),!!outer);
   assert.ok(parts.every(x=>x.kind==='face'||x.source.length===4&&x.dest.every(Number.isFinite)));
  }
 }
});
test('cosmetic normalization is bounded and rejects arbitrary input',()=>{
 assert.deepEqual(normalizeOutfit({head:{id:'head-02'},armor:'__proto__',outer:'armor-01',extra:42}),{head:'',armor:'armor-02',outer:''});
 assert.equal(outfitKey({armor:'armor-02'}),outfitKey({armor:'armor-02',extra:1}));
 const storage=new Map(),adapter={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 assert.equal(readOutfit(adapter),null);assert.ok(saveOutfit(adapter,{head:'head-03',armor:'armor-04',outer:'outer-01'}));assert.deepEqual(readOutfit(adapter),{head:'',armor:'armor-04',outer:'outer-01'});
 assert.equal(readOutfit({getItem:()=>'{'}),null);
});
test('shared renderer has bounded caches, stable keys, and a missing-art fallback',async()=>{
 const makeCanvas=(width,height)=>({width,height,getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(width*height*4)}),putImageData(){},save(){},restore(){},translate(){},scale(){},rotate(){},fillRect(){},beginPath(){},rect(){},moveTo(){},lineTo(){},closePath(){},clip(){}})});
 const load=async name=>({naturalWidth:name==='armory-base.webp'?512:name.startsWith('miniature-')?576:384,naturalHeight:name==='armory-base.webp'?276:name.startsWith('miniature-')?240:384});
 const r=createArmoryRenderer({makeCanvas,load,teamLimit:2,frameLimit:3});
 assert.equal(r.frame({armor:'armor-01'},'#123456'),null);await r.prepare();assert.ok(r.ready());
 const first=r.frame({armor:'armor-01'},'#123456');assert.ok(first);assert.equal(first,r.frame({armor:'armor-01'},'#123456'));
 for(const color of ['#123456','#abcdef','#fa0033'])for(const pose of ['idle','step','wide','reach'])r.frame({armor:'armor-02'},color,pose);
 assert.deepEqual(r.cacheSizes(),{teams:2,frames:3});
});
test('invalid tint color uses safe blue and preserves neutral pixels',()=>{
 const a=new Uint8ClampedArray([150,40,180,200,100,20,30,255]),b=new Uint8ClampedArray(a),m=new Uint8ClampedArray([255,0,0,255,0,0,0,255]);
 tintPixels(a,m,'invalid');tintPixels(b,m,'#64b3ff');assert.deepEqual(a,b);assert.deepEqual([...a.slice(4)],[100,20,30,255]);assert.equal(a[3],200);
});
test('authored motion is finite, distance-driven and uses one limb/grip transform',()=>{
 for(const clip of Object.keys(ARMORY_CLIPS))for(let i=0;i<=100;i++){
  const pose=sampleArmoryClip(clip,i/100),parts=armoryDrawList({armor:'armor-02'},pose);
  assert.ok(Object.hasOwn(ARMORY.base.poseExamples,pose.name));
  for(const side of ['near','far']){
   const grip=armoryGrip(pose,side);assert.ok(Object.values(grip).every(Number.isFinite));
   const joint=ARMORY.base.slots[side+'Arm'].pivot;
   const limb=parts.filter(p=>p.kind==='base'&&p.pivot?.[0]===joint[0]&&p.pivot?.[1]===joint[1]);
   assert.equal(limb.length,2);assert.ok(limb.every(p=>p.angle===grip.angle));
  }
 }
 assert.deepEqual(armoryMotionPose({type:'rogue',moving:true,gaitPhase:1},0),armoryMotionPose({type:'rogue',moving:true,gaitPhase:1},100));
 assert.deepEqual(armoryMotionPose({type:'rogue',attackPhase:'recovery'},0,false),sampleArmoryClip('rogueIdle',0));
 assert.doesNotThrow(()=>armoryDrawList({},'constructor'));
});
test('illustrated prop transforms use the exact measured hand grip',()=>{
 for(const type of ['bruiser','rogue','ranged'])for(const clip of Object.keys(ARMORY_CLIPS))for(let i=0;i<=20;i++){
  const pose=sampleArmoryClip(clip,i/20);
  for(const name of armoryPropNames(type)){
   const {side}=ARMORY_PROPS[name],t=armoryPropTransform(name,pose),g=armoryGrip(pose,side);
   assert.equal(t.x,g.x);assert.equal(t.y,g.y);assert.ok(Number.isFinite(t.rotation));
  }
  assert.ok(Object.values(armoryPropPoint(type,pose)).every(Number.isFinite));
 }
});

test('three chassis profiles preserve legacy outfits and independent choices',async()=>{
 const {defaultArmoryProfile,readArmoryProfile,saveArmoryProfile,validateArmoryProfile,validateSeatOutfits,outfitForChassis,ARMORY_PROFILE_KEY}=await import('../src/armory-outfit.js');
 const old={head:'head-03',armor:'armor-04',outer:''},m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 saveOutfit(storage,old);const migrated=readArmoryProfile(storage);assert.deepEqual(migrated,{bruiser:old,rogue:old,ranged:old});
 migrated.rogue.armor='armor-08';assert.equal(migrated.bruiser.armor,'armor-04');
 assert.ok(saveArmoryProfile(storage,migrated));assert.deepEqual(readArmoryProfile(storage),migrated);
 assert.equal(outfitForChassis(migrated,'rogue').armor,'armor-08');assert.equal(outfitForChassis(old,'ranged').armor,'armor-04');
 assert.equal(validateArmoryProfile({...migrated,extra:1}),null);assert.equal(validateSeatOutfits({...migrated,ranged:{...old,hp:99}}),null);
 assert.ok(validateArmoryProfile(defaultArmoryProfile()));assert.ok(m.has(ARMORY_PROFILE_KEY));
});

test('nudges are bounded, isolated per slot, and applied to every segment in every pose',async()=>{
 const {nudgeOutfit,equipArmoryItem,outfitOffset,validateWireOutfit,defaultArmoryProfile,validateArmoryProfile}=await import('../src/armory-outfit.js');
 const original={head:'head-01',armor:'armor-01',outer:'outer-04'};
 const adjusted=nudgeOutfit(nudgeOutfit(original,'armor',6,-4),'outer',-3,5);
 assert.deepEqual(outfitOffset(adjusted,'armor'),[6,-4]);assert.deepEqual(outfitOffset(original,'armor'),[0,0]);
 for(const pose of Object.keys(ARMORY.base.poseExamples)){
  const before=armoryDrawList(original,pose),after=armoryDrawList(adjusted,pose);
  assert.equal(before.length,after.length);
  for(let i=0;i<before.length;i++){const a=before[i],b=after[i];if(!a.dest)continue;const [x,y]=a.kind==='armor'?[6,-4]:a.kind==='outer'?[-3,5]:[0,0];assert.deepEqual(b.dest,[a.dest[0]+x,a.dest[1]+y,a.dest[2],a.dest[3]]);assert.deepEqual(b.pivot,a.pivot);}
 }
 assert.notEqual(outfitKey(original),outfitKey(adjusted));
 assert.deepEqual(outfitOffset(nudgeOutfit(adjusted,'armor',999,-999),'armor'),[24,-24]);
 assert.deepEqual(outfitOffset(equipArmoryItem(adjusted,'armor','armor-02'),'armor'),[0,0]);
 assert.deepEqual(outfitOffset(equipArmoryItem(adjusted,'armor','armor-02'),'outer'),[-3,5]);
 assert.deepEqual(outfitOffset(nudgeOutfit(adjusted,'armor',0,0,{reset:true}),'armor'),[0,0]);
 assert.equal(validateWireOutfit({...original,offsets:{armor:[25,0]}}),null);
 assert.equal(validateWireOutfit({...original,offsets:{armor:[1.5,0]}}),null);
 assert.equal(validateWireOutfit({...original,offsets:{hp:[1,2]}}),null);
 assert.deepEqual(validateWireOutfit(adjusted),adjusted);
 const profile=defaultArmoryProfile();profile.rogue=adjusted;assert.deepEqual(validateArmoryProfile(profile),profile);assert.deepEqual(outfitOffset(profile.bruiser,'armor'),[0,0]);
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const {saveArmoryProfile,readArmoryProfile}=await import('../src/armory-outfit.js');assert.ok(saveArmoryProfile(storage,profile));assert.deepEqual(readArmoryProfile(storage),profile);
});

test('both illustrated themes display shared multiplayer profiles without requiring local customization',async()=>{
 const {showArmoryOutfits,defaultArmoryProfile}=await import('../src/armory-outfit.js');const shared=[null,defaultArmoryProfile(),null,null];
 assert.equal(showArmoryOutfits('standees','quick',shared),true);assert.equal(showArmoryOutfits('armory','quick',shared),true);assert.equal(showArmoryOutfits('classic','quick',shared),false);assert.equal(showArmoryOutfits('standees','solo',shared),true);assert.equal(showArmoryOutfits('standees','quick',[null,null,null,null]),true);assert.equal(showArmoryOutfits('standees','quick',[{hp:999}]),true);assert.equal(showArmoryOutfits('armory','solo',null),true);
});

test('ranged cosmetic bow survives validation, persistence and cache identity',async()=>{
 const {armoryRangedWeapon,setArmoryWeapon,validateArmoryProfile,defaultArmoryProfile,validateWireOutfit,saveArmoryProfile,readArmoryProfile}=await import('../src/armory-outfit.js');
 const profile=defaultArmoryProfile(),staff=profile.ranged;profile.ranged=setArmoryWeapon(staff,'bow');assert.equal(armoryRangedWeapon(profile.ranged),'bow');assert.notEqual(outfitKey(staff),outfitKey(profile.ranged));assert.deepEqual(validateArmoryProfile(profile),profile);assert.equal(validateWireOutfit({...staff,weapon:'invalid'}),null);assert.equal(validateArmoryProfile({...profile,rogue:{...profile.rogue,weapon:'bow'}}),null);assert.deepEqual(setArmoryWeapon(profile.ranged,'staff'),staff);
 assert.deepEqual(armoryPropNames('ranged',profile.ranged),['bow']);for(const phase of ['idle','walk','rangedWindup','rangedRecovery'])for(let i=0;i<=20;i++){const p=sampleArmoryClip(phase,i/20);assert.ok(Object.values(armoryPropPoint('ranged',p,profile.ranged)).every(Number.isFinite));}
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.ok(saveArmoryProfile(storage,profile));assert.deepEqual(readArmoryProfile(storage),profile);
});

test('body registry replaces parts, resolves attachment sockets and respects headwear',async()=>{
 const {BODY_MODS,bodyModFor}=await import('../src/armory-body-mods.js');
 const {setArmoryBody,defaultArmoryProfile,validateArmoryProfile,validateWireOutfit}=await import('../src/armory-outfit.js');
 const {recolorBodyPixels,createBodyModRegistry}=await import('../src/paperdoll-body-mods.js');
 assert.equal(BODY_MODS.ids.length,6);assert.equal(BODY_MODS.catalog.furry.name,'Werewolf');assert.equal(bodyModFor({bodyMod:'__proto__'}).id,'default');assert.throws(()=>createBodyModRegistry([]));
 const base={head:'',armor:'armor-02',outer:''},furry=setArmoryBody(base,'furry'),skeletal=setArmoryBody(base,'skeletal');
 assert.notEqual(outfitKey(base),outfitKey(furry));assert.notEqual(outfitKey(furry),outfitKey(skeletal));
 for(const pose of Object.keys(ARMORY.base.poseExamples)){
  const plain=armoryDrawList(base,pose),mod=armoryDrawList(skeletal,pose);
  assert.ok(mod.filter(p=>p.kind==='base').every(p=>p.atlas==='overlay'));assert.ok(!mod.some(p=>p.kind==='face'));
  assert.deepEqual(mod.filter(p=>p.kind==='base').map(p=>[p.dest,p.pivot,p.angle]),plain.filter(p=>p.kind==='base').map(p=>[p.dest,p.pivot,p.angle]));
  for(const id of ['furry','spectral','construct']){
   const fit=setArmoryBody(base,id),draw=armoryDrawList(fit,pose);
   assert.ok(draw.filter(p=>p.kind==='base').every(p=>p.atlas==='overlay'));assert.ok(!draw.some(p=>p.kind==='face'));
   assert.deepEqual(draw.filter(p=>p.kind==='base').map(p=>[p.dest,p.pivot,p.angle]),plain.filter(p=>p.kind==='base').map(p=>[p.dest,p.pivot,p.angle]));
   assert.ok(armoryDrawList({...fit,head:'head-01'},pose).some(p=>p.id==='head-01'));
  }
 }
 const profile=defaultArmoryProfile();profile.rogue=furry;profile.ranged=skeletal;assert.deepEqual(validateArmoryProfile(profile),profile);
 assert.equal(validateWireOutfit({...base,bodyMod:'unknown'}),null);assert.equal(validateWireOutfit({...base,bodyMod:{id:'furry'}}),null);assert.deepEqual(setArmoryBody(furry,'default'),base);
 const pixels=new Uint8ClampedArray([26,21,25,255,225,163,105,210,50,60,70,0]);recolorBodyPixels(pixels,bodyModFor({bodyMod:'withered'}).palette);
 assert.deepEqual([...pixels.slice(0,4)],[26,21,25,255]);assert.equal(pixels[7],210);assert.notEqual(pixels[4],225);assert.deepEqual([...pixels.slice(8)],[50,60,70,0]);
});
test('optional body artwork loads on demand and does not poison cached default frames',async()=>{
 const makeCanvas=(width,height)=>({width,height,getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(width*height*4)}),putImageData(){},save(){},restore(){},translate(){},scale(){},rotate(){},fillRect(){},beginPath(){},rect(){},moveTo(){},lineTo(){},closePath(){},clip(){}})});
 const loads=[];const load=async name=>{loads.push(name);return {naturalWidth:name==='armory-base.webp'||name.startsWith('armory-body-')?512:name.startsWith('miniature-')?576:384,naturalHeight:name==='armory-base.webp'||name.startsWith('armory-body-')?276:name.startsWith('miniature-')?240:384};};
 const r=createArmoryRenderer({makeCanvas,load});await r.prepare();assert.equal(loads.filter(n=>n.startsWith('armory-body-')).length,0);
 const base={head:'',armor:'armor-02',outer:''},fit={...base,bodyMod:'furry'},a=r.frame(base,'#123456');assert.equal(r.frame(fit,'#123456'),a);
 await r.prepareBody('furry');assert.ok(r.bodyReady('furry'));assert.notEqual(r.frame(fit,'#123456'),a);assert.equal(loads.filter(n=>n.startsWith('armory-body-')).length,1);
});
