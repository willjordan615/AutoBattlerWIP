import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateWorld,W,H,open} from '../src/expedition/world.js';
import {riverEdges,bankPoints,paintTerrain} from '../src/expedition/terrain-art.js';
import {prepareCountry,renderCountry} from '../src/expedition/countryside.js';
import {drawScenerySprite,treeVariant,woodlandCell} from '../src/expedition/woodland-art.js';

function recording(){
 const calls=[];
 const ctx=new Proxy({canvas:{width:380,height:620}},{
  get(target,key){if(key in target)return target[key];return (...args)=>calls.push([key,...args]);},
  set(target,key,value){calls.push([key,value]);target[key]=value;return true;}
 });
 return {ctx,calls};
}
function signature(world){
 return JSON.stringify({water:[...world.water],blocked:[...world.blocked],bridges:[...world.bridges],
  props:world.props,sites:world.sites,cottages:world.cottages,fields:world.fields});
}
test('bank geometry uses authoritative water extents, ordered edges, and bounded meander across rotations',()=>{
 for(let seed=0;seed<200;seed++){
  const w=generateWorld(seed),edges=riverEdges(w);
  assert.equal(edges.length,H);
  for(let r=0;r<H;r++){
   const {left,right}=edges[r];
   for(let x=0;x<W;x++)assert.equal(w.water.has(r*W+x),x*20>=left&&x*20<right);
   if(w.bridges.has(r)){
    assert.equal(right-left,40);
    for(let x=left/20;x<right/20;x++)assert.ok(open(w,r*W+x));
   }
  }
  for(const side of ['left','right']){
   const pts=bankPoints(edges,side);
   assert.equal(pts[0].y,0);assert.equal(pts.at(-1).y,H*20);
   for(let i=1;i<pts.length;i++){
    const p=pts[i],r=Math.min(H-1,Math.floor(p.y/20)),prev=Math.max(0,r-1);
    assert.ok(p.y>=pts[i-1].y);
    assert.ok(Math.min(Math.abs(p.x-edges[r][side]),Math.abs(p.x-edges[prev][side]))<=2.01);
   }
  }
 }
});
test('cosmetic ground paint is deterministic and never mutates world, including at both zoom levels',()=>{
 const w=generateWorld(128),before=signature(w);
 for(const detail of [false,true]){
  const a=recording(),b=recording();
  paintTerrain(a.ctx,w,{detail});paintTerrain(b.ctx,w,{detail});
  assert.deepEqual(a.calls,b.calls);
  assert.ok(a.calls.some(c=>c[0]==='quadraticCurveTo'));
  assert.equal(signature(w),before);
 }
});
test('country bakes grass and contact shadows into bounded overview background and uses one sprite draw per visible tree',()=>{
 const w=generateWorld(91),baseRec=recording(),base={getContext:()=>baseRec.ctx},art={};
 const country=prepareCountry(w,art,base);
 assert.deepEqual([base.width,base.height],[720,960]);assert.equal(country.patches,undefined);
 const v=recording();country.woodland={};
 const tree=country.scenery.find(p=>p.variant!=null);
 country.scenery=[tree];
 renderCountry(v.ctx,{left:tree.x-25,top:tree.y-25,z:5,width:500,height:500},country,art,[],null,null);
 const draws=v.calls.filter(c=>c[0]==='drawImage');
 assert.equal(draws.length,2);assert.equal(draws[1][1],country.woodland);
 // At overview density: one background blit and one tree blit; no runtime grass strokes.
 assert.equal(v.calls.filter(c=>c[0]==='stroke').length,0);
});
test('woodland variants are stable, bounded, alpha atlas dimensions exact and fallback retains frame geometry',()=>{
 const variants=new Set();
 for(let i=0;i<100;i++){
  for(const s of [0,1]){
   const n=treeVariant(42,i,s);assert.equal(n,treeVariant(42,i,s));
   assert.ok(n>=s*4&&n<s*4+4);variants.add(n);
  }
  assert.equal(treeVariant(42,i,3),null);
 }
 assert.equal(variants.size,8);
 const buf=readFileSync(new URL('../assets/art/arena-skins/expedition/woodland.webp',import.meta.url));
 assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.toString('ascii',8,12),'WEBP');
 assert.equal(buf.toString('ascii',12,16),'VP8X');assert.ok(buf[20]&16);
 assert.equal(buf.readUIntLE(24,3)+1,woodlandCell.width*4);assert.equal(buf.readUIntLE(27,3)+1,woodlandCell.height*2);
 assert.ok(buf.length<90*1024);
 const {ctx,calls}=recording(),detail={},woodland={},p={size:20,variant:6,sprite:1};
 drawScenerySprite(ctx,{detail,woodland},p,10,30);drawScenerySprite(ctx,{detail},p,10,30);
 assert.deepEqual(calls[0].slice(-4),calls[1].slice(-4));assert.equal(calls[0][1],woodland);assert.equal(calls[1][1],detail);
});

test('foreground tree occlusion selects the same variant and destination as ordinary scenery',async()=>{
 const {drawForeground}=await import('../src/expedition/occlusion.js');
 const {ctx,calls}=recording(),woodland={},detail={},layer={getContext:()=>ctx},mask={};
 const p={x:20,y:22,size:24,sprite:1,variant:5};
 const country={woodland,detail,fields:[],roofs:[p],occlusion:{layer,mask}};
 drawForeground(ctx,{left:0,top:0,z:10,width:500,height:500},country,[]);
 const foreground=calls.find(c=>c[0]==='drawImage'&&c[1]===woodland);
 const check=recording();drawScenerySprite(check.ctx,country,p,p.x,p.y);
 assert.deepEqual(foreground,check.calls[0]);
});
