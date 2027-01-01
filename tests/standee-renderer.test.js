import test from 'node:test';
import assert from 'node:assert/strict';
import {createStandeeRenderer,poseFor,STANDEE_SCALE,artScale,BRUISER_ART_MULTIPLIER,ROGUE_ART_MULTIPLIER,RANGED_ART_MULTIPLIER} from '../src/standee-renderer.js';
import {ARMORY_CHASSIS,defaultArmoryProfile} from '../src/armory-outfit.js';
import {normalizeSettings} from '../src/performance-settings.js';

function harness(options={}){
 const canvases=[],calls=[],loads=[],gradient={addColorStop(){}};
 const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(target,k)=>target[k]??((...args)=>calls.push([k,...args]))});
 const loadArmory=async name=>{loads.push(name);return {naturalWidth:name==='armory-base.webp'||name==='armory-body-withered.svg'?512:name.startsWith('miniature-')?576:384,naturalHeight:name==='armory-base.webp'||name==='armory-body-withered.svg'?276:name.startsWith('miniature-')?240:384};};
 const renderer=createStandeeRenderer({...options,loadArmory,makeCanvas:(width,height)=>{const c={width,height,getContext:()=>ctx};canvases.push(c);return c;}});
 const prepare=async()=>{renderer.setArmoryEnabled(true);await new Promise(resolve=>setImmediate(resolve));assert.ok(renderer.armoryReady());};
 return {renderer,canvases,calls,ctx,loads,prepare};
}
const actor=(type,extra={})=>Object.freeze({id:1,type,x:100,y:200,r:11,hp:10,maxHp:20,color:'#64b3ff',facing:0,...extra});

