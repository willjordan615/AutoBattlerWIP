import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,chooseTarget,stats,STEP,tick} from '../src/simulation.js';
import {squadReasoning} from '../scripts/squad-reasoning-plan.js';
import {equip} from '../scripts/final-audit-builds.js';
test('living carriers share reasoning without sharing weights, stats or equipment; backup retains gate',()=>{
 const p=[{hp:50,squad:[makeChassis('bruiser'),makeChassis('rogue'),makeChassis('ranged')]},{hp:50,squad:[makeChassis('bruiser')]}];
 equip(p,0,0,'opportunist');equip(p,0,1,'opportunist');const old=structuredClone(p);
 const b=spawn(p,ARENAS[0],7812),[a,c,d,e]=b.units;
 const before=stats(d),refresh=squadReasoning(b,0);refresh();
 assert.equal(d.chassis.tactics.opportunist,1);assert.deepEqual(stats(d),before);
 assert.deepEqual(d.chassis.weights,old[0].squad[2].weights);assert.deepEqual(d.chassis.modules,old[0].squad[2].modules);
 assert.equal(e.chassis.tactics?.opportunist,undefined);
 a.hp=0;refresh();assert.equal(d.chassis.tactics.opportunist,1);
 c.hp=0;refresh();assert.equal(d.chassis.tactics.opportunist,undefined);
 assert.deepEqual(p,old);
});
test('nearest-target arm respects taunt and prefers accessible close targets',()=>{
 const p=Array.from({length:3},()=>({hp:50,squad:[makeChassis('bruiser')]}));
 const b=spawn(p,ARENAS[0],8812),[u,a,e]=b.units;
 Object.assign(u,{x:250,y:250});Object.assign(a,{x:340,y:250});Object.assign(e,{x:450,y:250});
 b.nearestUndraftedTargeting=true;assert.equal(chooseTarget(b,u,[a,e]),a);
 u.tauntedUntil=1;u.tauntedBy=e.id;assert.equal(chooseTarget(b,u,[a,e]),e);
});
test('explicit disabled targeting arm preserves ordinary seeded behavior',()=>{
 const make=()=>spawn(Array.from({length:3},()=>({hp:50,squad:[makeChassis('bruiser')]})),ARENAS[0],8812);
 const a=make(),b=make();b.nearestUndraftedTargeting=false;
 for(let i=0;i<90;i++)assert.deepEqual(tick(a,STEP),tick(b,STEP));
 assert.deepEqual(a.units,b.units);assert.deepEqual(a.damageDealt,b.damageDealt);
});
