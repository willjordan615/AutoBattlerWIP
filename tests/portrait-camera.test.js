import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCameraFocus,portraitBacking,followRectangle,focusedArenaPoint} from '../src/browser/portrait-camera.js';
const units=[{id:0,owner:0,hp:10,x:38,y:40},{id:1,owner:0,hp:10,x:650,y:480},{id:100,owner:1,hp:10,x:125,y:115}];
test('follow camera picks requested living fighter, then living local ally',()=>{
 assert.equal(resolveCameraFocus(units,{owner:1,slot:0},0).id,100);
 assert.equal(resolveCameraFocus(units.map(u=>u.id===100||u.id===0?{...u,hp:0}:u),{owner:1,slot:0},0).id,1);
 assert.equal(resolveCameraFocus(units.map(u=>({...u,hp:0})),{owner:0,slot:0},0),null);
});
test('portrait camera remains uniform, bounded and projects taps back to the same point',()=>{
 for(const aspect of [.65,.85,1,1.25])for(const headroom of [0,112]){
  for(const scale of [.75,1,1.5]){const b=portraitBacking(aspect,scale,headroom);assert.ok(b.width*b.height<=720*(520+headroom)*scale*scale);assert.ok(Math.abs(b.width/b.height-aspect)<.01);}
  let previous=null;for(const u of [...units,...units].reverse()){
   const r=followRectangle(u,units,aspect,headroom,previous,.02);previous=r;
   assert.ok(r.left>=0&&r.top>=-headroom&&r.left+r.width<=720+1e-8&&r.top+r.height<=520+1e-8);
   assert.ok(u.x>=r.left&&u.x<=r.left+r.width&&u.y>=r.top&&u.y<=r.top+r.height);
   assert.ok(Math.abs(r.width/r.height-aspect)<1e-8);
   const bounds={left:3,top:40,width:360,height:360/aspect};const x=bounds.left+(u.x-r.left)/r.width*bounds.width,y=bounds.top+(u.y-r.top)/r.height*bounds.height;
   const point=focusedArenaPoint(bounds,x,y,r);assert.ok(Math.abs(point.x-u.x)<1e-8&&Math.abs(point.y-u.y)<1e-8);
  }
 }
});