test('one illustrated path for all fighters, no retired atlas downloads',async()=>{
 const {renderer,calls,ctx,loads,prepare}=harness();
 assert.equal(renderer.available(),false);assert.equal(renderer.portrait('bruiser'),null);
 await prepare();assert.equal(renderer.available(),true);
 for(const type of ARMORY_CHASSIS){assert.ok(renderer.portrait(type));assert.equal(renderer.piece(ctx,actor(type),0,false),true);}
 assert.ok(calls.some(c=>c[0]==='drawImage'));assert.ok(loads.includes('armory-base.webp'));
 assert.ok(loads.every(name=>name.startsWith('armory-')||name.startsWith('miniature-')));
 assert.equal(new Set(loads).size,loads.length);
});
test('loading fallback draws a coin, never another rig',()=>{
 const {renderer,calls,ctx}=harness();renderer.setArmoryEnabled(true);
 assert.equal(renderer.piece(ctx,actor('rogue'),0,false),true);
 assert.equal(calls.some(c=>c[0]==='drawImage'),false);assert.ok(calls.some(c=>c[0]==='ellipse'));
});
test('stage is cached by geometry and raster scale',()=>{
 const {renderer,canvases,ctx}=harness(),arena=Object.freeze({obstacles:[{x:100,y:120,w:40,h:80}]});
 assert.equal(renderer.terrain(ctx,arena,true,.75),true);assert.equal(canvases.length,1);assert.equal(canvases[0].width,540);assert.equal(canvases[0].height,474);
 renderer.terrain(ctx,structuredClone(arena),true,.75);assert.equal(canvases.length,1);renderer.terrain(ctx,arena,true,1);assert.equal(canvases.length,2);
});
test('reduced motion retains facing and Classic remains available',()=>{
 const p={id:2,facing:Math.PI,moving:true,attackPhase:'windup'};
 assert.deepEqual(poseFor(p,2,false),{flip:-1,bob:0,lean:0});assert.deepEqual(poseFor(p,2),poseFor(p,2));
 assert.equal(normalizeSettings({theme:'classic'}).theme,'classic');assert.equal(normalizeSettings(null).theme,'standees');
});
test('approved scales, foreground team rim and afterimages preserve the base',async()=>{
 const {renderer,calls,ctx,prepare}=harness();await prepare();
 assert.equal(BRUISER_ART_MULTIPLIER,1.2);assert.equal(ROGUE_ART_MULTIPLIER,1.5552);assert.equal(RANGED_ART_MULTIPLIER,1.584);assert.ok(Math.abs(STANDEE_SCALE-4.05*1.10*.90)<1e-9);
 for(const type of ARMORY_CHASSIS){
  const p=actor(type);renderer.piece(ctx,p,0,false);const image=calls.filter(c=>c[0]==='drawImage').at(-1),s=artScale(p.r,p.y,0,type);
  assert.ok(Math.abs(image[4]-128*s)<1e-9);assert.equal(artScale(p.r,30,0,type),s);assert.equal(calls.filter(c=>c[0]==='ellipse').at(-1)[3],12.5);
  assert.equal(renderer.ghost(ctx,{...p,toX:120,toY:200},.5),true);assert.ok(Math.abs(calls.filter(c=>c[0]==='drawImage').at(-1)[4]-128*s)<1e-9);
  assert.equal(renderer.label(ctx,p),200-s*91-10);
 }
});
test('health label retains exact fill and class rune',()=>{
 const {renderer,calls,ctx}=harness();renderer.label(ctx,actor('rogue',{hp:5,maxHp:10}));
 const bars=calls.filter(c=>c[0]==='fillRect');assert.equal(bars.length,2);assert.equal(bars[1][3],15);assert.equal(bars[1][4],4);
 assert.equal(ctx.font,'bold 13px system-ui');assert.equal(calls.find(c=>c[0]==='fillText')[1],'R');
});
test('battlefield and preview use the same cosmetic frame and socket choices',async()=>{
 const {renderer,prepare,ctx,calls}=harness();await prepare();
 const profile=defaultArmoryProfile();profile.ranged={...profile.ranged,weapon:'bow'};renderer.setArmoryOutfits([profile],0);
 const p=actor('ranged');assert.equal(renderer.projectileAppearance(p),0);
 const portrait=renderer.portrait('ranged');renderer.piece(ctx,p,0,false);assert.equal(calls.filter(c=>c[0]==='drawImage').at(-1)[1],portrait);
 const bow=renderer.projectileSocket(p),socket=renderer.weaponPoint(p,0,false);assert.ok(Number.isFinite(socket.x)&&Number.isFinite(socket.y));
 profile.ranged={...profile.ranged};delete profile.ranged.weapon;renderer.setArmoryOutfits([profile],0);
 assert.equal(renderer.projectileAppearance(p),5);assert.notDeepEqual(renderer.projectileSocket(p),bow);
});
test('full size standees fit rear wall headroom at maximum growth',()=>{
 for(const [type,r] of [['bruiser',16.8],['rogue',12.32],['ranged',12.32]]){
  const y=20+r,s=artScale(r,y,2,type);assert.equal(s,artScale(r,250,0,type));assert.ok(y-112*s-2>=-112);assert.ok(y-91*s-28>=-112);
 }
});

