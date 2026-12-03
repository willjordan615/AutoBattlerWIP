import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createApp} from '../server/index.js';
import {miniaturePose,miniatureFrame,miniatureWeaponPoint,recolorFabric,createMiniatureFrames,MINIATURE_ATLAS,MINIATURE_MASK,MINIATURE_VERSION} from '../src/miniature-frames.js';
test('semantic pose selection, movement and reduced motion',()=>{
 const p={id:1,type:'ranged',attackDuration:1};
 assert.equal(miniaturePose({...p,attackPhase:'windup',attackElapsed:.6},0),4);
 assert.equal(miniaturePose({...p,attackPhase:'recovery',attackElapsed:0},0),5);
 assert.equal(miniaturePose({...p,attackPhase:'recovery',attackElapsed:.55},0),6);
 assert.equal(miniaturePose({...p,attackPhase:'recovery',attackElapsed:.8},0),7);
 assert.equal(miniaturePose({...p,attackPhase:'recovery'},0,false),0);
 assert.equal(miniaturePose({...p,moving:true,gaitPhase:Math.PI},0),2);
 for(const type of ['bruiser','rogue','ranged'])for(let i=0;i<25;i++){assert.ok(miniatureFrame(type,i)>=0&&miniatureFrame(type,i)<8);const s=miniatureWeaponPoint(type,i%8);assert.ok(Number.isFinite(s.x)&&s.y<0);}
});
test('mask preserves unselected pixels and alpha exactly',()=>{
 const data=new Uint8ClampedArray([40,100,220,255,170,120,70,255,244,205,110,128,70,70,70,0]);
 const mask=new Uint8ClampedArray([255,255,255,255,0,0,0,255,0,0,0,255,255,255,255,255]);
 recolorFabric(data,mask,'#f58086');assert.ok(data[0]>data[2]);assert.deepEqual([...data.slice(4)],[170,120,70,255,244,205,110,128,70,70,70,0]);assert.equal(data[3],255);
});
test('atlas and mask byte identity and restricted HTTP delivery',async()=>{
 const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const [name,mime,sha] of [[MINIATURE_ATLAS,'image/webp','51d491a1049725fd851b19c4a1db5b4e00bb1167'],[MINIATURE_MASK,'image/png','0885eb300dba7a9a1543f5ae6efb681eae5895de']]){
  const bytes=readFileSync(new URL('../assets/art/'+name,import.meta.url));assert.equal(createHash('sha1').update('blob '+bytes.length).update(Buffer.from([0])).update(bytes).digest('hex'),sha);
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/assets/art/'+name+'?v='+MINIATURE_VERSION);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),mime);assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
 }}finally{await new Promise(r=>server.close(r));}
});
test('renderer caches poses per team and anchors atlas cells',()=>{
 const draws=[],ctx={drawImage(...a){draws.push(a);},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}};
 const doll=createMiniatureFrames({source:{},maskSource:{},makeCanvas:(width,height)=>({width,height,getContext:()=>ctx})});assert.equal(doll.ready(),true);
 const a=doll.frame('ranged','#64b3ff',5);assert.equal(a.width,128);assert.equal(a.height,144);assert.equal(doll.frame('ranged','#64b3ff',5),a);assert.notEqual(doll.frame('ranged','#f58086',5),a);assert.ok(draws.some(x=>x[1]===360&&x[2]===160));
});

test('rogue maintains forward grip across gait, windup, release and recovery',()=>{
 const p={type:'rogue',id:1,moving:true,attackDuration:1};
 assert.equal(miniaturePose({...p,moving:false},0),2);
 assert.equal(miniaturePose(p,0,false),2);
 assert.deepEqual([0,1,2,3].map(i=>miniaturePose({...p,gaitPhase:(i+.1)*Math.PI/2},0)),[2,1,2,3]);
 assert.deepEqual([0,.3].map(attackElapsed=>miniaturePose({...p,attackPhase:'windup',attackElapsed},0)),[2,4]);
 assert.deepEqual([0,.4,.8,.98].map(attackElapsed=>miniaturePose({...p,attackPhase:'recovery',attackElapsed},0)),[5,6,2,2]);
 for(let i=0;i<25;i++)assert.ok(![0,7].includes(miniatureFrame('rogue',i)));
 assert.deepEqual(miniatureWeaponPoint('rogue',0),miniatureWeaponPoint('rogue',2));
 assert.deepEqual(miniatureWeaponPoint('rogue',7),miniatureWeaponPoint('rogue',2));
 const draws=[],ctx={drawImage(...a){draws.push(a);},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}};
 const doll=createMiniatureFrames({source:{},maskSource:{},makeCanvas:(width,height)=>({width,height,getContext:()=>ctx})});
 const idle=doll.frame('rogue','#64b3ff',0);
 assert.ok(idle);assert.equal(doll.frame('rogue','#64b3ff',7),idle);assert.equal(doll.frame('rogue','#64b3ff',2),idle);
 assert.ok(draws.some(x=>x[1]===144&&x[2]===80));
 assert.ok(!draws.some(x=>x.length===9&&x[2]===80&&[0,504].includes(x[1])));
});
