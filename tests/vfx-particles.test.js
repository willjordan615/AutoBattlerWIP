import test from 'node:test';
import assert from 'node:assert/strict';
import {createParticles,resolvePalette,projectileStyle,PALETTES,drawParticles2D} from '../src/browser/vfx-particles.js';
import {createParticleGPU} from '../src/browser/vfx-webgl.js';
test('validated palettes and independent styles',()=>{
 assert.equal(resolvePalette('frost'),PALETTES.frost);assert.equal(resolvePalette('__proto__'),PALETTES.ivory);
 assert.equal(resolvePalette({primary:'bad',secondary:'#123456'}).primary,PALETTES.ivory.primary);
 assert.equal(resolvePalette({secondary:'#123456'}).secondary,'#123456');
 assert.equal(projectileStyle(3),'orb');assert.equal(projectileStyle(2),'arrow');assert.equal(projectileStyle(3,'arrow'),'arrow');
});
test('bounded, deterministic, reusable particles expire and reset',()=>{
 const a=createParticles(),b=createParticles();for(const p of [a,b]){p.setBudget(20);for(let i=0;i<100;i++)p.emit('impact',100,100,'emerald');}
 assert.equal(a.active.length,20);assert.deepEqual(a.active,b.active);a.setBudget(5);assert.equal(a.active.length,5);
 a.advance(.25);a.advance(.5);assert.equal(a.active.length,0);a.emit('magicTrail',10,20);a.clear();assert.equal(a.active.length,0);
});
test('tick deduplication, palette adapter, no mutation, reduced motion',()=>{
 const p=createParticles(),state={time:0,tick:0,units:[],projectiles:[],zones:[],visualEvents:[]};p.sync(state,{fps:30});
 state.time=1/30;state.tick=1;state.visualEvents=[{kind:'impact',x:50,y:60,owner:0}];const before=JSON.stringify(state);
 p.sync(state,{fps:30},{cosmetics:()=>({palette:'emerald'})});const n=p.active.length;assert.ok(n>0);assert.equal(JSON.stringify(state),before);
 assert.ok(p.active.some(x=>x.color===PALETTES.emerald.primary));p.sync(state,{fps:30});assert.equal(p.active.length,n);
 p.sync(state,{fps:30},{reducedMotion:true});assert.equal(p.active.length,0);
});
test('GPU unavailable safely falls back to Canvas',()=>{
 const gpu=createParticleGPU({makeCanvas:()=>({getContext:()=>null})}),p=createParticles();p.emit('impact',12,14);
 assert.equal(gpu.draw({},p.active),false);const ctx=new Proxy({},{get:()=>()=>{}});assert.doesNotThrow(()=>drawParticles2D(ctx,p.active));
});

test('regen is a subtle upward green pulse for injured living holders only',()=>{
 const p=createParticles(),unit={id:0,owner:0,x:90,y:120,hp:80,maxHp:100,chassis:{passives:['regen']}};
 const state={time:.5,tick:15,units:[unit,{...unit,id:15,hp:100},{...unit,id:30,hp:0},{...unit,id:45,chassis:{passives:[]}}],projectiles:[],zones:[],visualEvents:[]};
 const before=JSON.stringify(state);p.sync(state,{fps:30});assert.equal(p.active.length,2);assert.equal(JSON.stringify(state),before);
 assert.ok(p.active.every(v=>v.vy<0&&[PALETTES.emerald.primary,PALETTES.emerald.secondary].includes(v.color)));
 unit.hp=100;for(let i=16;i<=45;i++){state.tick=i;state.time=i/30;p.sync(state,{fps:30});}assert.equal(p.active.length,0);
 p.clear();unit.hp=80;state.tick=60;state.time=2;p.sync(state,{fps:30},{reducedMotion:true});assert.equal(p.active.length,0);
});

test('siphon bubbles follow the receiving fighter and only emit on healing',()=>{
 const p=createParticles(),u={id:3,owner:0,x:120,y:60,hp:50,maxHp:100},state={tick:1,time:1/30,units:[u],projectiles:[],zones:[],visualEvents:[{kind:'siphon',owner:0,sourceId:3,x:20,y:60,toX:120,toY:60,value:3}]};
 p.sync(state,{fps:30});assert.ok(p.active.length>0);assert.ok(p.active.every(v=>v.transfer));const first=p.active[0],start=first.x;state.visualEvents=[];state.tick++;state.time+=.15;p.sync(state,{fps:30});assert.ok(first.x>start);u.x=180;state.tick++;state.time+=.1;p.sync(state,{fps:30});assert.ok(first.x>start+35);p.clear();state.tick++;state.visualEvents=[{kind:'siphon',owner:0,sourceId:3,x:20,y:60,toX:120,toY:60,value:0}];p.sync(state,{fps:30});assert.equal(p.active.length,0);
});

