import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,chooseTarget,targetScoreDetails,STEP,tick} from '../src/simulation.js';
import {standingsFeatures} from '../src/engine/targeting.js?v=engine-360-r16';
function fixture(hps=[10,10,50]){
 const players=hps.map((hp,i)=>({name:'P'+i,hp,squad:[makeChassis('ranged')]}));
 const b=spawn(players,ARENAS[0],8127,7);
 const [u,a,e]=b.units;
 Object.assign(u,{x:350,y:220});Object.assign(a,{x:300,y:300});
 if(e)Object.assign(e,{x:400,y:300});
 return {b,u,a,e};
}
test('standings experiment adds exactly the intended weight without rewriting player weights',()=>{
 const {b,u,a,e}=fixture(),before=structuredClone(u.chassis.weights);
 const low=targetScoreDetails(b,u,a,[a,e]),high=targetScoreDetails(b,u,e,[a,e]);
 for(const w of [0,.05,.1,.15,.2,.25,.5,1,1.5,2]){
  b.standingsPressureWeight=w;
  const l=targetScoreDetails(b,u,a,[a,e]),h=targetScoreDetails(b,u,e,[a,e]);
  assert.equal(l.standingsPressure,0);assert.equal(h.standingsPressure,w);
  assert.ok(Math.abs(h.total-high.total-w)<1e-9);assert.equal(l.total,low.total);
  assert.deepEqual(u.chassis.weights,before);
 }
});
test('equal standings and last opposing squad are neutral; small gaps damped',()=>{
 const f=fixture([50,50,50]);f.b.standingsPressureWeight=2;
 assert.equal(standingsFeatures(f.b,f.u,f.e).underdog,0);
 const g=fixture([10,10,15]);g.b.standingsPressureWeight=2;
 assert.equal(standingsFeatures(g.b,g.u,g.e).underdog,.25);
 g.a.hp=0;assert.equal(standingsFeatures(g.b,g.u,g.e).underdog,0);
});
test('legacy drafted weight remains additive and taunt remains authoritative',()=>{
 const {b,u,a,e}=fixture();u.chassis.weights.underdog=2;
 const old=targetScoreDetails(b,u,e,[a,e]);b.standingsPressureWeight=1;
 const next=targetScoreDetails(b,u,e,[a,e]);
 assert.equal(next.contributions.underdog,old.contributions.underdog);
 assert.equal(next.standingsPressure,1);
 u.tauntedBy=a.id;u.tauntedUntil=b.time+1;assert.equal(chooseTarget(b,u,[a,e]),a);
});
test('zero explicit weight is identical to default in actual seeded combat',()=>{
 const a=fixture().b,b=fixture().b;b.standingsPressureWeight=0;
 for(let i=0;i<120;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));}
 assert.deepEqual(a.units,b.units);assert.deepEqual(a.damageDealt,b.damageDealt);
});
