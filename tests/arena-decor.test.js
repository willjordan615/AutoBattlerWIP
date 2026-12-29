import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ARENA_SKINS} from '../src/browser/arena-skin-catalog.js';

for(const m of ARENA_SKINS)test(m.id+' fixtures fit the rear wall at maximum sway',()=>{
 const root=new URL('../assets/art/'+m.assetDirectory+'/',import.meta.url);
 const {assets}=JSON.parse(readFileSync(new URL('manifest.json',root)));
 let right=0;
 for(const p of [...m.placements].sort((a,b)=>a.x-b.x)){
  assert.ok(p.bottom<=0&&p.bottom-p.height>=-112);
  let edge=0;
  for(const id of m.slots[p.slot].values){
   if(id==='none')continue;
   const record=assets.find(a=>a.id===id);
   const data=readFileSync(new URL(m.assets[id],root));
   assert.equal(createHash('sha256').update(data).digest('hex'),record.sha256);
   const [w,h]=record.dimensions,motion=m.props[id].motion;
   const r=w/h*p.height/2+(motion?motion.amplitude+motion.reactivity:0);
   assert.ok(p.x-r>=right&&p.x+r<=720,id+' clearance '+(p.x-r-right));
   edge=Math.max(edge,p.x+r);
  }
  right=edge;
 }
});

test('courtyard shares heraldry and keeps stationary banners on reduced motion',async()=>{
 const previous=globalThis.Image;
 let loads=0;
 try{
  globalThis.Image=class{set src(url){assert.match(url,/heraldry\.webp/);loads++;this.onload();}};
  const {drawCourtyardAmbient}=await import('../src/browser/courtyard-ambient.js?decor-test');
  const calls=[];
  const ctx=new Proxy({drawImage:(im,...args)=>{if(im instanceof Image)calls.push(args);}},{get:(t,k)=>t[k]??(()=>{})});
  const draw=animate=>drawCourtyardAmbient(ctx,{},1,{animate,units:[{x:116,y:10,hp:10}]});
  draw(false);
  assert.deepEqual(calls.map(a=>a[0]),[0,128,0,256,256]);
  calls.length=0;
  draw(true);
  assert.equal(calls.length,12);
  assert.equal(calls[0][4],116-32);
  assert.equal(loads,1);
 }finally{if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;}
});