test('illustrated regen and burn emit above ground and spread with model size without increasing budgets',()=>{
 const unit={id:0,type:'bruiser',owner:0,x:150,y:220,hp:80,maxHp:100,chassis:{mods:{},passives:['regen']},effects:{burn:{until:4}}};
 const state={time:2,tick:60,units:[unit],projectiles:[],zones:[],visualEvents:[]};
 const classic=createParticles(),art=createParticles(),grown=createParticles();
 classic.sync(state,{fps:30});art.sync(state,{fps:30},{standeeActive:true,animate:false});
 assert.equal(art.active.length,classic.active.length);
 const avg=(a,key)=>a.reduce((v,p)=>v+p[key],0)/a.length;
 assert.ok(avg(art.active,'y')<avg(classic.active,'y')-8);
 assert.ok(avg(art.active,'size')>avg(classic.active,'size'));
 unit.chassis.mods.growth=1;grown.sync(state,{fps:30},{standeeActive:true,animate:false});
 assert.ok(avg(grown.active,'y')<avg(art.active,'y'));assert.ok(avg(grown.active,'size')>=avg(art.active,'size'));
});
test('mage projectiles keep exactly the same isolated particle treatment in both themes',()=>{
 const state={time:2,tick:60,units:[],zones:[],visualEvents:[],projectiles:[{owner:0,source:{id:1},x:120,y:150,vx:.8,vy:.6}]};
 const a=createParticles(),b=createParticles();a.sync(state,{fps:30},{appearance:()=>1});b.sync(state,{fps:30},{appearance:()=>1,standeeActive:true});
 assert.deepEqual(a.active,b.active);
});
test('hazard emits larger particles over the existing ground radius and frost is unchanged',()=>{
 const state={time:1,tick:30,units:[],projectiles:[],visualEvents:[],zones:[{owner:0,x:100,y:100,radius:25}]};
 const p=createParticles(),base=createParticles();p.sync(state,{fps:30});base.setBudget(240);base.emit('hazard',100,100,undefined,{radius:20});
 assert.equal(p.active.length,base.active.length);assert.ok(p.active.every((v,i)=>v.size>base.active[i].size));assert.ok(p.active.every(v=>Math.hypot(v.x-100,v.y-100)<=25));
});
test('illustrated siphon starts and arrives at the bodies rather than the bases',()=>{
 const a={id:1,type:'rogue',owner:0,x:100,y:200,hp:50,maxHp:100,chassis:{mods:{}}},b={...a,id:2,owner:1,x:250};
 const state={time:1,tick:30,units:[a,b],projectiles:[],zones:[],visualEvents:[{kind:'siphon',sourceId:1,targetId:2,owner:0,x:b.x,y:b.y,toX:a.x,toY:a.y,value:5}]};
 const p=createParticles();p.sync(state,{fps:30},{standeeActive:true,animate:false});
 assert.ok(p.active.length>0);assert.ok(p.active.every(v=>v.fromY<b.y-8&&v.toY<a.y-8&&v.bodyTransfer));
});

test('illustrated projectile particles follow the same weapon-height projection as the visible projectile',()=>{
 const source={id:1,type:'ranged',owner:0,x:100,y:200,chassis:{mods:{}}};
 const shot={owner:0,source,x:120,y:200,vx:1,vy:0,distanceTraveled:20,volley:{origin:{x:100,y:200},direction:0}};
 const state={time:2,tick:60,units:[],zones:[],visualEvents:[],projectiles:[shot]};
 const before=JSON.stringify(state);
 for(const skin of [0,1,2,3]){
  const classic=createParticles(),art=createParticles();classic.sync(state,{fps:30},{appearance:()=>skin});art.sync(state,{fps:30},{appearance:()=>skin,standeeActive:true,animate:false});
  assert.equal(art.active.length,classic.active.length);assert.ok(art.active.length>0);
  assert.ok(art.active.every((v,i)=>v.y<classic.active[i].y-8&&v.size===classic.active[i].size));
 }
 assert.equal(JSON.stringify(state),before);
});

