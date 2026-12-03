import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BASE_RIG,MODULAR_ATLAS_SIZES} from '../src/modular-bruiser-data.js';
import {ROGUE_MODULAR_NAMES,ROGUE_MODULAR_CATALOG,ROGUE_MODULAR_HASHES,ROGUE_MODULAR_PLACEMENTS,resolveRogueParts} from '../src/modular-rogue-data.js';
import {modularRogueTransforms,rogueAttachmentPoint,modularRogueWeaponPoint,paintModularRogue,createModularRogues} from '../src/modular-rogue.js';
import {warmAnimationFrames} from '../src/browser/animation-motion.js';
import {normalizePersonalization,normalizeRogueLook} from '../src/personalization.js';
import {editorData} from '../server/paperdoll-editor.js';
test('modular Rogue atlases have exact identity, transparent headers, separate and nonoverlapping tiles',()=>{
 for(const [i,name] of ROGUE_MODULAR_NAMES.entries()){
  const bytes=readFileSync(new URL('../assets/art/'+name+'.webp',import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),ROGUE_MODULAR_HASHES[name]);
  assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X');assert.ok(bytes[20]&16);
  assert.equal(bytes.readUIntLE(24,3)+1,128);assert.equal(bytes.readUIntLE(27,3)+1,160);
  const rects=ROGUE_MODULAR_PLACEMENTS[i].map(p=>ROGUE_MODULAR_CATALOG.items[p.asset].source);
  for(let j=0;j<rects.length;j++){const [x,y,w,h]=rects[j];assert.ok(x>=0&&y>=0&&x+w<=128&&y+h<=160);for(const [a,b,c,d] of rects.slice(0,j))assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y);}
  assert.equal(ROGUE_MODULAR_PLACEMENTS[i].length,i?22:21);
 }
});
test('joint inheritance and grip pin rotate with the correct hand across actual and isolated poses',()=>{
 for(const i of [0,1]){
  const parts=resolveRogueParts(i);
  for(const f of warmAnimationFrames('rogue')){
   const t=modularRogueTransforms(f);
   for(const q of Object.values(t))assert.ok(Object.values(q).every(Number.isFinite));
   for(const p of parts){
    const [w,h]=ROGUE_MODULAR_CATALOG.items[p.asset].dest.slice(2),q=rogueAttachmentPoint(p,p.pinX*w,p.pinY*h,t);
    const [x,y]=BASE_RIG.parts[p.joint].pivot,j=t[p.joint];
    assert.ok(Math.hypot(q.x-(j.x+(x+p.x)*Math.cos(j.a)-(y+p.y)*Math.sin(j.a)),q.y-(j.y+(x+p.x)*Math.sin(j.a)+(y+p.y)*Math.cos(j.a)))<1e-8);
    for(const a of [0,w])for(const b of [0,h]){const z=rogueAttachmentPoint(p,a,b,t);assert.ok(z.x>=-24&&z.x<=120&&z.y>=-24&&z.y<=136);}
   }
   for(const rear of [false,true])assert.ok(Object.values(modularRogueWeaponPoint(i,f,rear)).every(Number.isFinite));
  }
  for(const k of Object.keys(BASE_RIG.parts)){const t=modularRogueTransforms(0,{[k]:.45});assert.ok(Object.values(t[k]).every(Number.isFinite));}
 }
});
test('independent identity, headwear, mask and equipment visibility; legacy preferences preserved',()=>{
 assert.equal(normalizePersonalization({rogue:1}).rogue,1);assert.equal(normalizePersonalization({rogue:1}).rogueLook.model,'modular');
 assert.ok(resolveRogueParts(0).some(p=>p.id.endsWith('-hat')));
 assert.ok(resolveRogueParts(1).some(p=>p.id.endsWith('-hood')));assert.ok(!resolveRogueParts(1).some(p=>p.id.endsWith('-mask')));assert.ok(resolveRogueParts(1,{mask:true}).some(p=>p.id.endsWith('-mask')));
 assert.ok(!resolveRogueParts(1).some(p=>p.id.startsWith('hair-')));
 const face=resolveRogueParts(1,normalizeRogueLook({hair:3,beard:2,eyes:4,mask:false,headwear:'none'}),{portrait:true});
 assert.ok(face.some(p=>p.asset==='hair-3-front'));assert.ok(face.some(p=>p.asset==='beard-2'));assert.ok(face.some(p=>p.asset==='eyes-4-near'));assert.ok(!face.some(p=>/-(hood|mask)$/.test(p.id)));
});
test('editor uses actual game tiles and pose transforms for both modular presets',async()=>{
 const d=await editorData();for(const [i,name] of ROGUE_MODULAR_NAMES.entries()){const p=d.presets[name];assert.equal(p.fullHead,false);assert.equal(p.hashes[name],ROGUE_MODULAR_HASHES[name]);assert.ok(p.parts.some(p=>p.id.endsWith(i?'-hood':'-hat')));assert.ok(p.parts.every(p=>d.catalogs.rogueModular.items[p.asset]));}
 assert.deepEqual(d.roguePoseTracks.idle[0],modularRogueTransforms(0));assert.deepEqual(d.roguePoseTracks.walk[0],modularRogueTransforms(4));
});
test('opt-in cached actual draw calls, team and appearance separation, fallback',()=>{
 const calls=[];const ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??((...a)=>{if(k==='drawImage')calls.push(a);})});
 const makeCanvas=(width,height)=>({width,height,getContext:()=>ctx});
 const sources=Object.fromEntries(['universal-base','illustrated-identity',...ROGUE_MODULAR_NAMES].map(n=>[n,{name:n}]));
 assert.equal(createModularRogues({makeCanvas,sources}).frame(0,'#64b3ff'),null);
 const r=createModularRogues({makeCanvas,sources,enabled:true}),a=r.frame(0,'#64b3ff');
 assert.ok(a);assert.equal(r.frame(0,'#64b3ff'),a);assert.notEqual(r.frame(1,'#64b3ff'),a);assert.notEqual(r.frame(0,'#ff0000'),a);
 for(const i of [0,1])for(const f of warmAnimationFrames('rogue'))assert.ok(r.frame(i,'#64b3ff',f));
 assert.ok(calls.some(c=>c[0]===sources['universal-base']));assert.equal(r.fragments(0,'#64b3ff').length,3);
});

