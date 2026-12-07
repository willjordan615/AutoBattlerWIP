import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhaseTransitions} from '../src/browser/phase-transition.js';
test('phase animations are short, nonblocking and do not restart for repeated renders',()=>{
 const calls=[],cancels=[];
 const controller=createPhaseTransitions(id=>({animate(frames,options){calls.push({id,frames,options});return {cancel(){cancels.push(id)}}}}));
 assert.equal(controller.sync('mode'),false);
 assert.equal(controller.sync('draft',1),true);
 assert.equal(controller.sync('draft',1),false);
 assert.equal(calls.length,1);
 assert.equal(controller.sync('fight',1),true);
 assert.deepEqual(cancels,['decision']);
 assert.deepEqual(calls.map(c=>c.id),['decision','arena','round']);
 assert.ok(calls.every(c=>c.options.duration<=420&&c.options.fill==='none'));
 assert.ok(calls.find(c=>c.id==='arena').frames.every(f=>f.transform===undefined));
 assert.equal(controller.sync('results',1),true);
 assert.equal(controller.sync('draft',2),true);
});
test('motion preference, background tabs and unavailable animation API stay instant',()=>{
 let animations=0;
 const c=createPhaseTransitions(()=>({animate(){animations++;return {cancel(){}}}}));
 c.sync('draft',1);
 assert.equal(c.sync('fight',1,{reducedMotion:true}),false);
 assert.equal(c.sync('fight',1),false);
 assert.equal(c.sync('results',1,{hidden:true}),false);
 assert.equal(animations,0);
 const old=createPhaseTransitions(()=>({}));old.sync('draft',1);assert.equal(old.sync('fight',1),false);
});

test('viewport veil restarts only on phase changes even without Web Animations',()=>{
 const attrs={},veil={setAttribute(name,value){attrs[name]=value}},c=createPhaseTransitions(id=>id==='phaseVeil'?veil:{});
 assert.equal(c.sync('draft',1),false);
 assert.equal(c.sync('fight',1),true);assert.equal(attrs['data-reveal'],'a');assert.equal(attrs['data-pace'],'match');assert.equal(attrs['data-handoff'],'true');
 assert.equal(c.sync('fight',1),false);assert.equal(attrs['data-reveal'],'a');
 assert.equal(c.sync('results',1),true);assert.equal(attrs['data-reveal'],'b');assert.equal(attrs['data-handoff'],'false');
 assert.equal(c.sync('draft',2,{reducedMotion:true}),false);assert.equal(attrs['data-reveal'],'');
 c.sync('options');assert.equal(attrs['data-pace'],'menu');c.cancel();assert.equal(attrs['data-reveal'],'');
});

test('diagnostic distinguishes suppressed animation and actual browser events',()=>{
 const attrs={},events={},status={},veil={setAttribute(k,v){attrs[k]=v},addEventListener(k,fn){events[k]=fn}};
 const c=createPhaseTransitions(id=>id==='phaseVeil'?veil:id==='transitionStatus'?status:{});
 c.sync('draft',1);c.sync('fight',1);
 assert.match(status.textContent,/requested/);
 events.animationstart({target:veil,animationName:'scene-handoff-a'});
 assert.match(status.textContent,/started/);
 events.animationend({target:veil,animationName:'scene-handoff-a',elapsedTime:.32});
 assert.match(status.textContent,/completed \(320 ms\)/);
 c.sync('results',1,{systemReducedMotion:true});assert.match(status.textContent,/system\/browser/);
 c.sync('draft',2,{reducedMotion:true});assert.match(status.textContent,/game reduced-motion/);
});
