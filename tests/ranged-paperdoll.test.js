import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRangedPaperdolls,rangedAppearance,RANGED_ATLASES,inkHoodedEdges,rangedWeaponPoint} from '../src/ranged-paperdoll.js';
import {createStandeeRenderer} from '../src/standee-renderer.js';

test('stable ranged cosmetic split does not require randomness',()=>{
 const a=Array.from({length:1000},(_,seed)=>rangedAppearance(101,seed));
 for(const skin of [0,1,2,3]){const n=a.filter(v=>v===skin).length;assert.ok(n>200&&n<300);}
 assert.deepEqual(a,Array.from({length:1000},(_,seed)=>rangedAppearance(101,seed)));
});
test('packed ranged artwork is small, transparent WebP at the expected dimensions',()=>{
 for(const file of RANGED_ATLASES){
  const b=readFileSync(new URL('../assets/art/'+file,import.meta.url));
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
  assert.equal(b.toString('ascii',12,16),'VP8X');assert.ok(b[20]&16);
  assert.equal(b.readUIntLE(24,3)+1,96);assert.equal(b.readUIntLE(27,3)+1,file==='ranged-hooded.webp'?160:120);assert.ok(b.length<9000);
 }
});
function harness(){
 const calls=[],canvases=[];
 const ctx=new Proxy({getImageData:()=>({data:new Uint8ClampedArray([40,80,160,255])}),putImageData:im=>calls.push(['tint',...im.data])},{get:(o,k)=>o[k]??((...a)=>calls.push([k,...a]))});
 const makeCanvas=(width,height)=>{const c={width,height,getContext:()=>ctx};canvases.push(c);return c;};
 return {calls,canvases,ctx,makeCanvas};
}
test('all four ranged atlases render and cache every pose and tint independently',()=>{
 const {calls,canvases,makeCanvas}=harness(),d=createRangedPaperdolls({makeCanvas,sources:[{},{},{},{}]});
 const a=d.frame(0,'#f58086'),b=d.frame(1,'#f58086');assert.ok(a&&b&&a!==b);assert.equal(a.width,128);assert.equal(a.height,144);
 assert.equal(d.frame(0,'#f58086'),a);
 for(let skin=0;skin<4;skin++)for(let i=0;i<25;i++)assert.ok(d.frame(skin,'#f58086',i));
 assert.equal(canvases.length,104);assert.ok(calls.filter(x=>x[0]==='tint').every(x=>x[1]>x[3]));
 assert.equal(createRangedPaperdolls({makeCanvas,sources:[null,{}]}).frame(0,'#f58086'),null);
});
test('standee integration uses loaded ranged raster artwork and keeps ghost identity',()=>{
 const {calls,ctx,makeCanvas}=harness(),sources=[{name:'archer'},{name:'mage'},{name:'hooded'},{name:'dark-mage'}],r=createStandeeRenderer({makeCanvas,makePath:null,rangedSources:sources});
 const p={id:101,type:'ranged',x:100,y:200,r:11,color:'#64b3ff'};
 for(const skin of [0,1,2,3]){
  const seed=Array.from({length:100},(_,i)=>i).find(i=>rangedAppearance(p.id,i)===skin);r.setAppearanceSeed(seed);
  assert.equal(r.piece(ctx,p,0,false),true);assert.ok(calls.some(c=>c[0]==='drawImage'&&c[1]===sources[skin]));
  const sprite=calls.filter(c=>c[0]==='drawImage').at(-1)[1];
  assert.equal(r.ghost(ctx,{...p,toX:120,toY:200},.5),true);assert.equal(calls.filter(c=>c[0]==='drawImage').at(-1)[1],sprite);
 }
 assert.equal(r.ghost(ctx,{...p,id:undefined},.5),false);
});

test('hooded contour darkens edges, preserves interior and cannot bleed across cells',()=>{
 const data=new Uint8ClampedArray(96*160*4);
 const at=(x,y)=>(y*96+x)*4;
 const pixel=(x,y)=>Array.from(data.slice(at(x,y),at(x,y)+4));
 for(let y=10;y<15;y++)for(let x=10;x<15;x++)data.set([150,100,80,255],at(x,y));
 data.set([150,100,80,255],at(31,20));
 inkHoodedEdges(data);
 assert.deepEqual(pixel(12,12),[150,100,80,255]);
 assert.deepEqual(pixel(10,12),[78,56,50,255]);
 assert.deepEqual(pixel(9,12),[35,30,33,199]);
 assert.deepEqual(pixel(8,12),[0,0,0,0]);
 assert.deepEqual(pixel(32,20),[0,0,0,0]);
});

test('dark mage uses casting rather than bow poses and reads the padded book cell',()=>{
 const {calls,makeCanvas}=harness();const d=createRangedPaperdolls({makeCanvas,sources:[{},{},{},{}]});
 assert.ok(d.frame(3,'#64b3ff',9));
 assert.ok(calls.some(c=>c[0]==='ellipse'&&c[1]===0&&c[2]===-34));
 assert.ok(calls.some(c=>c[0]==='drawImage'&&c[2]===64&&c[3]===81&&c[4]===32&&c[5]===38));
});

test('release sockets distinguish the bow grip from the elevated staff crystal',()=>{
 for(const index of [0,9,10,16,22]){
  const bow=rangedWeaponPoint(0,index),staff=rangedWeaponPoint(1,index);
  assert.deepEqual(bow,rangedWeaponPoint(2,index));assert.deepEqual(staff,rangedWeaponPoint(3,index));
  assert.ok(bow.x>0&&bow.y<0);assert.ok(staff.y<bow.y-15);
 }
});
