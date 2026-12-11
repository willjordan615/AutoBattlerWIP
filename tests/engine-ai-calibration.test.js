import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,STEP,tick,targetScoreDetails} from '../src/simulation.js';
import {positionWeight} from '../src/engine/positioning.js?v=engine-360-r16';
import {policies,applyPolicy} from '../scripts/ai-calibration-policies.js';
function fixture(hps=[35,35,50]){
 const b=spawn(hps.map((hp,i)=>({hp,name:'P'+i,squad:[makeChassis('rogue')]})),ARENAS[0],31901,7);
 b.units.forEach((u,i)=>Object.assign(u,{x:300+50*i,y:260}));
 return b;
}
test('gentler standings curve does not change drafted Underdog contributions',()=>{
 const b=fixture(),[u,a,e]=b.units;u.chassis.weights.underdog=2;
 const old=targetScoreDetails(b,u,e,[a,e]);applyPolicy(b,policies.gentle20);
 const next=targetScoreDetails(b,u,e,[a,e]);assert.equal(next.contributions.underdog,old.contributions.underdog);
 assert.ok(Math.abs(next.standingsPressure-.05)<1e-9);
 a.hp=0;assert.equal(targetScoreDetails(b,u,e,[e]).standingsPressure,0);
});
test('position baseline scaling preserves the full drafted increment and target scoring',()=>{
 const b=fixture(),[u,a,e]=b.units;u.chassis.weights.safety+=.55;
 const before=structuredClone(u.chassis.weights),old=targetScoreDetails(b,u,e,[a,e]);
 applyPolicy(b,policies.safetyLow);
 assert.ok(Math.abs(positionWeight(b,u,'safety')-(.8*.85+.55))<1e-9);
 assert.deepEqual(u.chassis.weights,before);
 assert.deepEqual(targetScoreDetails(b,u,e,[a,e]),old);
});
test('control policy is an explicit zero and preserves seeded behavior',()=>{
 const a=fixture(),b=fixture();applyPolicy(b,policies.control);
 for(let i=0;i<120;i++)assert.deepEqual(tick(a,STEP),tick(b,STEP));
 assert.deepEqual(a.units,b.units);assert.deepEqual(a.damageDealt,b.damageDealt);
});
