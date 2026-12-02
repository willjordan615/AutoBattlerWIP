import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BRUISER_ATLASES,DARK_BRUISER_PARTS,bruiserAppearance,createBruiserPaperdoll} from '../src/bruiser-paperdoll.js';
import {createStandeeRenderer} from '../src/standee-renderer.js';

test('dark atlas has ten padded components and valid WebP geometry',()=>{
 const b=readFileSync(new URL('../assets/art/'+BRUISER_ATLASES[1],import.meta.url));
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
 assert.ok(b[20]&16);assert.equal(b.readUIntLE(24,3)+1,96);assert.equal(b.readUIntLE(27,3)+1,160);assert.ok(b.length<8192);
 assert.equal(DARK_BRUISER_PARTS.length,10);
 for(const [,x,y,w,h] of DARK_BRUISER_PARTS){assert.ok(x>=1&&y>=1&&x+w<96&&y+h<160);assert.equal(Math.floor((x-1)/32),Math.floor((x+w)/32));assert.equal(Math.floor((y-1)/40),Math.floor((y+h)/40));}
});
test('stable cosmetic split and pose cache are independent of simulation',()=>{
 const a=Array.from({length:1000},(_,i)=>bruiserAppearance(101,i));
 assert.ok(a.filter(x=>x===2).length>440&&a.filter(x=>x===2).length<560);for(const skin of [0,1])assert.ok(a.filter(x=>x===skin).length>190&&a.filter(x=>x===skin).length<310);
 assert.deepEqual(a,Array.from({length:1000},(_,i)=>bruiserAppearance(101,i)));
 const calls=[],ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??((...a)=>calls.push([k,...a]))});
 const makeCanvas=(width,height)=>({width,height,getContext:()=>ctx});
 const sources=[{},{},{}],d=createBruiserPaperdoll({makeCanvas,sources});
 const frames=sources.map((_,i)=>d.frame('#64b3ff',0,i));assert.ok(frames.every(Boolean));assert.notEqual(...frames);
 for(let skin=0;skin<3;skin++){assert.equal(d.frame('#64b3ff',0,skin),frames[skin]);for(let i=0;i<25;i++)assert.ok(d.frame('#64b3ff',i,skin));}
 const r=createStandeeRenderer({makeCanvas,makePath:null,bruiserSources:sources});
 const p={id:101,type:'bruiser',x:100,y:200,r:14,color:'#64b3ff'};
 for(const skin of [0,1,2]){
  const seed=Array.from({length:100},(_,i)=>i).find(i=>bruiserAppearance(p.id,i)===skin);r.setAppearanceSeed(seed);
  assert.equal(r.piece(ctx,p,0,false),true);
  const frame=calls.filter(c=>c[0]==='drawImage').at(-1)[1];
  assert.equal(r.ghost(ctx,{...p,toX:110,toY:200},.5),true);
  assert.equal(calls.filter(c=>c[0]==='drawImage').at(-1)[1],frame);
 }
});