test('Canvas fallback uses a continuous transparent radial gradient for every particle',()=>{
 const p=createParticles();p.emit('anchor',50,60);const stops=[],radii=[],fills=[];
 const ctx={save(){},restore(){},beginPath(){},arc(...args){radii.push(args[2]);},fill(){fills.push(this.globalAlpha);},createRadialGradient(){const row=[];stops.push(row);return {addColorStop:(...args)=>row.push(args)};}};
 drawParticles2D(ctx,p.active);assert.equal(stops.length,p.active.length);assert.equal(fills.length,p.active.length);
 for(let i=0;i<stops.length;i++){
  assert.equal(stops[i][0][0],0);assert.equal(stops[i].at(-1)[0],1);assert.equal(stops[i].at(-1)[1].slice(-2),'00');
  const alpha=stops[i].map(v=>parseInt(v[1].slice(-2),16));assert.ok(alpha.every((v,j)=>j===0||v<alpha[j-1]));
  assert.ok(radii[i]>p.active[i].size*.35);
 }
});

test('equipped elemental weapons and projectiles emit only their own cosmetic particles',()=>{
 const u={id:0,type:'ranged',owner:0,x:120,y:200,hp:100,maxHp:100,chassis:{mods:{},passives:[]}};
 const shot={source:u,owner:0,x:180,y:200,vx:1,vy:0,volley:{origin:{x:120,y:200},direction:0},distanceTraveled:60};
 const state={time:1,tick:30,units:[u],visualEvents:[],projectiles:[shot],zones:[]};
 for(const skin of [0,1,2,3])for(const mod of ['burning','chain']){
  u.chassis.mods={};const base=createParticles();base.sync(state,{fps:30},{standeeActive:true,appearance:()=>skin,animate:false});
  u.chassis.mods={[mod]:1};const before=JSON.stringify(state),p=createParticles();
  p.sync(state,{fps:30},{standeeActive:true,appearance:()=>skin,animate:false});
  const colors=Object.values(PALETTES[mod==='burning'?'ember':'lightning']);
  const extra=p.active.filter(v=>colors.includes(v.color));
  assert.equal(extra.length,2);assert.ok(extra.every(v=>v.y<u.y-5));assert.ok(p.active.length>base.active.length);
  assert.equal(JSON.stringify(state),before);p.sync(state,{fps:30},{reducedMotion:true});assert.equal(p.active.length,0);
 }
});

import {drawWeaponGlow} from '../src/browser/weapon-glow.js';
test('persistent weapon glow is independent of particles and has no hard boundary',()=>{
 const gradients=[],ctx={save(){},restore(){},beginPath(){},arc(){},fill(){},createRadialGradient(...args){const stops=[];gradients.push({args,stops});return {addColorStop:(...v)=>stops.push(v)};}};
 drawWeaponGlow(ctx,[{x:20,y:30}],{},1,false);assert.equal(gradients.length,0);
 drawWeaponGlow(ctx,[{x:20,y:30}],{burning:true,chain:true},1,false);
 assert.equal(gradients.length,2);assert.ok(gradients.every(g=>g.stops[0][0]===0&&g.stops.at(-1)[0]===1&&g.stops.at(-1)[1].endsWith('00')));
});

import {createVfxSpriteCache} from '../src/browser/vfx-sprite-cache.js';
test('VFX sprite cache rasterizes each key once and bounds memory',()=>{
 let allocations=0,paints=0;
 const cache=createVfxSpriteCache(2,()=>{allocations++;return {getContext:()=>({})};});
 const paint=()=>paints++;
 const first=cache.get('a',72,paint);for(let i=0;i<100;i++)assert.equal(cache.get('a',72,paint),first);
 assert.equal(allocations,1);assert.equal(paints,1);assert.equal(first.width,72);
 cache.get('b',48,paint);cache.get('c',48,paint);assert.equal(cache.size,2);
 assert.notEqual(cache.get('a',72,paint),first);assert.equal(paints,4);assert.equal(cache.size,2);
 assert.equal(createVfxSpriteCache(2,()=>null).get('a',48,paint),null);
});

test('foot dust follows actual displacement, is subtle, and stops while stationary',()=>{
 const p=createParticles(),u={id:1,owner:0,type:'rogue',x:100,y:100,hp:100,maxHp:100,chassis:{mods:{},passives:[]}},state={time:0,tick:0,units:[u],projectiles:[],zones:[],visualEvents:[]};
 p.sync(state,{fps:30});assert.equal(p.active.length,0);
 for(let i=1;i<=12;i++){state.tick=i;state.time=i/30;u.x+=4;p.sync(state,{fps:30});}
 assert.ok(p.active.length>0&&p.active.length<=4);
 assert.ok(p.active.every(v=>v.opacity===.45&&Object.values(PALETTES.dust).includes(v.color)&&v.x<u.x));
 for(let i=13;i<=36;i++){state.tick=i;state.time=i/30;p.sync(state,{fps:30});}
 assert.equal(p.active.length,0);
 state.tick++;state.time+=1/30;u.x+=20;p.sync(state,{fps:30},{reducedMotion:true});assert.equal(p.active.length,0);
});