test('explicit presentation body style uses the shared withered atlas without changing ordinary outfits',async()=>{
 const {renderer,ctx,calls,loads,prepare}=harness();await prepare();
 const profile=defaultArmoryProfile();renderer.setArmoryOutfits([profile,profile],0);
 for(const type of ARMORY_CHASSIS){
  const normal=actor(type,{id:100}),enemy={...normal,bodyModOverride:'withered'};
  // Let optional face and gear sheets invalidate their provisional frames before comparing cache identity.
  renderer.piece(ctx,normal,0,false);await new Promise(resolve=>setImmediate(resolve));
  renderer.piece(ctx,normal,0,false);const regularFrame=calls.filter(c=>c[0]==='drawImage').at(-1)[1];
  renderer.piece(ctx,enemy,0,false);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(renderer.renderedBodyStyle(enemy),'withered');assert.equal(renderer.renderedBodyStyle(normal),'default');
  renderer.piece(ctx,enemy,0,false);assert.notEqual(calls.filter(c=>c[0]==='drawImage').at(-1)[1],regularFrame);
  renderer.piece(ctx,normal,0,false);assert.equal(calls.filter(c=>c[0]==='drawImage').at(-1)[1],regularFrame);
 }
 assert.equal(loads.filter(n=>n==='armory-body-withered.svg').length,1);
});
test('wall tint samples opaque roof pixels once across frames and scale changes',()=>{
 const colors=[],{renderer,ctx}=harness({onWallColor:c=>colors.push(c)});
 let reads=0;
 ctx.getImageData=()=>{reads++;return {data:[30,40,50,255,255,0,0,0,50,60,70,255]}};
 for(const scale of [1,1,.75])assert.ok(renderer.terrain(ctx,{obstacles:[]},false,scale));
 assert.deepEqual(colors,['rgb(40,50,60)']);
 assert.equal(reads,1);
});
test('unavailable pixel readback preserves the arena and uses a neutral tint',()=>{
 const colors=[],{renderer,ctx}=harness({onWallColor:c=>colors.push(c)});
 ctx.getImageData=()=>{throw Error('readback blocked')};
 assert.ok(renderer.terrain(ctx,{obstacles:[]},false,1));
 assert.deepEqual(colors,['#312a27']);
});

test('shared Extraction IDs draw full standees for local and remote parties after reconnect',async()=>{
 const {createWorld,join}=await import('../server/extraction-world.js');
 const {snapshot}=await import('../server/extraction-stream.js');
 const {applySnapshot}=await import('../src/expedition/shared.js');
 const {pack}=await import('../src/expedition/loot.js');
 const r=createWorld(128,0),goal=r.world.sites.find(s=>s.kind==='start').id;
 const p=join(r,'a',{goal});
 join(r,'b',{goal});
 const {renderer,ctx,calls,prepare}=harness();
 renderer.setArmoryOutfits([defaultArmoryProfile()],0);
 await prepare();
 const battle={state:{}},bag=pack(r.world);
 for(const party of [p,join(r,'a',{})]){
  const data=snapshot(r,party);
  applySnapshot(battle,bag,data);
  assert.equal(battle.team.length,3);
  assert.ok(battle.state.units.some(u=>u.owner===2));
  for(const u of battle.state.units){
   assert.ok(u.id>=1000);
   calls.length=0;
   renderer.piece(ctx,actor(u.type,u),0,false);
   assert.ok(calls.some(([op,image])=>op==='drawImage'&&image.width===128&&image.height===144),
    'missing standee for '+u.id);
  }
 }
});

test('courtyard decodes both surfaces once and rebuilds cached barriers once',async()=>{
 const old=globalThis.Image;
 let decodes=0;
 globalThis.Image=class {async decode(){decodes++;}};
 try{
  const {renderer,ctx,canvases,calls}=harness();
  const o=Object.freeze({x:90,y:90,w:120,h:18}),arena={obstacles:[o]};
  renderer.terrain(ctx,arena,true,1);
  renderer.obstacle(ctx,o,true,1);
  await new Promise(resolve=>setImmediate(resolve));
  for(let i=0;i<3;i++){
   renderer.terrain(ctx,arena,true,1);
   renderer.obstacle(ctx,o,true,1);
  }
  assert.equal(decodes,2);
  assert.equal(canvases.length,4);
  const draws=calls.filter(([name,image])=>name==='drawImage'&&image instanceof Image);
  assert.equal(draws.filter(call=>call[1].src.includes('/ground.webp')).length,1);
  assert.ok(draws.some(call=>call[2]===193),'rear arches');
  assert.equal(draws.filter(call=>call[2]===194).length,4,'four cap slabs');
  assert.ok(!draws.some(call=>call[2]===2),'no crest on shallow walls');
 }finally{if(old===undefined)delete globalThis.Image;else globalThis.Image=old;}
});
