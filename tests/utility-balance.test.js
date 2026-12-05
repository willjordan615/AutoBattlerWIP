import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,makeChassis,spawn,stats,tick,STEP,utilityCooldown} from '../src/simulation.js';
import {timingMode,timingCooldown,legalBalancedLanding,balancedThreat} from '../src/engine/utility-timing.js?v=engine-360-r15';
import {backstepDestination,flankAccess} from '../src/engine/utility-revisions.js?v=engine-360-r15';
function setup(types=['rogue','bruiser']){
 const b=spawn(types.map(type=>({hp:100,squad:[makeChassis(type)]})),{...ARENAS[0],obstacles:[]},28101);
 const [u,t]=b.units;Object.assign(u,{x:200,y:200,cd:.6});Object.assign(t,{x:250,y:200,cd:1,facing:Math.PI,intent:{x:0,y:0}});return {b,u,t,st:stats(u)};
}
test('balanced cooldowns are explicit, independent and copies still halve them',()=>{
 assert.equal(timingCooldown('flank',4,'balanced'),6);
 assert.equal(timingCooldown('backstep',4.5,'balanced'),5.5);
 assert.equal(timingCooldown('flank',4,'revised'),4);
 assert.equal(utilityCooldown(timingCooldown('flank',4,'balanced'),2),3);
 assert.equal(timingCooldown('dash',5,'balanced'),5);
});
test('package arm selects per-owner policy without altering opposing controls',()=>{
 const {b,u,t}=setup();b.mobilityTimingExperiment={owners:{0:{key:'all',mode:'balanced'},1:{policies:{dodge:'patient'}}}};
 assert.equal(timingMode(b,u,'dash'),'balanced');assert.equal(timingMode(b,t,'dash'),'legacy');assert.equal(timingMode(b,t,'dodge'),'patient');
});
test('balanced mobility cannot cross an unrelated body or land in it',()=>{
 const {b,u,t}=setup();assert.equal(legalBalancedLanding(b,u,{x:300,y:200}),false);
 assert.equal(legalBalancedLanding(b,u,{x:250,y:200}),false);assert.equal(legalBalancedLanding(b,u,{x:200,y:260}),true);
});
test('volley threat counts one hit per target',()=>{
 const {b,u}=setup();const volley={hitIds:new Set()};const shot={owner:1,x:175,y:200,vx:1,vy:0,speed:240,remaining:200,damage:20,radius:3,volley};
 b.projectiles=[{...shot,id:1},{...shot,id:2}];assert.equal(balancedThreat(b,u,stats(u),u),19);
 volley.hitIds.add(u.id);assert.equal(balancedThreat(b,u,stats(u),u),0);
});
test('balanced backstep uses actual imminent threats and no invulnerability',()=>{
 const {b,u,t,st}=setup();u.chassis.mods.backstep=1;u.chassis.passives=['backstep'];
 t.attack={phase:'windup',elapsed:.25,direction:Math.PI,locked:true,targetId:u.id};
 const best=backstepDestination(b,u,t,st,{shots:[],melee:[t]},'balanced');assert.ok(best);
 b.mobilityTimingExperiment={key:'all',mode:'balanced'};tick(b,STEP);
 assert.ok(Math.abs(u.mobilityCd.backstep-b.time-5.5)<1e-8);assert.equal(u.evadingUntil,0);
});
test('balanced Flank still rewards real access and not tiny sideways moves',()=>{
 const {b,u,t,st}=setup();assert.equal(flankAccess(b,u,u,{x:250,y:245},t,st,'balanced'),true);
 assert.equal(flankAccess(b,u,u,{x:199,y:210},t,st,'balanced'),false);
});
