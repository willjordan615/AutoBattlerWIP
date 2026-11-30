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
test('hazard emits larger particles over the existing ground radius',()=>{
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

import {SHAPE,drawGlyph,makeGlyphAtlas,ATLAS_COLS,ATLAS_ROWS,ATLAS_CELL} from '../src/browser/vfx-shapes.js';
import {bodyBounds,feetBounds} from '../src/browser/vfx-anchor.js';
test('healing crosses stand upright and drift upward, while projectile and transfer dots are unchanged',()=>{
 const p=createParticles();p.emit('regen',100,100,undefined,{vy:-17});assert.ok(p.active.every(v=>v.shape===SHAPE.cross&&v.angle===0&&v.vy<0&&Math.abs(v.vx)<2));
 p.clear();for(const key of ['magicTrail','arrowTrail','hazard']){p.emit(key,100,100);assert.ok(p.active.every(v=>v.shape===SHAPE.dot));}
});
test('speed and slow particles stay near feet with directional chevrons and downward arrows',()=>{
 const u={id:0,type:'bruiser',owner:0,x:160,y:220,hp:80,maxHp:100,chassis:{mods:{},passives:[]},intent:{x:0,y:1},hasteUntil:10,rallyUntil:10,effects:{slowUntil:10}};
 const state={tick:35,time:1,units:[u],visualEvents:[],zones:[],projectiles:[]},p=createParticles(),b=bodyBounds(u,1,true,false),f=feetBounds(u,1,true,false);
 p.sync(state,{fps:30},{standeeActive:true,animate:false});
 assert.ok(f.y>b.y);for(const shape of [SHAPE.chevron,SHAPE.doubleChevron,SHAPE.down])assert.ok(p.active.some(v=>v.shape===shape));
 assert.ok(p.active.every(v=>Math.abs(v.y-u.y)<f.ry*.6));assert.ok(p.active.filter(v=>v.shape===SHAPE.chevron).every(v=>v.angle===Math.PI/2&&v.vy<0));
 assert.ok(p.active.filter(v=>v.shape===SHAPE.down).every(v=>v.vy>0&&v.angle===0));
 state.tick++;state.time+=1/30;p.sync(state,{fps:30},{standeeActive:true,animate:false});assert.equal(p.active.filter(v=>v.shape===SHAPE.doubleChevron).length,4);
});
test('rally is emitted on actual recipients only, never on a provider release alone',()=>{
 const u={id:0,type:'bruiser',owner:0,x:150,y:220,hp:80,maxHp:100,chassis:{mods:{rally:1},passives:[]}};
 const p=createParticles(),state={tick:1,time:1,units:[u],visualEvents:[{kind:'attackRelease',sourceId:0,owner:0,x:u.x,y:u.y}],zones:[],projectiles:[]};
 p.sync(state,{fps:30});assert.equal(p.active.length,0);u.rallyUntil=5;state.tick++;p.sync(state,{fps:30});assert.ok(p.active.every(v=>v.shape===SHAPE.doubleChevron));
});
test('all shared glyphs draw finite coordinates and atlas fits every cell',()=>{
 const calls=[],ctx=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>{for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x));calls.push(k);})});
 const canvas={getContext:()=>ctx};assert.equal(makeGlyphAtlas(canvas),canvas);assert.equal(canvas.width,ATLAS_COLS*ATLAS_CELL);assert.equal(canvas.height,ATLAS_ROWS*ATLAS_CELL);
 assert.ok(Math.max(...Object.values(SHAPE))<ATLAS_COLS*ATLAS_ROWS);for(const shape of Object.values(SHAPE))assert.doesNotThrow(()=>drawGlyph(ctx,shape,100,120,5,'#ffffff',1));
 assert.ok(calls.includes('fillRect')&&calls.includes('quadraticCurveTo'));
 const p=createParticles();p.emit('regen',100,100);assert.doesNotThrow(()=>drawParticles2D(ctx,p.active));
});
test('GPU atlas uploads once and mixed glyph/dot particles retain a single draw',()=>{
 const ops=[],ctx2=new Proxy({}, {get:(o,k)=>o[k]??(()=>{})});let id=0;
 const gl=new Proxy({getParameter:()=>[1,64],getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>id++,getUniformLocation:()=>1,isContextLost:()=>false,bufferSubData:(_a,_b,v)=>ops.push(['data',Array.from(v)]),texImage2D:(...v)=>ops.push(['atlas',v.at(-1).width,v.at(-1).height]),drawArrays:(_a,_b,n)=>ops.push(['draw',n])},{get:(o,k)=>o[k]??(()=>({}))});
 const gpu=createParticleGPU({makeCanvas:()=>({getContext:k=>k==='webgl'?gl:ctx2})}),p=createParticles();p.emit('regen',100,100);p.emit('magicTrail',120,100);assert.equal(gpu.draw({drawImage:()=>{}},p.active,.5),true);
 assert.equal(ops.filter(v=>v[0]==='atlas').length,1);assert.equal(ops.filter(v=>v[0]==='draw').length,1);
 const values=ops.find(v=>v[0]==='data')[1];assert.equal(values.length,p.active.length*10);assert.equal(values[8],SHAPE.cross);assert.equal(values.at(-2),SHAPE.dot);
 assert.equal(gpu.draw({drawImage:()=>{}},p.active,.5),true);assert.equal(ops.filter(v=>v[0]==='atlas').length,1);
});
