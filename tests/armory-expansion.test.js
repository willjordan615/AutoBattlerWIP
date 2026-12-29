import test from 'node:test';
import assert from 'node:assert/strict';
import {ARMORY} from '../src/armory-data.js';
import {EXPANSION_ITEMS} from '../src/armory-expansion-data.js';
import {prices,lockedGear} from '../src/crown-catalog.js';
import {createArmoryRenderer} from '../src/armory-renderer.js';
import {defaultArmoryProfile,validateArmoryProfile} from '../src/armory-outfit.js';
const makeCanvas=(width,height)=>({width,height,getContext:()=>({drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},save(){},restore(){},translate(){},scale(){},rotate(){},fillRect(){},beginPath(){},rect(){},moveTo(){},lineTo(){},closePath(){},clip(){}})});
const image=name=>({naturalWidth:name==='armory-base.webp'?512:name.startsWith('miniature-')?576:384,naturalHeight:name==='armory-base.webp'?276:name.startsWith('miniature-')?240:384});
test('expansion pages preserve legacy IDs, prices and legal nonoverlapping rects',()=>{
 assert.equal(EXPANSION_ITEMS.length,144);
 assert.equal(new Set(ARMORY.items.map(e=>e.id)).size,178);
 const page=ARMORY.items.filter(x=>x.page);
 for(const item of page){
  assert.equal(prices[item.id],item.price);assert.ok(item.price>0||item.replacesLegacy);
  const [x,y,w,h]=item.rect;assert.ok(w>0&&h>0&&x>=0&&y>=0&&x+w<=384&&y+h<=384);
  for(const other of page.filter(e=>e.slot===item.slot&&e.page===item.page&&e.id!==item.id)){
   const [a,b,c,d]=other.rect;assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y);
  }
 }
 assert.equal(Object.values(prices).filter(n=>n===0).length,13);
 for(const e of ARMORY.items.filter(e=>!e.page||e.replacesLegacy)){const n=Number(e.id.split('-')[1]);assert.equal(prices[e.id],n<=4||e.id==='armor-12'?0:n<=8?500:n<=12?1500:3000);}
 const fit=defaultArmoryProfile();fit.bruiser.head=fit.rogue.head='head-17';fit.ranged.armor='armor-18';
 assert.deepEqual(validateArmoryProfile(fit),fit);assert.deepEqual(lockedGear(fit,[]),['head-17','armor-18']);assert.deepEqual(lockedGear(fit,['head-17']),['armor-18']);
});
test('new art loads only selected pages, shares in-flight loads and bounds per-piece tint',async()=>{
 const names=[],load=async name=>{names.push(name);return image(name);};
 const r=createArmoryRenderer({makeCanvas,load});await r.prepare();
 assert.equal(names.filter(n=>/-2(?:-mask)?\./.test(n)).length,0);
 assert.ok(r.frame({head:'head-17',armor:'armor-01'},'#123456'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(names.filter(n=>/-2(?:-mask)?\./.test(n)),['armory-head-2.webp','armory-head-2-mask.png']);
 assert.ok(r.expansionReady('head'));assert.ok(r.thumbnail('head-17','#ff0000'));
 assert.ok(r.frame({head:'head-43',armor:'armor-02'},'#123456'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(r.expansionReady('head',3));
 assert.ok(r.frame({head:'head-64',armor:'armor-02'},'#123456'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(r.expansionReady('head',5));
 assert.ok(!r.expansionReady('armor',2));
 await r.prepareExpansion();assert.equal(names.filter(n=>/-2(?:-mask)?\./.test(n)).length,6);
 for(let i=0;i<20;i++)for(const e of EXPANSION_ITEMS)r.thumbnail(e.id,'#'+(0x100000+i*1000).toString(16));
 const stats=r.resourceStats().expansion;assert.ok(stats.pieces.estimatedBytes<=stats.pieces.budgetBytes);
 assert.equal(stats.source.entries,24);r.trim('pressure');assert.equal(r.resourceStats().expansion.source.entries,0);
});
test('unavailable optional atlas retains existing fighter and blocks thumbnail without breaking base',async()=>{
 const r=createArmoryRenderer({makeCanvas,load:async name=>{if(name==='armory-armor-2.webp')throw Error('missing');return image(name);}});
 await r.prepare();const results=await r.prepareExpansion();assert.deepEqual(results.slice(0,3),[true,false,true]);assert.ok(results.slice(3).every(Boolean));
 assert.ok(r.ready());assert.ok(r.frame({armor:'armor-18'},'#ff0000'));assert.equal(r.thumbnail('armor-18','#ff0000'),null);
 assert.ok(r.thumbnail('armor-01','#ff0000'));assert.equal(r.error(),null);
});

test('similarity-only remasters keep the original ID, price, selected fit and ownership',()=>{
 const replacements=EXPANSION_ITEMS.filter(e=>e.replacesLegacy);
 assert.equal(replacements.length,14);
 assert.equal(new Set(replacements.map(e=>e.id)).size,14);
 for(const e of replacements){
  assert.equal(ARMORY.items.filter(x=>x.id===e.id).length,1);
  assert.equal(ARMORY.items.find(x=>x.id===e.id).page,e.page);
  const fit=defaultArmoryProfile();fit.bruiser[e.slot]=e.id;
  assert.deepEqual(validateArmoryProfile(fit),fit);
  assert.deepEqual(lockedGear(fit,[e.id]),[]);
 }
});
