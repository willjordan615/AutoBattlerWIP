import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld} from '../src/expedition/world.js';
import {landscape} from '../src/expedition/travel.js';
import {prepareWaterLight,waterHighlights,paintWaterLight} from '../src/expedition/water-light.js';

test('water light is deterministic, moving, bounded, independent of simulation and camera',()=>{
 for(const seed of [128,19,222,1024]){
  const w=generateWorld(seed),before=landscape(w),field=prepareWaterLight(w);
  const r=[...w.bridges][1],x=w.river[r]*20+20,y=r*20+10;
  const view={left:x-46,top:y-65,width:760,height:1090,z:8};
  const a=waterHighlights(field,view,1.2);
  assert(a.length>0);assert(a.length<=72);
  assert.deepEqual(a,waterHighlights(field,view,1.2));
  assert.notDeepEqual(a,waterHighlights(field,view,2.1));
  assert.deepEqual(waterHighlights(field,{...view,z:2},1.2),[]);
  assert.deepEqual(waterHighlights(field,{...view,left:-2000},1.2),[]);
  assert.deepEqual(waterHighlights(field,view,null),[]);
  const adjacent=waterHighlights(field,{...view,left:view.left-10,top:view.top-10,width:view.width+160,height:view.height+160},1.2);
  for(const m of a.filter(m=>m.y>view.top+6&&m.y<view.top+view.height/view.z-6))assert(adjacent.some(n=>JSON.stringify(n)===JSON.stringify(m)));
  for(let time=0;time<12;time+=.2){
   const marks=waterHighlights(field,view,time);
   assert(marks.length<=72);
   for(const m of marks)for(const bridge of w.bridges){
    assert(m.y+Math.abs(m.dy)<bridge*20-6||m.y-Math.abs(m.dy)>bridge*20+31,'bridge clearance');
   }
  }
  assert.deepEqual(landscape(w),before);
 }
});
test('water effect has at most three batched fills and no work at wide zoom',()=>{
 const w=generateWorld(128),field=prepareWaterLight(w),r=[...w.bridges][0],view={left:w.river[r]*20-25,top:r*20-65,width:760,height:1090,z:8};
 const calls=[];const g=new Proxy({},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))});
 assert(paintWaterLight(g,field,view,1.2)>0);
 assert.equal(calls.filter(c=>c[0]==='fill').length,3);
 assert.equal(calls.filter(c=>c[0]==='save').length,1);
 assert.equal(calls.filter(c=>c[0]==='restore').length,1);
 calls.length=0;assert.equal(paintWaterLight(g,field,{...view,z:1},1.2),0);assert.deepEqual(calls,[]);
});
