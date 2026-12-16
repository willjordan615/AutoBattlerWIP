// Compare exact public score breakdowns, lean selection scores, visibility,
// and route choices against the immutable baseline checkout.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeScalingState} from './scalability-benchmark.js';
import {ARENAS,stats} from '../src/simulation.js?v=engine-360-r16';
import {targetScoreDetails} from '../src/engine/targeting.js?v=engine-360-r16';
import {segmentRect} from '../src/engine/geometry.js?v=engine-360-r16';
import {navigationPath,navigationCost} from '../src/engine/navigation.js?v=engine-360-r16';
const base=process.argv[2];if(!base)throw Error('Provide baseline worktree path');
const load=path=>import(pathToFileURL(resolve(base,'src/engine',path)).href);
const oldTarget=await load('targeting.js'),oldGeometry=await load('geometry.js'),oldNav=await load('navigation.js');
let scores=0,segments=0,routes=0;
for(const n of [12,60,120])for(const seed of [17,71])for(const arena of ARENAS){
 const state=makeScalingState(n,seed);state.arena=arena;
 state.players.forEach((p,i)=>{p.hp=20+i*17;});
 for(const [i,e] of state.units.entries()){
  e.intent={x:Math.sin(i+seed),y:Math.cos(i*3+seed)};e.focus=state.units[(i+7)%n].id;
  if(i%5===0)e.chassis.weights.safety+=.75;
  if(i%9===0)e.chassis.mods.coordinated=1;
  e.chassis.weights.matchElimination=.4;e.chassis.weights.roundElimination=.7;e.chassis.weights.underdog=.2;
  e.chassis.tactics={opener:1,persistence:1,adaptability:1};
  e.hp*=.3+(i%7)*.1;e.cd=(i%5)*.1;
 }
 for(const u of state.units.filter((_,i)=>i%Math.max(1,Math.floor(n/4))===0)){
  const enemies=state.units.filter(e=>e.hp>0&&e.owner!==u.owner);
  for(const e of enemies){
   const expected=oldTarget.targetScoreDetails(state,u,e,enemies);
   const actual=targetScoreDetails(state,u,e,enemies);
   assert.deepEqual(actual,expected,'target detail mismatch '+JSON.stringify({n,seed,arena:arena.name,u:u.id,e:e.id}));
   assert.deepEqual(targetScoreDetails(state,u,e,enemies,undefined,false),{total:expected.total,baseTotal:expected.baseTotal,viabilityPenalty:expected.viabilityPenalty});
   scores++;
  }
 }
}
const obstacles=[{x:278,y:172,w:40,h:85},{x:400,y:180,w:80,h:80,shape:'circle'},{x:0,y:0,w:20,h:20}];
for(const o of obstacles)for(const pad of [0,3,15,-2])for(let i=0;i<100;i++){
 const a={x:(i*71)%720,y:(i*43)%520},b={x:(i*109)%720,y:(i*83)%520};
 assert.equal(segmentRect(a,b,o,pad),oldGeometry.segmentRect(a,b,o,pad));segments++;
}
const tagged={name:'Weighted terrain',obstacles:[{x:300,y:110,w:40,h:280}],navigationMode:'exact',terrain:[{x:130,y:150,w:90,h:120,tags:['slow']},{x:440,y:250,w:70,h:100,tags:['damage']}]};
for(const arena of [...ARENAS,tagged])for(const radius of [11,15,18])for(const weight of [0,1,2,5,8,2])for(let i=0;i<12;i++){
 const a={x:50+(i*79)%620,y:50+(i*43)%420},b={x:50+(i*107+290)%620,y:50+(i*73+200)%420};
 const options={damageWeight:weight,viaPenalty:i%3};
 const expected=oldNav.navigationPath(a,b,arena,radius,options);
 const actual=navigationPath(a,b,arena,radius,options);
 assert.deepEqual(actual,expected,'route mismatch '+JSON.stringify({arena:arena.name,radius,weight,i}));
 if(actual)assert.equal(navigationCost(a,actual,arena,options),oldNav.navigationCost(a,expected,arena,options));
 routes++;
}
// Existing mutable diagnostic layouts must invalidate their static graphs.
tagged.obstacles[0].x+=70;
for(const radius of [11,15,18]){
 const a={x:80,y:250},b={x:620,y:250};
 assert.deepEqual(navigationPath(a,b,tagged,radius),oldNav.navigationPath(a,b,tagged,radius));routes++;
}
console.log('EXACT_BATCH_SAMPLES '+JSON.stringify({scores,segments,routes}));
