import test from 'node:test';
import assert from 'node:assert/strict';
import {obstacleProjection,obstacleStyle,paintObstacle} from '../src/browser/obstacle-art.js';
import {drawArena} from '../src/browser/arena-renderer.js';
const o=Object.freeze({x:278,y:172,w:40,h:85});
function context(){const calls=[],ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(t,k)=>t[k]??((...args)=>calls.push([k,...args]))});return {ctx,calls};}
test('both stone styles are deterministic, raised above the exact base and bounded',()=>{
 const before=JSON.stringify(o),p=obstacleProjection(o);assert.equal(p.depth,o.y+o.h);assert.ok(p.y<o.y&&p.rise>=8&&p.rise<=14);assert.equal(p.side,0);assert.ok(p.height>2*p.capDepth);assert.equal(p.h,o.h+p.rise+4);
 const styles=new Set(Array.from({length:80},(_,i)=>obstacleStyle(o,i)));assert.deepEqual(styles,new Set(['wall','masonry']));assert.equal(obstacleStyle(o,9),obstacleStyle(o,9));
 const a=context(),b=context();paintObstacle(a.ctx,o,'wall',true);paintObstacle(b.ctx,o,'masonry',true);
 assert.notDeepEqual(a.calls,b.calls);for(const q of [a,b]){assert.ok(q.calls.some(c=>c[0]==='fillRect'&&c.slice(1).join(',')===[o.x,o.y,o.w,o.h].join(',')));assert.ok(q.calls.some(c=>c[0]==='lineTo'&&c[1]===o.x+o.w&&c[2]===o.y+o.h));}
 assert.equal(JSON.stringify(o),before);
});
test('front face dominates the cap for horizontal, vertical and square barriers',()=>{
 for(const [w,h] of [[85,40],[40,85],[50,50],[120,18]]){
  const rect=Object.freeze({x:100,y:100,w,h}),p=obstacleProjection(rect);
  assert.ok(Math.abs(p.height/(p.height+p.capDepth)-.72)<1e-9);
  assert.equal(p.depth,rect.y+h);assert.equal(p.w,w+4);assert.equal(p.y,rect.y-p.rise-2);assert.equal(p.h,h+p.rise+4);
  for(const style of ['wall','masonry']){const {ctx,calls}=context();paintObstacle(ctx,rect,style,true);const seam=rect.y-p.rise+p.capDepth;assert.ok(calls.some(c=>c[0]==='lineTo'&&c[1]===rect.x+w&&Math.abs(c[2]-seam)<1e-9));assert.ok(calls.some(c=>c[0]==='lineTo'&&c[1]===rect.x+w&&c[2]===rect.y+h));}
 }
});
test('raised barrier draws after rear fighter and before foreground fighter, labels remain readable',()=>{
 const {ctx,calls}=context(),units=[{id:1,x:260,y:150},{id:2,x:260,y:280}].map(u=>({...u,owner:0,type:'bruiser',hp:10,maxHp:10,chassis:{mods:{}}}));
 const prior=globalThis.document;globalThis.document={hidden:false};
 try{drawArena({ctx,profile:{scale:1,grid:true,fps:30},standeeActive:true,standees:{terrain:()=>true,obstacle:()=>calls.push(['wall']),piece:(_,p)=>calls.push(['fighter',p.id]),label:(_,p)=>{calls.push(['label',p.id]);return p.y-60;}},battle:{units,arena:{obstacles:[o]},time:1},COLORS:['#64b3ff'],localSeat:1,settings:{reducedMotion:false},drawEffects:()=>{}});}finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
 assert.deepEqual(calls.filter(c=>['wall','fighter','label'].includes(c[0])),[['fighter',1],['wall'],['fighter',2],['label',1],['label',2]]);
});
test('optional scene depth items draw between fighters on both sides of a front pillar',()=>{
 const units=[{id:2,x:250,y:280},{id:1,x:250,y:150}].map(u=>({...u,owner:0,type:'bruiser',hp:10,maxHp:10,chassis:{mods:{}}}));
 const old=globalThis.document;globalThis.document={hidden:false};
 try{
  for(const standeeActive of [true,false]){
   const {ctx,calls}=context();
   drawArena({ctx,profile:{scale:1,grid:false,fps:30},standeeActive,
    standees:{terrain:()=>true,piece:(_,p)=>calls.push(['fighter',p.id])},
    battle:{units,time:1},COLORS:['#64b3ff'],localSeat:1,settings:{reducedMotion:true},showLabels:false,
    drawGroundTerrain:()=>calls.push(['rear-pier']),
    sceneDepthItems:[{y:250,order:1,id:0,draw:()=>calls.push(['front-pier'])}]});
   const ordered=calls.filter(c=>['rear-pier','front-pier',standeeActive?'fighter':'fillText'].includes(c[0]));
   assert.deepEqual(ordered.map(c=>c[0]),['rear-pier',standeeActive?'fighter':'fillText','front-pier',standeeActive?'fighter':'fillText']);
   if(standeeActive)assert.deepEqual(ordered.filter(c=>c[0]==='fighter').map(c=>c[1]),[1,2]);
   else assert.deepEqual(ordered.filter(c=>c[0]==='fillText').map(c=>c[3]),[154,284]);
  }
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});

test('themed barrier ornaments preserve the source crop across aspect ratios',async()=>{
 const {createArenaSkinSystem}=await import('../src/browser/arena-skin.js');
 const system=createArenaSkinSystem({storage:null,loadImage:async url=>({url,width:192,height:128})});
 const skin=system.create();
 for(const m of system.catalog.list){
  system.set({skin:m.id},{persist:false});await system.load();
  const v=m.obstacle,file=m.assets[v.insets[system.current().obstacle]];
  const {ctx,calls}=context();
  skin.obstacle(ctx,{x:0,y:0,w:160,h:36});
  const panels=calls.filter(([name,image])=>name==='drawImage'&&image.url.includes('/'+file+'?'));
  const inserts=panels.filter(call=>call[4]===192*v.insetCrop[2]&&call[5]===128*v.insetCrop[3]);
  assert.ok(inserts.length>0,m.id);
  for(const call of inserts)assert.ok(Math.abs(call[8]/call[9]-call[4]/call[5])<1e-8);
 }
 system.dispose();
});
