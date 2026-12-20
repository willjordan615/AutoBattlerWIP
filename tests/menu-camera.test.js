import test from 'node:test';
import assert from 'node:assert/strict';
import {createMenuCamera} from '../src/browser/menu-camera.js';
import {arenaPoint} from '../src/performance-settings.js';
const unit=(id,x)=>({id,x,y:220,owner:0,hp:10});

test('portrait menu follows a survivor, ignores minor movement and eases on handoff',()=>{
 const camera=createMenuCamera(),a=unit(1,180),b=unit(2,650);
 assert.equal(camera.update([a,b],420,0),210);
 a.x=225;
 assert.equal(camera.update([b,a],420,40),210);
 a.hp=0;
 const next=camera.update([a,b],420,80);
 assert.ok(next>210&&next<510);
 camera.reset();
 assert.equal(camera.update([a,b],420,100),510);
 assert.equal(camera.update([a,b],720,150),360);
 assert.equal(camera.update([a,b],420,200,true),360);
});

test('full-height crop covers both sides and maps visible taps to world space',()=>{
 for(const [width,height] of [[358,520],[374,534],[360,360],[320,660]]){
  const scale=height/632,visible=width/scale;
  for(const x of [0,135,360,510,720]){
   const center=createMenuCamera().update([unit(1,x)],visible,0);
   const bounds={width:720*scale,height,left:width/2-center*scale,top:0};
   assert.ok(bounds.left<=.01&&bounds.left+bounds.width>=width-.01);
   const point=arenaPoint(bounds,width/2,332*scale,112);
   assert.ok(Math.abs(point.x-center)<.01&&Math.abs(point.y-220)<.01);
  }
 }
});
