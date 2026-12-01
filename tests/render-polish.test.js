import test from 'node:test';
import assert from 'node:assert/strict';
import {motionSnapshot,liveRenderBattle,replayRenderBattle} from '../src/browser/render-interpolation.js';
import {groundLights,groundShadow} from '../src/browser/ground-lighting.js';
const unit=(id,x,hp=100)=>({id,x,y:100,hp,maxHp:100,type:'rogue',facing:0});
test('live positions interpolate without changing actual outcomes, spawned or removed units',()=>{
 const before={tick:1,time:1,units:[unit(0,10),unit(1,30),unit(3,70)],projectiles:[{id:0,x:10,y:10,vx:1,vy:0,distanceTraveled:10}]};
 const next={tick:2,time:1.033,units:[unit(0,20,80),unit(1,40,0),unit(2,60),unit(3,150)],projectiles:[{id:0,x:20,y:10,vx:1,vy:0,distanceTraveled:20}]};
 const snapshot=motionSnapshot(before),saved=JSON.stringify(next),view=liveRenderBattle(snapshot,next,.5);
 assert.deepEqual(view.units.map(u=>u.x),[15,40,60,150]);assert.deepEqual(view.units.map(u=>u.hp),[80,0,100,100]);assert.equal(view.projectiles[0].x,15);assert.equal(view.projectiles[0].distanceTraveled,15);assert.equal(view.tick,2);assert.equal(JSON.stringify(next),saved);
 assert.equal(liveRenderBattle(snapshot,next,1),next);
});
test('replay interpolates between snapshots without displaying future health or projectiles',()=>{
 const a={tick:10,time:1,units:[unit(0,10),unit(1,30)],projectiles:[]},b={tick:12,time:1.1,units:[unit(0,20,90),unit(1,40,0)],projectiles:[{id:5,x:20,y:20}]};
 const v=replayRenderBattle(a,b,1.05);assert.ok(Math.abs(v.units[0].x-15)<1e-8);assert.equal(v.units[0].hp,100);assert.equal(v.units[1].hp,100);assert.equal(v.projectiles.length,0);assert.equal(replayRenderBattle(a,b,1.1),b);
});
test('ground pools prioritize actual magical effects, ignore ordinary arrows and obey cap',()=>{
 const u={...unit(0,100),chassis:{mods:{},passives:[]},effects:{burn:{until:2}},shield:10,shieldUntil:2};
 const b={time:1,units:[u,{...u,id:1,hp:0}],projectiles:[{source:{id:1,chassis:{mods:{}}},x:10,y:20},{source:{id:2,chassis:{mods:{chain:1}}},x:30,y:40}],zones:[]};
 const light=groundLights(b,()=>0);assert.deepEqual(light.map(p=>p.kind),['lightning','ember','frost']);assert.equal(groundLights(b,()=>0,1).length,1);
 const normal=groundShadow(u,1,{animate:false}),jump=groundShadow(u,1,{jump:10,animate:false});assert.ok(jump.rx>normal.rx&&jump.alpha<normal.alpha);
});

test('ground shadows extend beyond the miniature base and visible light spills past it',()=>{
 const u={...unit(0,100),chassis:{mods:{},passives:[]},effects:{burn:{until:2}}};const s=groundShadow(u,1,{animate:false});assert.ok(s.x-u.x>8);assert.ok(s.rx>25);
 const lights=groundLights({time:1,units:[u],projectiles:[],zones:[]});assert.ok(lights[0].r>40);assert.ok(lights[0].alpha>=.5);
});
