import test from 'node:test';
import assert from 'node:assert/strict';
import {BRUISER_ATLASES,createBruiserPaperdoll} from '../src/bruiser-paperdoll.js';
import {createStandeeRenderer,artScale,BRUISER_ART_MULTIPLIER,standeeShieldBounds} from '../src/standee-renderer.js';

test('the sole illustrated Bruiser uses the same art for all seeds, portraits and afterimages',()=>{
 assert.deepEqual(BRUISER_ATLASES,['bruiser-v2.webp']);
 const calls=[],ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??((...a)=>calls.push([k,...a]))});
 const makeCanvas=(width,height)=>({width,height,getContext:()=>ctx});
 const source={},d=createBruiserPaperdoll({makeCanvas,source});
 const idle=d.frame('#64b3ff',0);assert.ok(idle);assert.equal(d.frame('#64b3ff',0),idle);
 assert.notEqual(d.frame('#f58086',0),idle);
 const r=createStandeeRenderer({makeCanvas,makePath:null,paperdollSource:source});
 const p=Object.freeze({id:101,type:'bruiser',x:100,y:200,r:14,hp:10,maxHp:10,color:'#64b3ff'});
 const portrait=r.portrait('bruiser',p.color);
 assert.ok(portrait);
 for(const seed of [0,1,25,101,999]){
  r.setAppearanceSeed(seed);assert.equal(r.piece(ctx,p,0,false),true);
  const draw=calls.filter(c=>c[0]==='drawImage').at(-1);
  assert.equal(draw[1],portrait);assert.ok(Math.abs(draw[4]-128*artScale(p.r,p.y,0,p.type))<1e-9);
  assert.equal(calls.filter(c=>c[0]==='ellipse').at(-1)[3],p.r+1.5);
  assert.equal(r.ghost(ctx,{...p,toX:110,toY:200},.5),true);assert.equal(calls.filter(c=>c[0]==='drawImage').at(-1)[1],portrait);
 }
 assert.equal(BRUISER_ART_MULTIPLIER,1.4904);assert.equal(p.r,14);
 assert.equal(r.label(ctx,p),p.y-artScale(p.r,p.y,0,p.type)*91-10);
 assert.ok(standeeShieldBounds(p,0,false).ry>=64*artScale(p.r,p.y,0,p.type)+4);
});
