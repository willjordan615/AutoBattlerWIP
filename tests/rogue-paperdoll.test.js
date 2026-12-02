import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRoguePaperdolls,rogueAppearance,ROGUE_ATLASES} from '../src/rogue-paperdoll.js';

test('rogue appearance is stable across rounds, roughly balanced over matches and independent of Math.random',()=>{
 const original=Math.random;
 Math.random=()=>{throw Error('cosmetics must not use random')};
 try{
  const choices=Array.from({length:1000},(_,seed)=>rogueAppearance(101,seed));
  assert.ok(choices.filter(Boolean).length>440&&choices.filter(Boolean).length<560);
  for(let seed=0;seed<10;seed++)assert.equal(rogueAppearance(101,seed),rogueAppearance(101,seed));
  assert.ok(new Set(Array.from({length:12},(_,i)=>rogueAppearance(i,19))).size===2);
 }finally{Math.random=original;}
});
test('both source atlases are small valid WebP containers with the expected geometry',()=>{
 for(const file of ROGUE_ATLASES){
  const data=readFileSync(new URL('../assets/art/'+file,import.meta.url));
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(data.toString('ascii',12,16),'VP8X');
  assert.equal(data.readUIntLE(24,3)+1,96);assert.equal(data.readUIntLE(27,3)+1,120);
  assert.ok(data.length<5000);
 }
});
test('both illustrated packages cache team colors and all 25 poses independently',()=>{
 const calls=[],ctx=new Proxy({
  getImageData:()=>({data:new Uint8ClampedArray([40,80,160,255])}),
  putImageData:im=>calls.push([...im.data])
 },{get:(o,k)=>o[k]??(()=>{})});
 let made=0;
 const makeCanvas=(width,height)=>({width,height,serial:made++,getContext:()=>ctx});
 const doll=createRoguePaperdolls({makeCanvas,sources:[{},{}]});
 const a=doll.frame(0,'#f58086',0),b=doll.frame(1,'#f58086',0);
 assert.ok(a&&b&&a!==b);assert.equal(a.width,128);assert.equal(a.height,144);
 assert.equal(doll.frame(0,'#f58086',0),a);
 assert.ok(calls.every(p=>p[0]>p[2]));
 for(let appearance=0;appearance<2;appearance++)for(let i=0;i<25;i++)assert.ok(doll.frame(appearance,'#f58086',i));
 assert.equal(made,52);
 assert.equal(createRoguePaperdolls({makeCanvas,sources:[null,{}]}).frame(0,'#f58086'),null);
});

test('only the two original approved Rogue appearances are active and unavailable art falls back',()=>{
 assert.deepEqual(ROGUE_ATLASES,['rogue-duelist.webp','rogue-hooded.webp']);
 const doll=createRoguePaperdolls({makeCanvas:()=>null,sources:[null,{}]});
 assert.equal(doll.resolveAppearance(0),1);assert.equal(doll.resolveAppearance(1),1);
});
