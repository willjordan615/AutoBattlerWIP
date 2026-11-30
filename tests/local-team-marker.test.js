import test from 'node:test';
import assert from 'node:assert/strict';
import {drawArena} from '../src/browser/arena-renderer.js';

function render(standeeActive,scale=.75,localSeat=2){
 const calls=[],target={};
 const ctx=new Proxy(target,{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))});
 const COLORS=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
 const units=[
  {id:200,owner:2,type:'bruiser',x:100,y:200,hp:10,maxHp:10,chassis:{mods:{growth:1}}},
  {id:201,owner:2,type:'rogue',x:200,y:210,hp:10,maxHp:10,chassis:{mods:{shrink:1}}},
  {id:100,owner:1,type:'ranged',x:300,y:220,hp:10,maxHp:10},
  {id:202,owner:2,type:'ranged',x:400,y:230,hp:0,maxHp:10},
 ];
 const previous=globalThis.document;
 globalThis.document={hidden:false};
 try{
  drawArena({ctx,profile:{scale,grid:false,fps:20},standeeActive,standees:{terrain:()=>true,piece:()=>calls.push(['piece']),label:(_ctx,p)=>p.y-60},battle:{units,time:0},COLORS,localSeat,settings:{reducedMotion:true},drawMovementEffects:()=>calls.push(['movement']),drawEffects:()=>calls.push(['effects'])});
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
 return {calls,overlay:calls.slice(calls.findIndex(c=>c[0]==='effects')+1).filter(c=>c[0]!=='setTransform'),target};
}
for(const standeeActive of [true,false]){
 test('only living local fighters receive fixed size foreground markers: '+(standeeActive?'standee':'classic'),()=>{
  const {overlay,target}=render(standeeActive);
  const starts=overlay.filter(c=>c[0]==='moveTo'),edges=overlay.filter(c=>c[0]==='lineTo');
  assert.equal(starts.length,2);assert.equal(edges.length,4);
  assert.deepEqual(starts.map(c=>c[1]),[92,192]);
  for(let i=0;i<2;i++){
   assert.equal(edges[i*2][1]-starts[i][1],16);
   assert.equal(edges[i*2+1][2]-starts[i][2],12);
  }
  assert.equal(target.fillStyle,'#f4d16f');
  assert.equal(overlay.filter(c=>c[0]==='stroke').length,2);
  assert.deepEqual(render(standeeActive,1).overlay,overlay);
  assert.equal(render(standeeActive,1,1).overlay.filter(c=>c[0]==='moveTo').length,1);
  assert.equal(render(standeeActive,1,3).overlay.length,0);
 });
}

test('movement pass is after terrain and before living models in both themes',()=>{
 for(const standee of [true,false]){
  const {calls}=render(standee),movement=calls.findIndex(c=>c[0]==='movement');
  const unit=calls.findIndex(c=>c[0]===(standee?'piece':'arc'));
  assert.ok(movement>=0&&movement<unit);assert.ok(unit<calls.findIndex(c=>c[0]==='effects'));
 }
});
