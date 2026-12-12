import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,spawn,makeChassis,tick,stats} from '../src/simulation.js?v=engine-360-r16';
import {shamblerTarget,isShambler} from '../src/engine/shambler-ai.js?v=engine-360-r16';
import {createMenuEncounter} from '../src/browser/menu-encounter.js';
function fixture(type='bruiser',terrain=[],obstacles=[]){
 const c=makeChassis(type);c.aiPolicy='shambler';
 const heroes=[makeChassis('bruiser'),makeChassis('rogue')];
 const b=spawn([{name:'Enemy',hp:100,squad:[c]},{name:'Party',hp:100,squad:heroes}],ARENAS[0],31);
 b.arena={name:'Reusable fantasy encounter',obstacles,terrain,navigationMode:'exact'};
 const [u,a,z]=b.units;Object.assign(u,{x:100,y:200,cd:0});Object.assign(a,{x:260,y:200,cd:10});Object.assign(z,{x:350,y:350,cd:10,hp:1});
 return {b,u,a,z};
}
test('simple policy is explicit per chassis, not a cosmetic or mode',()=>{
 const c=makeChassis('rogue'),menu=createMenuEncounter([c],9);
 for(const u of menu.battle.units)assert.equal(isShambler(u),u.owner===1);
 const hero=menu.battle.units.find(u=>u.owner===0);hero.bodyModOverride='withered';assert.equal(isShambler(hero),false);
 assert.equal(isShambler(fixture().u),true);
});
test('nearest living opponent regardless of health, with ordinary taunt override',()=>{
 const {b,u,a,z}=fixture();
 assert.equal(shamblerTarget(b,u,[z,a]),a);
 u.tauntedBy=z.id;u.tauntedUntil=1;assert.equal(shamblerTarget(b,u,[a,z]),z);
 z.hp=0;assert.equal(shamblerTarget(b,u,[a,z]),a);
});
test('Withered willingly enter harmful terrain, receive damage and never select recovery goals',()=>{
 const terrain=[{x:90,y:140,w:160,h:120,tags:['damage']}],{b,u,a,z}=fixture('bruiser',terrain);
 // Actual shared tick, not a mocked movement policy.
 const before=u.hp,x=u.x;
 for(let i=0;i<30;i++)tick(b,STEP);
 assert.ok(u.x>x+10,'continues pursuit through fire');assert.ok(u.hp<before,'ordinary ground damage applies');
 assert.equal(u.objectivePlan,undefined);assert.equal(u.terrainGoal,undefined);
});
test('normal attack phases and damage work for every shambler chassis',()=>{
 for(const type of ['bruiser','rogue','ranged']){
  const {b,u,a,z}=fixture(type);Object.assign(a,{x:140,y:200,cd:10});z.hp=0;
  for(let i=0;i<45;i++)tick(b,STEP);
  assert.ok(u.combatStats.attacks>0,type);assert.ok(u.combatStats.damage>0,type);
  assert.ok(b.units.every(v=>Number.isFinite(v.x+v.y+v.hp)));
 }
});
test('hazard ignorance does not bypass solid walls',()=>{
 const {b,u,a,z}=fixture('bruiser',[],[{x:155,y:170,w:30,h:60}]);z.hp=0;
 for(let i=0;i<90;i++){tick(b,STEP);assert.ok(!(u.x>155&&u.x<185&&u.y>170&&u.y<230));}
 assert.ok(u.x>100||Math.abs(u.y-200)>15);
});
test('unmarked fighters remain on ordinary policy; cosmetic Withered does not affect simulation',()=>{
 const {b}=fixture(),{b:c}=fixture();delete b.units[0].chassis.aiPolicy;delete c.units[0].chassis.aiPolicy;
 c.units[0].bodyModOverride='withered';
 for(let i=0;i<90;i++)assert.deepEqual(tick(b,STEP),tick(c,STEP));
 delete c.units[0].bodyModOverride;assert.deepEqual(b.units,c.units);
});
