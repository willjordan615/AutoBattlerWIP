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
 assert.ok(calls.every(c=>c.options.duration<=220&&c.options.fill==='none'));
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
