import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCameraFocus,portraitBacking,followRectangle,focusedArenaPoint,cameraSweepDuration,sweepRectangle,preparationRectangle,createPortraitCamera} from '../src/browser/portrait-camera.js';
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

test('when the local squad is defeated follow remains on a living opponent',()=>{
 const defeated=units.map(u=>u.owner===0?{...u,hp:0}:u);
 assert.equal(resolveCameraFocus(defeated,{owner:0,slot:0},0).id,100);
 const rivals=[...defeated,{id:201,owner:2,hp:10,x:42,y:48}];
 assert.equal(resolveCameraFocus(rivals,{owner:0,slot:0},0).id,201);
 assert.equal(resolveCameraFocus(rivals,{owner:1,slot:0},0).id,100);
});
test('camera sweep starts without a snap, remains bounded, and finishes on target',()=>{
 const aspect=.95,headroom=112;
 const from=followRectangle(units[0],units,aspect,headroom);
 const to=followRectangle(units[1],units,aspect,headroom);
 const duration=cameraSweepDuration(from,to);
 assert.ok(duration>=420&&duration<=850);
 assert.deepEqual(sweepRectangle(from,to,0),from);
 assert.deepEqual(sweepRectangle(from,to,1),to);
 const halfway=sweepRectangle(from,to,.5);
 assert.ok(halfway.left>from.left&&halfway.left<to.left);
 for(let i=0;i<=20;i++){
  const r=sweepRectangle(from,to,i/20);
  assert.ok(r.left>=0&&r.top>=-headroom&&r.left+r.width<=720+1e-8&&r.top+r.height<=520+1e-8);
  assert.ok(Math.abs(r.width/r.height-aspect)<1e-8);
 }
});
test('live controller sweeps to a surviving rival, preserves overview choice and honors reduced motion',()=>{
 const original=globalThis.matchMedia;
 globalThis.matchMedia=()=>({matches:true});
 try{
  const canvas={width:720,height:632,clientWidth:360,clientHeight:420},layout={dataset:{}},button={setAttribute(){}},map={width:100,height:72,getContext(){return null;}},label={};
  const camera=createPortraitCamera({canvas,layout,button,map,label});
  const battle={units:[{...units[0]},{...units[1],hp:0},{...units[2],x:680,y:450}]};
  const args={enabled:true,battle,localSeat:0,headroom:112,scale:1,reducedMotion:false,colors:[],now:0};
  camera.reset(0);
  const first=camera.update(args);
  battle.units[0].hp=0;
  const next=camera.update({...args,now:100});
  assert.equal(layout.dataset.portraitCamera,'follow');assert.equal(next.focus.owner,1);
  assert.equal(next.left,first.left);assert.equal(next.top,first.top);
  const middle=camera.update({...args,now:350});
  assert.ok(middle.left>first.left);
  const end=camera.update({...args,now:1100});
  assert.ok(end.left>middle.left);
  camera.toggle();assert.equal(camera.update({...args,now:1150}),null);assert.equal(layout.dataset.portraitCamera,'overview');
  camera.toggle();assert.equal(camera.update({...args,now:1200}).focus.owner,1);
  camera.reset(0,true);assert.equal(camera.update({...args,now:1250,reducedMotion:true}),null);
 }finally{if(original===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=original;}
});

test('portrait overlay keeps the followed fighter in the unobscured region',()=>{
 for(const headroom of [0,112])for(const aspect of [.52,.7,1])for(const fraction of [.5,.65,.85]){
  let previous=null;
  for(const y of [20,100,250,480,500,30]){
   const u={id:1,owner:0,hp:10,x:360,y};
   const r=followRectangle(u,[u],aspect,headroom,previous,.02,fraction);previous=r;
   assert.ok(r.top>=-headroom-1e-8);
   assert.ok(r.top+r.height*fraction<=520+1e-8);
   assert.ok(y>=r.top&&y<=r.top+r.height*fraction+1e-8);
   assert.ok(Math.abs(r.width/r.height-aspect)<1e-8);
   assert.ok(r.left>=0&&r.left+r.width<=720+1e-8);
  }
 }
});

test('preparation camera moves into the real fighter view with a uniform bounded safe region',()=>{
 for(const headroom of [0,112])for(const aspect of [.5,.75,1.25])for(const visible of [.55,1]){
  const to=followRectangle(units[1],units,aspect,headroom,null,1,visible);
  const from=preparationRectangle(to,headroom,visible,0);
  assert.equal(from.left+from.width/2,360);
  assert.deepEqual(preparationRectangle(to,headroom,visible,1),to);
  for(let i=0;i<=10;i++){
   const r=preparationRectangle(to,headroom,visible,i/10);
   assert.ok(Math.abs(r.width/r.height-aspect)<1e-8);
   assert.ok(r.left>=0&&r.left+r.width<=720+1e-8);
   assert.ok(r.top>=-headroom&&r.top+r.height*visible<=520+1e-8);
  }
 }
});
test('round entry sweep uses existing entrance progress and is interrupted by user camera selection',()=>{
 const original=globalThis.matchMedia;
 globalThis.matchMedia=()=>({matches:true});
 try{
  const canvas={width:720,height:632,clientWidth:360,clientHeight:420},layout={dataset:{}},button={setAttribute(){}},map={width:100,height:72,getContext(){return null;}},label={};
  const camera=createPortraitCamera({canvas,layout,button,map,label});
  const battle={units:units.map(u=>({...u}))};
  const args={enabled:true,battle,localSeat:0,headroom:112,scale:1,reducedMotion:false,colors:[],now:0};
  camera.reset(0,false,true);
  const start=camera.update({...args,entryProgress:0});
  assert.ok(Math.abs(start.left+start.width/2-360)<1e-8);
  const midway=camera.update({...args,now:450,entryProgress:.5});
  assert.ok(midway.left<start.left);
  camera.select(0,1);
  assert.equal(camera.update({...args,now:500,entryProgress:.6}).focus.slot,1);
  camera.toggle();
  assert.equal(camera.update({...args,now:550,entryProgress:.7}),null);
  camera.reset(0,true,true);
  assert.equal(camera.update({...args,now:600,entryProgress:0,reducedMotion:true}),null);
 }finally{if(original===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=original;}
});

test('preparation backing stays allocated until returning to the arena',()=>{
 const original=globalThis.matchMedia;
 globalThis.matchMedia=()=>({matches:false});
 try{
  let width=360,height=144,writes=0;
  const canvas={get width(){return width;},set width(value){width=value;writes++;},get height(){return height;},set height(value){height=value;writes++;},clientWidth:360,clientHeight:144};
  const camera=createPortraitCamera({canvas,layout:{dataset:{}},button:{setAttribute(){}},map:{},label:{}});
  const args={enabled:false,battle:null,localSeat:0,headroom:0,scale:1,reducedMotion:true,colors:[],now:0};
  for(let i=0;i<5;i++){camera.invalidate();camera.update({...args,externalBacking:true});}
  assert.equal(writes,0);
  camera.update(args);
  assert.equal(width,720);assert.equal(height,520);assert.equal(writes,2);
  camera.update(args);assert.equal(writes,2);
 }finally{if(original===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=original;}
});
