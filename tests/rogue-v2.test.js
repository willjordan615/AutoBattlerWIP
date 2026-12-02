import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ROGUE_V2_DAGGER_SCALE,ROGUE_V2_PARTS,ROGUE_V2_STYLES,rogueV2Transforms,rogueV2WeaponPoint,paintRogueV2} from '../src/rogue-v2-rig.js';
import {createRoguePaperdolls,rogueWeaponPoint} from '../src/rogue-paperdoll.js';
import {warmAnimationFrames,rogueGaitState} from '../src/browser/animation-motion.js';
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

test('shorter v2 decorative daggers scale around their original grip and sockets',()=>{
 assert.equal(ROGUE_V2_DAGGER_SCALE,.65);
 const draw=[],ctx={save(){},restore(){},translate(){},rotate(){},drawImage(...args){draw.push(args)}};
 paintRogueV2(ctx,{},0);
 for(const [name,gx,gy,rear] of [['nearDagger',24,71,true],['farDagger',67,72,false]]){
  const [,sx,sy,sw,sh,x,y,w,h]=ROGUE_V2_PARTS.find(p=>p[0]===name),a=draw.find(v=>v[1]===sx&&v[2]===sy&&v[3]===sw&&v[4]===sh);
  assert.ok(a);assert.deepEqual(a.slice(5),[gx+(x-gx)*.65,gy+(y-gy)*.65,w*.65,h*.65]);
  const origin=rogueV2WeaponPoint(0,0,rear),tip=rogueV2WeaponPoint(0,16,rear);
  assert.ok(Math.abs(Math.hypot(tip.x-origin.x,tip.y-origin.y)-16*.65*Math.hypot(.42,.88))<1e-8);
 }
});

test('Rogue animation keeps torso and hood stable while limbs and cloth remain distinct',()=>{
 for(const i of warmAnimationFrames('rogue')){const t=rogueV2Transforms(i);assert.ok(Math.abs(t.body.a)<.043);assert.ok(Math.abs(t.head.a)<.007);}
 const a=rogueV2Transforms(9),b=rogueV2Transforms(10),c=rogueV2Transforms(11);
 assert.ok(Math.abs(a.farUpper.a-b.farUpper.a)>.8);
 assert.ok(Math.abs(c.cape.a-c.body.a)>Math.abs(b.cape.a-b.body.a));
});

test('Rogue v2 gestures are distinct and all cached sprite components fit the padded frame',()=>{
 const point=(t,x,y)=>({x:t.x+x*Math.cos(t.a)-y*Math.sin(t.a),y:t.y+x*Math.sin(t.a)+y*Math.cos(t.a)});
 for(const i of warmAnimationFrames('rogue')){
  const t=rogueV2Transforms(i);
  for(const [name,,,,,x,y,w,h] of ROGUE_V2_PARTS){
   const k=name.endsWith('Dagger')?ROGUE_V2_DAGGER_SCALE:1,gx=name==='nearDagger'?24:67,gy=name==='nearDagger'?71:72;
   for(const xx of [x,x+w])for(const yy of [y,y+h]){const q=point(t[name],gx+(xx-gx)*k,gy+(yy-gy)*k);assert.ok(q.x>=-16&&q.x<=112&&q.y>=-16&&q.y<=128,'clipped '+name+' frame '+i);}
  }
 }
 const far=i=>rogueV2WeaponPoint(i,0,false),near=i=>rogueV2WeaponPoint(i,0,true),delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 assert.ok(delta(far(9),far(10))>20&&delta(near(9),near(10))<10);
 assert.ok(delta(near(15),near(16))>40&&delta(far(15),far(16))<10);
 assert.ok(delta(near(21),near(22))>30&&delta(far(21),far(22))>25);
});

test('Rogue gait alternates grounded feet, visibly lifts swing feet and preserves leg connections',()=>{
 const point=(t,x,y)=>({x:t.x+x*Math.cos(t.a)-y*Math.sin(t.a),y:t.y+x*Math.sin(t.a)+y*Math.cos(t.a)}),d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const frames=warmAnimationFrames('rogue').filter(i=>rogueGaitState(i)?.weight===1).sort((a,b)=>rogueGaitState(a).phase-rogueGaitState(b).phase);
 assert.equal(frames.length,8);
 for(const i of warmAnimationFrames('rogue')){const g=rogueGaitState(i);if(!g)continue;const t=rogueV2Transforms(i);
  for(const [side,kx,ax] of [['near',35,31],['far',60,64]]){
   assert.ok(d(point(t[side+'Thigh'],kx,78),point(t[side+'Shin'],kx,78))<1e-8);
   assert.ok(d(point(t[side+'Shin'],ax,91),point(t[side+'Boot'],ax,91))<1e-8);
  }
  const n=point(t.nearBoot,31,91),f=point(t.farBoot,64,91);
  assert.ok(Math.abs(Math.max(n.y,f.y)-91)<1e-8);
  if(g.phase===.25)assert.ok(f.y<n.y-4*g.weight);
  if(g.phase===.75)assert.ok(n.y<f.y-4*g.weight);
 }
 const waist=ROGUE_V2_PARTS.find(p=>p[0]==='waist');assert.ok(waist[6]+waist[8]<=81);
 const a=rogueV2Transforms(frames[0]),b=rogueV2Transforms(frames[4]);assert.ok(d(point(a.nearBoot,31,91),point(b.nearBoot,31,91))>15);
});
