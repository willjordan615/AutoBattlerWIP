import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ARENA_SKINS} from '../src/browser/arena-skin-catalog.js';
import {paintGroundLight} from '../src/browser/arena-ground-light.js';

test('cached ground lighting clips the lip, wall shading and stepped shadows to the field',()=>{
 const calls=[];
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(t,k)=>t[k]??((...args)=>calls.push([k,...args]))});
 const o=Object.freeze({x:650,y:450,w:50,h:50});
 paintGroundLight(ctx,{obstacles:[o]});
 assert.deepEqual(calls.slice(0,4),[['save'],['beginPath'],['rect',20,20,680,480],['clip']]);
 assert.deepEqual(calls.at(-1),['restore']);
 assert.equal(calls.filter(([k])=>k==='fill').length,4);
 assert.ok(calls.some(([k,x,y])=>k==='lineTo'&&x>700&&y>500));
});

for(const m of ARENA_SKINS)test(m.id+' full-field floor and edge files match the delivery manifest',()=>{
 const root=new URL('../assets/art/'+m.assetDirectory+'/',import.meta.url);
 const {assets}=JSON.parse(readFileSync(new URL('manifest.json',root)));
 for(const layer of Object.values(m.floor)){
  assert.equal(layer.mode,'image');
  assert.deepEqual(layer.rect,[20,20,680,480]);
 }
 for(const id of new Set([...Object.values(m.floor),...m.perimeter.parts||[m.perimeter]].map(l=>l.asset))){
  const asset=assets.find(a=>a.id===id);
  const data=readFileSync(new URL(m.assets[id],root));
  assert.equal(createHash('sha256').update(data).digest('hex'),asset.sha256);
  if(id.startsWith('floor-'))assert.deepEqual(asset.dimensions,[680,480]);
 }
});
