// Exploratory matched competitive trials, not a promotion gate by themselves.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {makeScalingState,fingerprint} from './scalability-benchmark.js';
import {tick,STEP} from '../src/simulation.js?v=engine-360-r16';
const cases=[];
function trial(seed,owner,targetTicks,modules){
 const state=makeScalingState(12,seed);
 if(modules)for(const u of state.units){
  // Symmetric drafted preferences and activated mechanics.
  u.chassis.weights.safety+=.5;u.chassis.weights.kill+=.5;
  const key=u.type==='rogue'?'dodge':u.type==='ranged'?'piercing':'knockback';
  u.chassis.mods[key]=1;if(key==='dodge')u.chassis.passives.push(key);
 }
 if(targetTicks>1)state.decisionCadence={targetTicks,owners:[owner]};
 const initial=state.units.filter(u=>u.owner===owner).reduce((n,u)=>n+u.maxHp,0);
 const start=performance.now();let outcome=null,steps=0;
 while(steps<900&&outcome===null){outcome=tick(state,STEP);steps++;}
 assert.ok(state.units.every(u=>[u.x,u.y,u.hp].every(Number.isFinite)));
 const team=state.units.filter(u=>u.owner===owner);
 const row={seed,owner,targetTicks,modules,steps,wallMs:performance.now()-start,teamHp:team.reduce((n,u)=>n+Math.max(0,u.hp),0)/initial,
  attacks:team.reduce((n,u)=>n+(u.combatStats?.attacks||0),0),damage:team.reduce((n,u)=>n+(u.combatStats?.damage||0),0),survivors:team.filter(u=>u.hp>0).length,outcome,counts:state.decisionCadenceCounts??null,fingerprint:fingerprint(state)};
 console.log('CADENCE_TRIAL '+JSON.stringify(row));return row;
}
for(const seed of [17,71])for(const owner of [0,2]){
 const modules=seed===71,base=trial(seed,owner,1,modules),candidate=trial(seed,owner,6,modules);
 cases.push({seed,owner,hpDelta:candidate.teamHp-base.teamHp,attackDelta:candidate.attacks-base.attacks,damageDelta:candidate.damage-base.damage,survivorDelta:candidate.survivors-base.survivors});
}
console.log('CADENCE_MATCHED '+JSON.stringify(cases));
