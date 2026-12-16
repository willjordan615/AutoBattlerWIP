// Direct score equivalence at deliberately varied distances, terrain,
// forecasts and weights. No reliance on a winning movement direction alone.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeScalingState} from './scalability-benchmark.js';
import {ARENAS,stats} from '../src/simulation.js?v=engine-360-r16';
import * as candidate from '../src/engine/positioning.js?v=engine-360-r16';
const base=process.argv[2];if(!base)throw Error('Provide baseline worktree path');
const original=await import(pathToFileURL(resolve(base,'src/engine/positioning.js')).href);
let checked=0;
for(const n of [12,60,120])for(const seed of [17,71])for(const arena of ARENAS){
 const state=makeScalingState(n,seed);state.arena=arena;
 for(const [i,e] of state.units.entries()){
  e.intent={x:Math.sin(i+seed),y:Math.cos(i*3+seed)};e.focus=state.units[(i+7)%n].id;
  if(i%5===0)e.chassis.weights.safety+=.75;
  if(i%9===0)e.chassis.mods.coordinated=1;
 }
 for(const u of state.units.filter((_,i)=>i%Math.max(1,Math.floor(n/4))===0)){
  const enemies=state.units.filter(e=>e.hp>0&&e.owner!==u.owner),target=enemies[0],st=stats(u);
  const oldRisk=original.encirclementContext(state,u,enemies),newRisk=candidate.encirclementContext(state,u,enemies);
  const oldContext=original.positionScoreContext(state,u,enemies),newContext=candidate.positionScoreContext(state,u,enemies);
  const points=[u,target,...Array.from({length:20},(_,i)=>({x:20+(i*107+seed)%680,y:20+(i*73+seed)%480}))];
  for(const point of points){
   const a=original.encirclementRisk(oldRisk,point),b=candidate.encirclementRisk(newRisk,point);
   assert.equal(b,a,'encirclement mismatch '+JSON.stringify({n,seed,arena:arena.name,id:u.id,x:point.x,y:point.y}));
   assert.equal(candidate.positionScore(state,u,target,point,st,enemies,newRisk,newContext),original.positionScore(state,u,target,point,st,enemies,oldRisk,oldContext),'position mismatch '+JSON.stringify({n,seed,arena:arena.name,id:u.id,x:point.x,y:point.y}));
   checked++;
  }
 }
}
console.log('EXACT_POSITION_SAMPLES '+checked);
