import test from 'node:test';
import assert from 'node:assert/strict';
import {drawArena} from '../src/browser/arena-renderer.js';

test('every arena frame clears stale pixels before cached terrain, even without a camera',()=>{
 const prior=globalThis.document;
 globalThis.document={hidden:false};
 try{
  const calls=[];
  const ctx={canvas:{width:432,height:380},globalAlpha:.2,globalCompositeOperation:'destination-out',
   setTransform(...args){calls.push(['transform',...args]);},
   clearRect(...args){calls.push(['clear',...args]);}};
  const standees={terrain(){calls.push(['terrain']);assert.equal(ctx.globalAlpha,1);assert.equal(ctx.globalCompositeOperation,'source-over');return true;}};
  const args={ctx,profile:{scale:.6,grid:false,fps:30},standeeActive:true,standees,battle:null,COLORS:[],localSeat:-1,settings:{reducedMotion:true},drawEffects(){}};
  for(const camera of [null,{left:10,top:20,width:300,height:300,zoom:1.2}]){
   calls.length=0;
   ctx.globalAlpha=.2;ctx.globalCompositeOperation='destination-out';
   drawArena({...args,camera});
   assert.deepEqual(calls.slice(0,2),[['transform',1,0,0,1,0,0],['clear',0,0,432,380]]);
   assert.equal(calls.filter(c=>c[0]==='clear').length,1);
   assert.ok(calls.findIndex(c=>c[0]==='terrain')>1);
  }
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
