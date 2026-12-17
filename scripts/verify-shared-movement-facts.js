// Direct comparison of complete threat assessment and supplied score facts.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeScalingState} from './scalability-benchmark.js';
import {ARENAS,stats} from '../src/simulation.js?v=engine-360-r16';
import {distance} from '../src/engine/geometry.js?v=engine-360-r16';
import {tacticalAssessment} from '../src/engine/utility-threat-assessment.js?v=engine-360-r16';
import * as pos from '../src/engine/positioning.js?v=engine-360-r16';
const base=process.argv[2];if(!base)throw Error('Provide baseline worktree');
const old=await import(pathToFileURL(resolve(base,'src/engine/utility-threat-assessment.js')).href);
const oldPos=await import(pathToFileURL(resolve(base,'src/engine/positioning.js')).href);
let checked=0,scores=0;
for(const count of [12,60,120])for(const seed of [17,71])for(const arena of ARENAS){
 const s=makeScalingState(count,seed);s.arena=arena;
 for(const [i,e] of s.units.entries()){
  e.focus=s.units[(i+7)%count].id;e.intent=i%3===0?{x:0,y:0}:{x:Math.cos(i),y:Math.sin(i)};
  if(i%4===0)e.attack={phase:'windup',locked:true,direction:i*.17};
  if(i%9===0)e.chassis.mods.coordinated=1;
 }
 for(const u of s.units.filter((_,i)=>i%Math.max(1,Math.floor(count/6))===0)){
  const enemies=s.units.filter(e=>e.owner!==u.owner),t=enemies[0],st=stats(u);
  assert.deepEqual(tacticalAssessment(s,u,t,st,enemies),old.tacticalAssessment(s,u,t,st,enemies));
  checked++;
  const oldRisk=oldPos.encirclementContext(s,u,enemies),oldCtx=oldPos.positionScoreContext(s,u,enemies);
  const risk=pos.encirclementContext(s,u,enemies),ctx=pos.positionScoreContext(s,u,enemies);
  for(const p of [u,t,{x:u.x+3,y:u.y-4},{x:u.x+30,y:u.y+40}]){
   assert.equal(pos.encirclementRisk(risk,p),oldPos.encirclementRisk(oldRisk,p));
   assert.equal(pos.positionScore(s,u,t,p,st,enemies,risk,ctx,distance(p,t),distance(u,t),pos.encirclementRisk(risk,p)),oldPos.positionScore(s,u,t,p,st,enemies,oldRisk,oldCtx));
   scores++;
  }
 }
}
console.log('SHARED_FACTS_MATCHED '+JSON.stringify({threatAssessments:checked,positionScores:scores,exact:true}));
