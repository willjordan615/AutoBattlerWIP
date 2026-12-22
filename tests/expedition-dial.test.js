import test from 'node:test';
import assert from 'node:assert/strict';
import {installDial} from '../src/expedition/dial.js';

test('long press and right click open the same dial, clamp at phone edges and suppress ordinary taps',async t=>{
 const canvas=new EventTarget(),dial=new EventTarget(),loot={dataset:{}},caption={},calls=[];
 Object.assign(dial,{style:{},offsetWidth:272,open:false,showModal(){this.open=true;},close(){this.open=false;},
  querySelectorAll:()=>[],querySelector:key=>key==='small'?caption:loot});
 const tool={setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];}};
 const globals={MutationObserver:class{observe(){}},document:{getElementById:id=>id==='orderTool'?tool:dial},window:new EventTarget(),innerWidth:380,innerHeight:760};
 Object.assign(globalThis,globals);
 t.after(()=>{for(const key in globals)delete globalThis[key];});
 installDial(canvas,(x,y)=>({x,y,name:'Old Crypt',action:'Loot',canLoot:true}),(key,p)=>calls.push([key,p.x,p.y]));
 const event=(type,x,y)=>Object.assign(new Event(type,{cancelable:true}),{clientX:x,clientY:y,button:0,isPrimary:true});
 canvas.dispatchEvent(event('pointerdown',8,745));
 await new Promise(resolve=>setTimeout(resolve,490));
 assert(dial.open);assert.equal(loot.textContent,'Loot');assert.equal(caption.textContent,'Old Crypt');
 assert.equal(dial.style.left,'140px');assert.equal(dial.style.top,'620px');
 assert.equal(canvas.dispatchEvent(event('click',8,745)),false);
 dial.closest=()=>({dataset:{order:'Rally'}});
 dial.dispatchEvent(new Event('click'));
 assert.deepEqual(calls,[['Rally',8,745]]);
 assert.equal(canvas.dispatchEvent(event('contextmenu',200,300)),false);
 assert(dial.open);dial.close();
 canvas.dispatchEvent(event('pointerdown',16,22));canvas.dispatchEvent(event('pointerup',16,22));
 assert.equal(canvas.dispatchEvent(event('click',16,22)),true);
 tool.onclick();
 assert.equal(canvas.dispatchEvent(event('click',150,150)),false);
 assert.ok(dial.open);assert.equal(tool['aria-pressed'],'false');
});
