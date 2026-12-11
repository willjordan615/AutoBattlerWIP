import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENA_SKINS,makeArenaCatalog,normalizeSkinSelection,validateSkin} from '../src/browser/arena-skin-catalog.js';
import {createArenaSkinSystem,readEquippedArena,saveEquippedArena} from '../src/browser/arena-skin.js';
const original=ARENA_SKINS[0],clone=()=>structuredClone(original),image=()=>({width:128,height:128}),storage={getItem:()=>null,setItem:()=>{}};
test('manifest schema, geometry, assets, and safe fallback',()=>{
 const c=makeArenaCatalog();
 assert.equal(normalizeSkinSelection({skin:'unknown',floor:'bad'},c).floor,'limestone');
 assert.equal(normalizeSkinSelection({skin:'courtyard'},c).skin,'courtyard');
 const m=clone();m.geometry.playable[0]=4;assert.throws(()=>validateSkin(m),/geometry/);
 const a=clone();a.floor.limestone.asset='missing';assert.throws(()=>validateSkin(a),/missing asset/);
 const b=clone();b.assetDirectory='../bad';assert.throws(()=>validateSkin(b),/directory/);
});
test('second skin is data only; optional tile and part layers validate',async()=>{
 const m=clone();m.id='test-second';m.label='Test fixture';
 m.floor.limestone={mode:'tile',asset:'floor-limestone',rect:[20,20,680,480],tileWidth:128};
 m.perimeter={mode:'parts',parts:[{mode:'image',asset:'perimeter',rect:[0,0,720,20],crop:[0,0,1,.04]}]};
 const s=createArenaSkinSystem({manifests:[original,m],storage,loadImage:async()=>image()});
 await s.load();assert.equal(s.status().loaded,20);s.set({skin:'test-second'});await s.load();assert.equal(s.current().skin,'test-second');assert.equal(s.status().ready,true);assert.equal(s.status().loaded,20);
 s.set({skin:'courtyard'});assert.equal(s.status().ready,false);assert.equal(s.status().loaded,0);
});
test('stale decode cannot install a deselected collection',async()=>{
 const q=[];const s=createArenaSkinSystem({storage,loadImage:()=>new Promise(r=>q.push(r))});
 const first=s.load();s.set({skin:'courtyard'});for(const r of q)r(image());await first;assert.equal(s.status().ready,false);assert.equal(s.status().loaded,0);
});
test('decode failure stays on fallback and can retry',async()=>{
 let fail=true;const s=createArenaSkinSystem({storage,loadImage:async()=>{if(fail)throw Error('decode');return image();}});
 assert.equal(await s.load(),false);assert.equal(s.status().ready,false);assert.match(s.status().error,/decode/);
 fail=false;assert.equal(await s.load(),true);assert.equal(s.status().ready,true);
});

test('settings mount tolerates headless and mocked browser roots',()=>{
 const s=createArenaSkinSystem({storage});assert.doesNotThrow(()=>s.mount({}));assert.doesNotThrow(()=>s.mount(null));
});

test('every registered skin uses the shared catalog with exact geometry',async()=>{
 const c=makeArenaCatalog();assert.ok(c.byId.has('glassmire')&&c.byId.has('infernal-foundry'));
 const system=createArenaSkinSystem({storage:null,loadImage:async()=>image()});
 for(const m of c.list){validateSkin(m);system.set({skin:m.id});assert.equal(await system.load(),true);assert.equal(system.status().loaded,Object.keys(m.assets).length);assert.equal(system.current().skin,m.id);}
 system.set({skin:'courtyard'});assert.equal(system.status().loaded,0);assert.equal(system.status().ready,false);
});

test('arena equipment defaults to courtyard, validates persisted selections, and supports legacy migration',()=>{
 const data=new Map(),s={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 assert.equal(readEquippedArena(s).skin,'courtyard');
 assert.equal(saveEquippedArena({skin:'infernal-foundry',floor:'nonsense'},s),true);
 const fit=readEquippedArena(s);assert.equal(fit.skin,'infernal-foundry');assert.equal(fit.floor,ARENA_SKINS[1].slots.floor.default);
 assert.equal(saveEquippedArena({skin:'glassmire'},null),false);
 data.set('ab-arena-skin-v2','{"skin":"missing"}');assert.equal(readEquippedArena(s).skin,'courtyard');
 data.delete('ab-arena-skin-v2');data.set('ab-glassmire-stage-v1','{"skin":"glassmire","floor":"moonstone"}');
 assert.equal(readEquippedArena(s).floor,'moonstone');
});
test('temporary preview and match override never overwrite the equipped arena',async()=>{
 const data=new Map(),s={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 saveEquippedArena({skin:'infernal-foundry'},s);
 const system=createArenaSkinSystem({storage:s,loadImage:async()=>image(),defaultSkin:'courtyard'});
 assert.equal(system.current().skin,'infernal-foundry');
 system.set({skin:'courtyard'},{persist:false});
 assert.equal(readEquippedArena(s).skin,'infernal-foundry');
 system.set(readEquippedArena(s),{persist:false});await system.load();assert.equal(system.status().ready,true);
});
