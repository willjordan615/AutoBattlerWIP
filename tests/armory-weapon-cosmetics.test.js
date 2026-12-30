import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPON_SKINS,primaryWeapon,equipWeaponCosmetic,weaponSkinId} from '../src/armory-weapon-cosmetics.js';
import {defaultArmoryProfile,validateArmoryProfile,validateWireOutfit,normalizeOutfit,setArmoryWeapon,outfitKey,readArmoryProfile,saveArmoryProfile,armoryItem} from '../src/armory-outfit.js';
import {prices,lockedGear} from '../src/crown-catalog.js';
import {createWeaponSkinRenderer,WEAPON_TINT_BUDGET} from '../src/armory-weapon-renderer.js';
import {ARMORY_PROPS,armoryPropPoint} from '../src/armory-props.js';
import {sampleArmoryClip} from '../src/character-motion.js';
test('30 original weapon appearances fit their assigned family and have one stable entitlement each',()=>{
 assert.equal(new Set(WEAPON_SKINS.map(e=>e.id)).size,30);
 for(const kind of ['sword','shield','dagger','staff','bow']){
  const items=WEAPON_SKINS.filter(e=>e.kind===kind);assert.equal(items.length,6);
  assert.deepEqual(items.map(e=>prices[e.id]),[500,500,1500,1500,1500,3000]);
  for(const e of items){
   const [x,y,w,h]=e.rect;assert.ok(x>=0&&y>=0&&x+w<=384&&y+h<=384);
   for(const p of [e.grip,...(e.tips|| (e.tip?[e.tip]:[]))])assert.ok(p[0]>=0&&p[0]<w&&p[1]>=0&&p[1]<h);
   assert.deepEqual(armoryItem(e.id),e);
   if(e.tip)assert.ok(Math.hypot(e.tip[0]-e.grip[0],e.tip[1]-e.grip[1])>20);
   if(kind==='bow')assert.ok(e.tips[0][0]<e.grip[0]&&e.tips[1][0]<e.grip[0]&&e.tips[0][1]<e.grip[1]&&e.tips[1][1]>e.grip[1]);
  }
 }
});
test('weapon looks save, validate, preserve old profiles, and do not alter attack effect sockets',()=>{
 const p=defaultArmoryProfile(),old=structuredClone(p);
 p.bruiser=equipWeaponCosmetic(equipWeaponCosmetic(p.bruiser,'sword','sword-03'),'shield','shield-04');
 p.rogue=equipWeaponCosmetic(p.rogue,'dagger','dagger-06');
 p.ranged=equipWeaponCosmetic(setArmoryWeapon(p.ranged,'bow'),'bow','bow-02');
 assert.deepEqual(validateArmoryProfile(p),p);assert.deepEqual(validateArmoryProfile(old),old);
 assert.deepEqual(lockedGear(p,['sword-03']),['shield-04','dagger-06','bow-02']);
 assert.equal(validateArmoryProfile({...p,rogue:{...p.rogue,weaponSkin:'sword-01'}}),null);
 assert.equal(validateArmoryProfile({...p,ranged:{...p.ranged,shieldSkin:'shield-01'}}),null);
 assert.equal(validateWireOutfit({...p.bruiser,weaponSkin:'made-up'}),null);
 assert.equal(validateWireOutfit({...p.bruiser,weaponSkin:'shield-01'}),null);
 assert.equal(validateWireOutfit({...p.ranged,weaponSkin:'staff-01'}),null);
 assert.equal(weaponSkinId(setArmoryWeapon(p.ranged,'staff'),'staff'),'');
 assert.equal(primaryWeapon('ranged',p.ranged),'bow');
 assert.notEqual(outfitKey(old.bruiser),outfitKey(p.bruiser));
 const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
 assert.ok(saveArmoryProfile(storage,p));assert.deepEqual(readArmoryProfile(storage),p);
 for(const type of ['bruiser','rogue','ranged'])for(const t of [0,.2,.5,.8,1]){
  const pose=sampleArmoryClip(type+'Attack',t),base={...p[type]};delete base.weaponSkin;delete base.shieldSkin;
  assert.deepEqual(armoryPropPoint(type,pose,base),armoryPropPoint(type,pose,p[type]));
 }
});
test('selected weapon pages load lazily; pressure trims; tinted items stay bounded',async()=>{
 const calls=[],draws=[],ctx={save(){},restore(){},translate(){},rotate(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},drawImage(...a){draws.push(a);},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}};
 const r=createWeaponSkinRenderer({makeCanvas:(width,height)=>({width,height,getContext:()=>ctx}),load:async name=>{calls.push(name);return {naturalWidth:384,naturalHeight:384}},tint(){}});
 const pose=sampleArmoryClip('bruiserAttack',.5),fit={weaponSkin:'sword-01'};
 assert.equal(r.draw(ctx,'sword',fit,'#ff0000',pose),false);await Promise.resolve();await Promise.resolve();
 assert.equal(calls.length,2);assert.ok(r.ready('sword-01'));assert.ok(r.draw(ctx,'sword',fit,'#ff0000',pose));
 assert.equal(r.draw(ctx,'dagger',fit,'#ff0000',pose),false);
 await r.prepareAll();assert.equal(calls.length,6);
 for(const e of WEAPON_SKINS)for(let i=0;i<12;i++)assert.ok(r.thumbnail(e.id,'#'+i.toString(16).padStart(6,'0')));
 assert.ok(r.stats().pieces.estimatedBytes<=WEAPON_TINT_BUDGET);
 r.trim('pressure');assert.equal(r.stats().source.entries,0);assert.equal(r.stats().pieces.entries,0);
});

test('held equipment has compact cycle and browse controls, not arbitrary fitting controls',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('armory.html'),/data-slot="weapon"/);assert.match(read('armory.html'),/data-slot="shield"/);
 assert.match(read('src/browser/armory-scene-controls.js'),/\['weapon','Weapon'\],\['shield','Shield'\]/);
 assert.match(read('src/armory-preview.js'),/row.hidden=key==='shield'&&role!=='bruiser'/);
 assert.match(read('src/armory-weapon-controls.js'),/Hand fitted · fixed position/);
});
