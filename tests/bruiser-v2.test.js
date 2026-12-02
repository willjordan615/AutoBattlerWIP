import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BRUISER_V2_PARTS,bruiserV2Transforms,bruiserV2WeaponPoint,paintBruiserV2} from '../src/bruiser-v2-rig.js';
import {bruiserWeaponPoint,createBruiserPaperdoll} from '../src/bruiser-paperdoll.js';
import {warmAnimationFrames} from '../src/browser/animation-motion.js';
test('v2 atlas has twenty nonoverlapping transparent component regions',()=>{
 const b=readFileSync(new URL('../assets/art/bruiser-v2.webp',import.meta.url));
 assert.equal(b.length,13346);assert.equal(createHash('sha256').update(b).digest('hex'),'079c68a5e1e71bd1f0e278309be8868157f20d86bd0c44edab3db473107220b8');
 assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b[20]&16);assert.equal(b.readUIntLE(24,3)+1,128);assert.equal(b.readUIntLE(27,3)+1,224);
 assert.equal(BRUISER_V2_PARTS.length,20);
 for(const [i,[name,x,y,w,h]] of BRUISER_V2_PARTS.entries()){assert.ok(x>=0&&y>=0&&x+w<=128&&y+h<=224,name);for(const [,a,c,d,e] of BRUISER_V2_PARTS.slice(i+1))assert.ok(x+w<=a||a+d<=x||y+h<=c||c+e<=y);}
});
test('independent limbs and equipment share one deterministic cached rig',()=>{
 const a=bruiserV2Transforms(4),b=bruiserV2Transforms(6);
 assert.notDeepEqual(a.nearShin,b.nearShin);assert.notDeepEqual(a.farShin,b.farShin);
 const calls=[],ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??((...v)=>calls.push([k,...v]))});
 const atlas={};paintBruiserV2(ctx,atlas,0);
 const draw=calls.filter(c=>c[0]==='drawImage');assert.equal(draw.length,20);
 for(const name of ['sword','shield']){const [,x,y,w,h]=BRUISER_V2_PARTS.find(p=>p[0]===name);assert.ok(draw.some(c=>c[1]===atlas&&c[2]===x&&c[3]===y&&c[4]===w&&c[5]===h));}
 const doll=createBruiserPaperdoll({makeCanvas:(width,height)=>({width,height,getContext:()=>ctx}),sources:[{},{},atlas]});
 for(const frame of warmAnimationFrames('bruiser')){const t=bruiserV2Transforms(frame);for(const v of Object.values(t))assert.ok(Object.values(v).every(Number.isFinite));assert.deepEqual(bruiserWeaponPoint(frame,22,2),bruiserV2WeaponPoint(frame));const art=doll.frame('#64b3ff',frame,2);assert.ok(art);assert.equal(doll.frame('#64b3ff',frame,2),art);}
});
