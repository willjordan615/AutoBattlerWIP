import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,STEP,chooseMovement,distance} from '../src/simulation.js';
import {cooperativeYield} from '../src/engine/cooperative-traffic.js?v=engine-360-r16';
function fixture(){
 const b=spawn([{name:'A',hp:100,squad:['bruiser','rogue'].map(makeChassis)},{name:'B',hp:100,squad:[makeChassis('bruiser')]}],ARENAS[0],8127);
 b.time=2;b.moduleTelemetry={};
 const [u,a,e]=b.units;
 Object.assign(u,{x:210,y:260,focus:e.id,cd:1,motion:[{time:1.4,x:210,y:260}]});
 Object.assign(a,{x:242,y:260,focus:e.id,cd:1,motion:[{time:1.4,x:242,y:260}]});
 Object.assign(e,{x:420,y:260,cd:1});
 return {b,u,a,e};
}
test('shared combat evaluator yields to a closer ally after actual net movement stalls',()=>{
 const {b,u,a,e}=fixture(),st=stats(u);
 const dir=chooseMovement(b,u,e,st,[e],STEP);
 assert.ok(dir.x<0,JSON.stringify(dir));
 assert.equal(u.combatYield?.id,a.id);
 assert.ok(b.moduleTelemetry[u.id]?.navigation?.combatYieldFrames>0);
});
test('yield cannot override available attacks, taunt or useful holds',()=>{
 for(const mode of ['attack access','taunt','commitment','hold']){
  const {b,u,e}=fixture();
  if(mode==='attack access')e.x=250;
  if(mode==='taunt')u.tauntedUntil=3;
  if(mode==='commitment')u.followthroughCommit={until:3};
  if(mode==='hold')u.holdingPosition=true;
  assert.equal(cooperativeYield(b,u,e,{kind:'combat',enemies:[e]}),null,mode);
 }
});
test('a fighter making progress is not forced to yield',()=>{
 const {b,u,e}=fixture();u.motion[0].x-=15;
 assert.equal(cooperativeYield(b,u,e,{kind:'combat',enemies:[e]}),null);
});
