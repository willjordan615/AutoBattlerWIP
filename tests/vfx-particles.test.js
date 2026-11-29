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
