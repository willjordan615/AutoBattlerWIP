import test from 'node:test';
import assert from 'node:assert/strict';
import {priorFrame,presentationFrame,presentationBattle} from '../src/expedition/presentation.js';
import {drawClues} from '../src/expedition/story-visual.js';
import {landscape} from '../src/expedition/travel.js';
import {generateWorld} from '../src/expedition/world.js';

test('four-tick network frames interpolate camera subject without changing simulation or blending reconnects',()=>{
 const frame=(tick,x)=>({tick,time:tick/30,units:[{id:1000,x,y:100,hp:10}]});
 const a=frame(30,100),b=frame(34,116);
 const previous=priorFrame(a,b,false);
 assert.deepEqual([0,.25,.5,.75,1].map(t=>presentationFrame(previous,b,t).units[0].x),[100,104,108,112,116]);
 assert.equal(a.tick,30);assert.equal(b.tick,34);assert.equal(b.units[0].x,116);
 assert.equal(priorFrame(a,b,true),null);
 assert.equal(priorFrame(a,frame(55,160),false),null);
 assert.equal(presentationFrame(previous,frame(34,400),.5).units[0].x,400);
});
test('painted country omits redundant collision drawing while retaining authoritative walls',()=>{
 const arena=landscape(generateWorld(128)),count=arena.obstacles.length;
 const drawn=presentationBattle({arena},[]);
 assert.ok(count>500);assert.equal(drawn.arena.obstacles.length,0);
 assert.equal(arena.obstacles.length,count);assert.equal(drawn.arena.bounds,arena.bounds);
});
test('two frames of fading tracks reuse one raster with no retained mark history',()=>{
 let tiles=0,ellipses=0;
 const alpha=[];
 const g={setTransform(){},translate(){},save(){},restore(){},beginPath(){},fill(){},
  ellipse(){ellipses++;},drawImage(){alpha.push(this.globalAlpha);}};
 const old=globalThis.document;
 try{
  globalThis.document={createElement(){tiles++;return {getContext:()=>g};}};
  for(const life of [1,.25])drawClues(g,Array(24).fill({x:20,y:20,life,kind:'track'}),()=>true,20);
  drawClues(g,[],()=>true,20);
  assert.equal(tiles,1);assert.equal(ellipses,2);assert.equal(alpha.length,48);
  assert.equal(alpha[47],alpha[0]/4);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});

for(const [kind,radii] of [['scavenge',[.8,.42]],['fixture',[1.15,.65]]]){
 test('follow view draws '+kind+' markers with the real Canvas ellipse signature, including depleted stock',async()=>{
  const {renderCountry}=await import('../src/expedition/countryside.js');
  const {scale}=await import('../src/expedition/travel.js');
  const calls=[];
  const g=new Proxy({},{
   get(target,key){
    if(key in target)return target[key];
    if(key==='ellipse')return (...args)=>{
     assert.ok(args.length>=7,'CanvasRenderingContext2D.ellipse requires seven arguments');
     assert.ok(args.slice(0,7).every(Number.isFinite));
     calls.push({args,fill:target.fillStyle});
    };
    return ()=>{};
   }
  });
  const view={left:0,top:0,z:5,width:500,height:500};
  const center={id:1,x:30*scale,y:40*scale},source={x:32*scale,y:42*scale};
  const cache={center,source,[kind]:true,refillAt:null};
  const country={base:{},density:1,scenery:[],roofs:[],stashes:[cache]};
  for(const refillAt of [null,60]){
   cache.refillAt=refillAt;
   renderCountry(g,view,country,{},[],null,null);
  }
  const p=kind==='scavenge'?source:center;
  assert.deepEqual(calls.map(c=>c.args),Array(2).fill([p.x/scale,p.y/scale,...radii,0,0,Math.PI*2]));
  assert.equal(calls[0].fill,'#e5c989');
  assert.equal(calls[1].fill,kind==='scavenge'?'#81776480':'#817764');
 });
}
