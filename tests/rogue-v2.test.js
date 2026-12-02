import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ROGUE_V2_PARTS,ROGUE_V2_STYLES,rogueV2Transforms,rogueV2WeaponPoint,paintRogueV2} from '../src/rogue-v2-rig.js';
import {createRoguePaperdolls,rogueWeaponPoint} from '../src/rogue-paperdoll.js';
import {warmAnimationFrames} from '../src/browser/animation-motion.js';
test('v2 Rogue contains the verified independent art components',()=>{
 const b=readFileSync(new URL('../assets/art/rogue-v2.webp',import.meta.url));assert.equal(b.length,11422);assert.equal(createHash('sha256').update(b).digest('hex'),'fa12f8025d4ac2274c06c4db2460ff8caae5efdc3253385d8e02bb5e20963c98');
 assert.equal(b.toString('ascii',8,16),'WEBPVP8X');assert.ok(b[20]&16);assert.equal(b.readUIntLE(24,3)+1,124);assert.equal(b.readUIntLE(27,3)+1,174);
 assert.equal(ROGUE_V2_PARTS.length,19);
 for(const [i,[name,x,y,w,h]] of ROGUE_V2_PARTS.entries()){assert.ok(x>=0&&y>=0&&x+w<=124&&y+h<=174,name);for(const [,a,c,d,e] of ROGUE_V2_PARTS.slice(i+1))assert.ok(x+w<=a||a+d<=x||y+h<=c||c+e<=y);}
});
test('articulated poses have independent attached props and retain cache identity',()=>{
 assert.equal(ROGUE_V2_STYLES.length,3);
 const point=(t,x,y)=>({x:t.x+x*Math.cos(t.a)-y*Math.sin(t.a),y:t.y+x*Math.sin(t.a)+y*Math.cos(t.a)});
 const calls=[],ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??((...a)=>calls.push([k,...a]))}),atlas={};
 paintRogueV2(ctx,atlas,0);assert.equal(calls.filter(c=>c[0]==='drawImage').length,19);
 const doll=createRoguePaperdolls({makeCanvas:(width,height)=>({width,height,getContext:()=>ctx}),sources:[{},{},atlas]});
 assert.equal(doll.resolveAppearance(2),2);
 assert.notDeepEqual(rogueV2Transforms(4).nearShin,rogueV2Transforms(6).nearShin);
 assert.equal(new Set([10,16,22].map(i=>JSON.stringify(rogueV2Transforms(i)))).size,3);
 for(const i of warmAnimationFrames('rogue')){
  const t=rogueV2Transforms(i);for(const part of Object.values(t))assert.ok(Object.values(part).every(Number.isFinite));
  for(const [prop,hand,x,y] of [['nearDagger','nearFore',24,71],['farDagger','farFore',67,72]]){const a=point(t[prop],x,y),b=point(t[hand],x,y);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-8);}
  for(const rear of [true,false])assert.deepEqual(rogueWeaponPoint(i,16,rear,2),rogueV2WeaponPoint(i,16,rear));
  const frame=doll.frame(2,'#64b3ff',i);assert.ok(frame);assert.equal(doll.frame(2,'#64b3ff',i),frame);
 }
});