test('movement particles persist through decorated snapshots, land on schedule and honor motion settings',()=>{
 const p=createParticles(),identity={},event={kind:'mobility',ability:'flank',id:0,owner:0,x:30,y:80,toX:80,toY:80};
 const sample=(time,tick,events=[],extra={})=>p.sync({time,tick,units:[],visualEvents:events},{qualityFps:30},{battleIdentity:identity,...extra});
 sample(0,0,[event]);assert.ok(p.active.some(x=>x.age===0));const delayed=p.active.filter(x=>x.age<0);assert.ok(delayed.length>0);
 const origin=delayed.map(x=>[x.x,x.y]);sample(.1,1);assert.deepEqual(delayed.map(x=>[x.x,x.y]),origin);assert.ok(delayed.every(x=>x.age<0));
 sample(.24,2);assert.ok(delayed.every(x=>x.age>=0));sample(.50,3);sample(.75,4);assert.equal(p.active.length,0);
 sample(.8,5,[event],{reducedMotion:true});assert.equal(p.active.length,0);
 const saver=createParticles();saver.sync({time:0,tick:0,units:[],visualEvents:[event]},{qualityFps:20});assert.equal(saver.active.length,0);
});

import {makeParticleTexture,PARTICLE_TEXTURE_SIZE} from '../src/browser/vfx-webgl.js';
test('GPU lookup texture reproduces radial alpha and highlight to byte precision',()=>{
 const n=PARTICLE_TEXTURE_SIZE,bytes=makeParticleTexture();
 assert.equal(bytes.length,n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const d=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),s=Math.max(0,Math.min(1,(d-.65)/.35)),edge=1-s*s*(3-2*s);
  const core=Math.exp(-9*d*d),halo=Math.exp(-3.5*d*d),i=(y*n+x)*4;
  for(const glow of [0,.4,1]){
   const original=(core*.55+halo*(.20+.20*glow))*edge;
   const sampled=(bytes[i]*.55+bytes[i+1]*(.20+.20*glow))/255;
   assert.ok(Math.abs(original-sampled)<=.5/255+.000001);
  }
  assert.ok(Math.abs(core-bytes[i+2]/255)<=.5/255+.000001);
  assert.equal(bytes[i+3],255);
 }
 assert.equal(bytes[0],0);assert.equal(bytes[1],0);
});
test('particle GPU uploads its texture once, batches all particles and restores after context loss',()=>{
 let uploads=0,draws=0,lastCount=0,firstPixels=null,programs=0,composites=0,lost=false;
 const handlers={},gl=new Proxy({
  NO_ERROR:0,ALIASED_POINT_SIZE_RANGE:1,
  getParameter:()=>[1,128],getShaderParameter:()=>true,getProgramParameter:()=>true,
  createShader:()=>({}),createProgram:()=>{programs++;return {};},createBuffer:()=>({}),createTexture:()=>({}),
  getError:()=>0,getUniformLocation:()=>({}),getAttribLocation:()=>0,isContextLost:()=>lost,
  texImage2D(...args){uploads++;const data=args.at(-1);if(firstPixels)assert.equal(data,firstPixels);else firstPixels=data;assert.equal(data.length,64*64*4);},
  drawArrays(_mode,_first,count){draws++;lastCount=count;}
 },{get:(target,key)=>key in target?target[key]:()=>{}});
 const canvas={width:0,height:0,getContext:()=>gl,addEventListener:(name,handler)=>{handlers[name]=handler;}};
 const gpu=createParticleGPU({makeCanvas:()=>canvas}),ctx={drawImage(){composites++;}};
 const p=createParticles();p.setBudget(600);for(let i=0;i<100;i++)p.emit('impact',100,100);
 assert.equal(p.active.length,600);assert.equal(gpu.prepare(),true);
 for(let i=0;i<5;i++)assert.equal(gpu.draw(ctx,p.active),true);
 assert.equal(uploads,1);assert.equal(programs,1);assert.equal(draws,5);assert.equal(lastCount,600);assert.equal(composites,5);
 lost=true;let prevented=false;handlers.webglcontextlost({preventDefault(){prevented=true;}});assert.ok(prevented);assert.equal(gpu.draw(ctx,p.active),false);
 lost=false;handlers.webglcontextrestored();assert.equal(gpu.draw(ctx,p.active),true);assert.equal(uploads,2);assert.equal(programs,2);assert.equal(draws,6);
});
