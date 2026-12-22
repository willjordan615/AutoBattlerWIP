import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld} from '../src/expedition/world.js';
import {drawBuilding} from '../src/expedition/building-art.js';
import {drawContainers} from '../src/expedition/props.js';
import {pack} from '../src/expedition/loot.js';

const art={rooftops:{naturalWidth:480},interiors:{naturalWidth:336}};
function recorder(){
 const calls=[];
 const g=new Proxy({calls},{get:(t,k)=>t[k]??((...args)=>calls.push([k,...args]))});
 return g;
}
test('each plan paints its own roof, clears it indoors and keeps doors above the art',()=>{
 const w=generateWorld(617),before=structuredClone(w.rooms),cells=new Set();
 for(const {plan} of w.rooms){
  for(const inside of [true,false]){
   const g=recorder();
   drawBuilding(g,plan,inside,art);
   const draws=g.calls.filter(([k])=>k==='drawImage');
   const roof=draws.filter(c=>c[1]===art.rooftops);
   assert.equal(roof.length,inside?0:1);
   if(!inside)cells.add(roof[0].slice(2,4).join());
   else assert.ok(draws.some(c=>c[1]===art.interiors&&c[3]===1));
   const last=g.calls.lastIndexOf(draws.at(-1));
   assert.equal(g.calls.slice(last).filter(c=>c[0]==='moveTo').length,plan.doors.length);
   for(const [,img,x,y,w,h] of draws){
    assert.ok(x>=0&&y>=0&&x+w<=img.naturalWidth&&y+h<=img.naturalWidth);
   }
   drawBuilding(recorder(),plan,inside);
  }
 }
 assert.equal(cells.size,9);assert.deepEqual(w.rooms,before);
});
test('four distinct furnishings and the open chest follow authoritative search state',()=>{
 const w=generateWorld(617),main=pack(w).caches.get(w.rooms[0].id);
 for(const c of [main,...main.side])c.items=[];
 function cells(){
  const g=recorder();
  drawContainers(g,main,0,assert.fail,art.interiors);
  return g.calls.filter(c=>c[0]==='drawImage').map(c=>Math.floor(c[2]/112)+3*Math.floor(c[3]/112));
 }
 assert.deepEqual(cells(),[3,4,5,6]);
 main.refillAt=60;
 assert.deepEqual(cells(),[7,4,5,6]);
});
