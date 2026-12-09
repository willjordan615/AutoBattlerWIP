import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,tick,STEP,chooseMovement,distance} from '../src/simulation.js';
import {createMatch,assign,catalog} from '../src/headless.js';
import {TACTIC_DEFINITIONS} from '../src/engine/module-registry.js?v=engine-360-r16';
import {selectObjective} from '../src/engine/objectives.js?v=engine-360-r16';
import {opportunismValue} from '../src/engine/tactical-profiles.js?v=engine-360-r16';
function equip(c,key){
 const m=createMatch([c.type],8127);m.players[0].squad=[c];
 m.phase='draft';m.draft={order:[0],turn:0,picks:[],pool:[{uid:'trial',kind:'target',key,name:'Tactics: '+TACTIC_DEFINITIONS[key].name}]};
 assign(m,0,'trial');return c;
}
function fixture(key){
 const c=equip(makeChassis('rogue'),key);
 if(key==='recuperation')c.passives.push('regen');
 const b=spawn([{name:'Candidate',hp:100,squad:[c]},{name:'A',hp:100,squad:[makeChassis('bruiser')]},{name:'B',hp:100,squad:[makeChassis('bruiser')]}],ARENAS[0],8127);
 const [u,a,e]=b.units;
 b.objectivePolicy='unified-v2';b.experimentalTactics=true;b.moduleTelemetry={};
 Object.assign(u,{x:200,y:260,cd:1});
 Object.assign(a,{x:340,y:260,focus:e.id,cd:1});
 Object.assign(e,{x:385,y:260,focus:a.id,cd:1});
 return {b,u,a,e};
}
test('new and restored tactics use ordinary live draft assignment',()=>{
 for(const key of ['recuperation','opportunist']){
  assert.ok(catalog.some(c=>c.key===key));
  const c=equip(makeChassis('rogue'),key);assert.equal(c.tactics[key],1);
  assert.equal(c.mods.hp,key==='recuperation'?.15:0);
 }
});
test('Opportunist retains previous weights and recognizes legacy builds',()=>{
 const c=equip(makeChassis('rogue'),'opportunist');
 assert.equal(c.weights.opportunist,1);assert.equal(c.weights.roundElimination,2);
 assert.equal(c.tactics.opportunist,1);
 const {b,u,a,e}=fixture('opportunist');delete u.chassis.tactics;
 assert.equal(selectObjective(b,u,a,stats(u),[a,e]).kind,'observe');
});
test('recuperation intentionally moves away from a threatening encounter',()=>{
 const {b,u,a,e}=fixture('recuperation');
 u.hp=u.maxHp*.25;u.x=290;
 const dir=chooseMovement(b,u,a,stats(u),[a,e],STEP);
 assert.equal(u.objectivePlan.kind,'recuperate');
 const next={x:u.x+dir.x*stats(u).speed*STEP,y:u.y+dir.y*stats(u).speed*STEP};
 assert.ok(distance(next,a)>distance(u,a),JSON.stringify(dir));
 assert.ok(distance(u.objectivePlan.point,a)>distance(u,a));
});
test('recuperation uses real regeneration and returns to engagement',()=>{
 const {b,u,a,e}=fixture('recuperation');
 u.hp=u.maxHp*.25;u.x=160;u.cd=0;
 const hp=u.hp;
 // Keep the two independent enemies fighting each other in the actual tick.
 for(let i=0;i<60;i++)tick(b,STEP);
 assert.ok(u.hp>hp+2,JSON.stringify({hp:u.hp,old:hp,plan:u.objectivePlan?.kind}));
 assert.ok(b.moduleTelemetry[u.id]?.objective?.['selected:recuperate']>0);
 u.hp=u.maxHp*.9;b.time+=1;u.objectivePlan=null;
 assert.notEqual(selectObjective(b,u,a,stats(u),[a,e]).kind,'recuperate');
});
test('recuperation is not a free escape from an isolated duel',()=>{
 const {b,u,a,e}=fixture('recuperation');
 e.hp=0;a.focus=u.id;u.hp=u.maxHp*.25;
 assert.notEqual(selectObjective(b,u,a,stats(u),[a]).kind,'recuperate');
});
test('opportunism observes genuine cross-faction combat then reengages at weakness',()=>{
 const {b,u,a,e}=fixture('opportunist');
 assert.equal(selectObjective(b,u,a,stats(u),[a,e]).kind,'observe');
 const dir=chooseMovement(b,u,a,stats(u),[a,e],STEP);assert.deepEqual(dir,{x:0,y:0});
 a.hp=a.maxHp*.35;b.time+=STEP;
 assert.ok(opportunismValue(b,u,a)>0);
 assert.equal(selectObjective(b,u,a,stats(u),[a,e]).kind,'engage');
 assert.ok(u.observeCooldown>b.time);
});
test('opportunism does not wait on an unengaged or approaching opponent',()=>{
 const {b,u,a,e}=fixture('opportunist');
 a.focus=u.id;e.focus=u.id;
 assert.notEqual(selectObjective(b,u,a,stats(u),[a,e]).kind,'observe');
});
test('opportunism has bounded observation and cannot override taunt',()=>{
 const {b,u,a,e}=fixture('opportunist');
 assert.equal(selectObjective(b,u,a,stats(u),[a,e]).kind,'observe');
 b.time+=4;
 assert.equal(selectObjective(b,u,a,stats(u),[a,e]).kind,'engage');
 u.tauntedUntil=b.time+1;b.time+=STEP;
 assert.equal(selectObjective(b,u,a,stats(u),[a,e]).locked,true);
});