import {createStandeeRenderer} from '../src/standee-renderer.js';
test('default modular Rogue renders local and opposing teams without URL opt-in; explicit legacy and failed-load fallback remain',()=>{
 assert.equal(normalizePersonalization(null).rogueLook.model,'modular');
 assert.equal(normalizePersonalization({rogueLook:{model:'original'}}).rogueLook.model,'modular');
 assert.equal(normalizePersonalization({rogueLook:{model:'original',modelExplicit:true}}).rogueLook.model,'original');
 const calls=[],ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??((...a)=>{if(k==='drawImage')calls.push(a);})});
 const makeCanvas=(width,height)=>({width,height,getContext:()=>ctx});
 const sources=Object.fromEntries(['universal-base','illustrated-identity',...ROGUE_MODULAR_NAMES].map(n=>[n,{name:n}]));
 const legacy=[{name:'legacy0'},{name:'legacy1'}];
 const make=(personalization,modularRogueSources=sources)=>createStandeeRenderer({makeCanvas,makePath:d=>({d}),modular:false,personalization,modularRogueSources,rogueSources:legacy});
 const r=make({rogue:0});
 assert.equal(r.portrait('rogue').width,144);
 assert.equal(r.appearanceFor({id:1,type:'rogue',color:'#64b3ff'}),0);
 const p={id:2,type:'rogue',x:100,y:100,r:11,hp:10,maxHp:10,color:'#f58086',facing:0};
 assert.equal(r.piece(ctx,p,0,false),true);assert.ok(calls.some(a=>a[0]===sources['universal-base']));
 assert.equal(make({rogueLook:{model:'original',modelExplicit:true}}).portrait('rogue').width,128);
 assert.equal(make({},null).portrait('rogue').width,128);
});
