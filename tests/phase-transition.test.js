import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhaseTransitions} from '../src/browser/phase-transition.js';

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
