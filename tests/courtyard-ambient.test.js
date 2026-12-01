import test from 'node:test';
import assert from 'node:assert/strict';
import {ambientPose,drawCourtyardAmbient,courtyardWarmTasks,BANNERS,TORCHES} from '../src/browser/courtyard-ambient.js';
import {paintCourtyard,paintRearWall} from '../src/courtyard-art.js';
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