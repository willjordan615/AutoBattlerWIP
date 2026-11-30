import test from 'node:test';
import assert from 'node:assert/strict';
import {createHealingReadouts,healingLabel} from '../src/browser/healing-readouts.js';
import {STEP,tick} from '../src/simulation.js';
import {projectileFixture,testShot} from './simulation-fixtures.js';
test('regen emits only the actual recovery, including the cap at full HP',()=>{
 const state=projectileFixture(),u=state.units[0];u.chassis.passives.push('regen');u.hp=u.maxHp-.02;
 tick(state,STEP);
 const ev=state.visualEvents.filter(e=>e.kind==='heal'&&e.ability==='regen');
 assert.equal(ev.length,1);assert.equal(ev[0].targetId,u.id);assert.ok(Math.abs(ev[0].value-.02)<1e-8);
 tick(state,STEP);assert.equal(state.visualEvents.filter(e=>e.kind==='heal'&&e.ability==='regen').length,0);
});
test('siphon reports the actual recovery once on the receiving fighter',()=>{
 const state=projectileFixture(),u=state.units[0],target=state.units[1];u.chassis.mods.siphon=4;u.hp=u.maxHp-10;
 testShot(state,u,{damage:14,speed:3000});
 tick(state,STEP);
 const ev=state.visualEvents.filter(e=>e.kind==='heal'&&e.ability==='siphon');
 assert.equal(ev.length,1);assert.equal(ev[0].targetId,u.id);assert.ok(ev[0].value>0);
 const transfer=state.visualEvents.filter(e=>e.kind==='siphon').reduce((sum,e)=>sum+e.value,0);
 assert.ok(Math.abs(transfer-ev[0].value)<1e-8);
});
test('regen groups by recipient, siphon is immediate, and pending healing flushes',()=>{
 const r=createHealingReadouts(),u={id:0,x:25,y:50,hp:80,maxHp:100},state={time:1,units:[u],visualEvents:[{kind:'heal',ability:'regen',targetId:0,owner:0,value:.2}]};
 assert.deepEqual(r.collect(state),[]);
 state.time=1.2;state.visualEvents=[{...state.visualEvents[0],value:.3},{kind:'heal',ability:'siphon',targetId:0,owner:0,value:1.5}];
 const siphon=r.collect(state);assert.equal(siphon.length,1);assert.equal(siphon[0].value,1.5);assert.equal(siphon[0].x,25);
 state.time=1.4;state.visualEvents=[];const regen=r.collect(state);assert.equal(regen.length,1);assert.equal(regen[0].value,.5);
 state.time=1.5;state.visualEvents=[{kind:'heal',ability:'regen',targetId:0,value:.1}];assert.equal(r.collect(state,{flush:true}).length,1);
 assert.deepEqual(r.collect(state,{enabled:false}),[]);
 assert.equal(healingLabel(.04),'+0.04');assert.equal(healingLabel(.8),'+0.8');assert.equal(healingLabel(2),'+2');
});
