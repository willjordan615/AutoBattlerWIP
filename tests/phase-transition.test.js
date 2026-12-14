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

function fixture(){
 const calls=[],attributes=[],nodes=new Map();
 function node(id,extra={}){
  const n={hidden:false,setAttribute:(key,value)=>attributes.push([id,key,value]),
   animate:(frames,options)=>{const animation={cancel(){}};calls.push({id,frames,options,animation});return animation;},...extra};
  nodes.set(id,n);return n;
 }
 for(const id of ['phaseVeil','decision','standings','phaseTitle','phaseInfo','squadDock','draftOpponents','draftSelection','advance','skipDraft','arena','round','resultsPanel'])node(id);
 node('choices',{children:[node('card-a',{classList:{contains:c=>c==='draft-card'}}),node('card-b',{classList:{contains:c=>c==='draft-card'}})]});
 return {calls,attributes,transitions:createPhaseTransitions(id=>nodes.get(id))};
}

test('preparation drafts reveal cards once without starting a parent animation or viewport veil',()=>{
 const {calls,attributes,transitions}=fixture();
 transitions.sync('mode',1);
 for(const round of [1,2,3]){
  calls.length=0;attributes.length=0;
  assert.equal(transitions.sync('mode',round,{draftBoard:true}),true);
  assert.equal(calls.filter(c=>c.animation.id==='draft-card-arrival').length,2);
  assert.equal(calls.some(c=>c.id==='decision'||c.id==='arena'),false);
  assert.equal(attributes.some(([id,key,value])=>id==='phaseVeil'&&key==='data-reveal'&&value!==''),false);
  assert.ok(calls[0]);
  const count=calls.length;
  assert.equal(transitions.sync('mode',round,{draftBoard:true}),false);
  assert.equal(calls.length,count);
  transitions.sync('fight',round);
  transitions.sync('results',round);
 }
});

test('draft board respects game and system reduced motion and hidden tabs',()=>{
 for(const option of ['reducedMotion','systemReducedMotion','hidden']){
  const {calls,attributes,transitions}=fixture();
  transitions.sync('mode',1);
  assert.equal(transitions.sync('mode',1,{draftBoard:true,[option]:true}),false);
  assert.equal(calls.length,0);
  assert.equal(attributes.some(([id,key,value])=>id==='phaseVeil'&&key==='data-reveal'&&value!==''),false);
 }
});

test('normal menu transitions still animate the decision panel',()=>{
 const {calls,attributes,transitions}=fixture();
 transitions.sync('mode',1);
 assert.equal(transitions.sync('start',1),true);
 assert.ok(calls.some(c=>c.id==='decision'));
 assert.ok(attributes.some(([id,key,value])=>id==='phaseVeil'&&key==='data-reveal'&&value!==''));
});
