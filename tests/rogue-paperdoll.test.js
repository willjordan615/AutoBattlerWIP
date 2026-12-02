import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRoguePaperdolls,rogueAppearance,ROGUE_ATLASES} from '../src/rogue-paperdoll.js';

test('rogue appearance is stable across rounds, roughly balanced over matches and independent of Math.random',()=>{
 const original=Math.random;
 Math.random=()=>{throw Error('cosmetics must not use random')};
 try{
  const choices=Array.from({length:1000},(_,seed)=>rogueAppearance(101,seed));
  assert.ok(choices.filter(x=>x===2).length>440&&choices.filter(x=>x===2).length<560);
  for(let seed=0;seed<10;seed++)assert.equal(rogueAppearance(101,seed),rogueAppearance(101,seed));
  assert.equal(new Set(Array.from({length:1000},(_,i)=>rogueAppearance(i,19))).size,3);
  for(const skin of [0,1])assert.ok(choices.filter(x=>x===skin).length>190&&choices.filter(x=>x===skin).length<310);
 }finally{Math.random=original;}
});
test('all source atlases are small valid WebP containers with the expected geometry',()=>{
 for(const file of ROGUE_ATLASES){
  const data=readFileSync(new URL('../assets/art/'+file,import.meta.url));
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(data.toString('ascii',12,16),'VP8X');
  const v2=file==='rogue-v2.webp';assert.equal(data.readUIntLE(24,3)+1,v2?124:96);assert.equal(data.readUIntLE(27,3)+1,v2?174:120);
  assert.ok(data.length<(v2?16384:5000));
 }
});
test('all illustrated packages cache team colors and all 25 poses independently',()=>{
 const calls=[],ctx=new Proxy({
  getImageData:()=>({data:new Uint8ClampedArray([40,80,160,255])}),
  putImageData:im=>calls.push([...im.data])
 },{get:(o,k)=>o[k]??(()=>{})});
 let made=0;
 const makeCanvas=(width,height)=>({width,height,serial:made++,getContext:()=>ctx});
 const doll=createRoguePaperdolls({makeCanvas,sources:[{},{},{}]});
 const a=doll.frame(0,'#f58086',0),b=doll.frame(1,'#f58086',0);
 assert.ok(a&&b&&a!==b);assert.equal(a.width,128);assert.equal(a.height,144);
 assert.equal(doll.frame(0,'#f58086',0),a);
 assert.ok(calls.every(p=>p[0]>p[2]));
 for(let appearance=0;appearance<3;appearance++)for(let i=0;i<25;i++)assert.ok(doll.frame(appearance,'#f58086',i));
 assert.equal(made,78);
 assert.equal(createRoguePaperdolls({makeCanvas,sources:[null,{}]}).frame(0,'#f58086'),null);
});
