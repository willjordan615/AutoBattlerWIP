import test from 'node:test';
import assert from 'node:assert/strict';
import {ambientPose,drawCourtyardAmbient,courtyardWarmTasks,BANNERS,TORCHES,bannerProximity} from '../src/browser/courtyard-ambient.js';
import {paintCourtyard,paintRearWall,clothPoint} from '../src/courtyard-art.js';
function context(){const calls=[],ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??((...a)=>calls.push([k,...a]))});return {ctx,calls};}
test('ambient animation is deterministic, restrained and static when disabled',()=>{
 assert.deepEqual(ambientPose(0,1,false),ambientPose(50,1,false));
 assert.notDeepEqual(ambientPose(0,1),ambientPose(1,1));
 for(let i=0;i<100;i++){const p=ambientPose(i*.1,1);assert.ok(Math.abs(p.sway)<=6.5+1e-8);assert.ok(p.flicker>=.85&&p.flicker<=1.15);}
 assert.equal(BANNERS.length,3);assert.equal(TORCHES.length,2);assert.equal(courtyardWarmTasks().length,2);
});
test('ambient stays behind combat, reduced motion omits dust, geometry remains untouched',()=>{
 const arena=Object.freeze({obstacles:Object.freeze([Object.freeze({x:278,y:172,w:40,h:85})])}),original=JSON.stringify(arena);
 const still=context(),moving=context(),high=context();drawCourtyardAmbient(still.ctx,arena,3,{animate:false});drawCourtyardAmbient(moving.ctx,arena,3,{animate:true});drawCourtyardAmbient(high.ctx,arena,3,{animate:true,high:true});
 assert.equal(still.calls.filter(c=>c[0]==='arc').length,0);assert.equal(moving.calls.filter(c=>c[0]==='arc').length,8);assert.equal(high.calls.filter(c=>c[0]==='arc').length,14);
 assert.ok(moving.calls.some(c=>c[0]==='clip'&&c[1]==='evenodd'));assert.equal(JSON.stringify(arena),original);
 const terrain=context();paintCourtyard(terrain.ctx,arena,true);paintRearWall(terrain.ctx,96,true,false);assert.ok(terrain.calls.some(c=>c[0]==='lineTo'&&c[1]>318));assert.equal(JSON.stringify(arena),original);
});
test('only nearby living fighters rustle their banner with smooth falloff',()=>{
 const close={x:116,y:30,hp:100};assert.equal(bannerProximity(116,[]),0);assert.equal(bannerProximity(116,[close]),1);assert.equal(bannerProximity(360,[close]),0);
 const near=bannerProximity(116,[{...close,y:65}]);assert.ok(near>0&&near<1);assert.equal(bannerProximity(116,[{...close,y:103}]),0);assert.equal(bannerProximity(116,[{...close,hp:0}]),0);
 const still=context(),active=context(),disabled=context();drawCourtyardAmbient(still.ctx,null,2,{units:[]});drawCourtyardAmbient(active.ctx,null,2,{units:[close]});drawCourtyardAmbient(disabled.ctx,null,2,{units:[close],animate:false});
 const first=ctx=>ctx.calls.filter(c=>c[0]==='quadraticCurveTo').slice(0,4);assert.notDeepEqual(first(still),first(active));assert.deepEqual(first(still),first(disabled));
});

test('cloth top is pinned, ripple grows towards the hem and vanishes without nearby fighters',()=>{
 for(const u of [-1,-.5,0,.5,1]){
  assert.deepEqual(clothPoint(u,0,{strength:1,phase:1}),clothPoint(u,0,{strength:1,phase:4}));
  assert.deepEqual(clothPoint(u,.8,{strength:0,phase:1}),clothPoint(u,.8,{strength:0,phase:4}));
  const a=clothPoint(u,1,{strength:1,phase:1}),b=clothPoint(u,1,{strength:1,phase:4});
  assert.notDeepEqual(a,b);
  for(let i=0;i<100;i++){const p=clothPoint(u,1,{strength:1,phase:i*.13}),q=clothPoint(u,1);assert.ok(Math.abs(p.x-q.x)<=4.71&&Math.abs(p.y-q.y)<=2.81);}
 }
});
