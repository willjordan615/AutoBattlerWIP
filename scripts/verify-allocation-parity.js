// Direct equality tests for allocation-only optimizations.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeScalingState} from './scalability-benchmark.js';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {shortlistTargets,workloadPolicy} from '../src/engine/workload-policy.js?v=engine-360-r16';
import {encirclementContext,encirclementRisk,maxEncirclementPair} from '../src/engine/positioning.js?v=engine-360-r16';
import {createEnvelopeQuery,createOrderedProximity} from '../src/engine/spatial-perception.js?v=engine-360-r16';
const base=process.argv[2];if(!base)throw Error('Provide baseline worktree');
const load=name=>import(pathToFileURL(resolve(base,'src/engine',name)).href);
const old=await load('workload-policy.js'),oldPos=await load('positioning.js');
let shortlists=0,risks=0;
for(const count of [12,36,60,120,240])for(const seed of [17,71]){
 const s=makeScalingState(count,seed);
 for(const [i,e] of s.units.entries()){
  e.focus=s.units[(i+7)%count].id;e.intent={x:Math.cos(i),y:Math.sin(i)};
  e.hp=e.maxHp*(i%5+1)/5;
 }
 for(const u of s.units.slice(0,4)){
  const enemies=s.units.filter(e=>e.owner!==u.owner),allies=s.units.filter(e=>e!==u&&e.owner===u.owner);
  const context={st:stats(u),allies,allyIds:new Set(allies.map(a=>a.id)),allyFocus:new Set(allies.map(a=>a.focus)),statsFor:stats,standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0})};
  for(const mode of ['balanced','conservative','aggressive','dense','denseFast']){
   s.workloadPolicy={mode};
   const policy=workloadPolicy(s,u);
   for(const list of [enemies,enemies.slice().reverse(),[...enemies,...enemies.slice(0,2)]]){
    const expected=old.shortlistTargets(s,u,list,context,policy);
    const actual=shortlistTargets(s,u,list,context,policy);
    assert.equal(actual.length,expected.length);
    actual.forEach((e,i)=>assert.equal(e,expected[i]));
    shortlists++;
   }
  }
  u.chassis.weights.safety=1;
  const a=encirclementContext(s,u,enemies),b=oldPos.encirclementContext(s,u,enemies);
  const points=[u,{x:u.x+22,y:u.y+13},{x:0,y:0},{x:NaN,y:0},{x:u.x-30,y:u.y+60},u];
  for(let k=0;k<3;k++)for(const p of points){
   assert.equal(encirclementRisk(a,p),oldPos.encirclementRisk(b,p));risks++;
  }
 }
}
const rows=Array.from({length:80},(_,i)=>({e:{x:i*200,y:0},future:{x:i*200+100,y:100},reach:40+i%4*10}));
const query=createEnvelopeQuery(rows,r=>r.reach);assert.ok(query);
const saved=query({x:100,y:100}),snapshot=saved.slice();
query({x:900,y:50});query({x:NaN,y:0});assert.deepEqual(saved,snapshot);
const index=createOrderedProximity(rows.map(r=>r.e)),scratch=[];
const first=index.indices({x:0,y:0},20,scratch);assert.equal(first,scratch);
const independent=index.indices({x:0,y:0},20);
index.indices({x:6000,y:0},20,scratch);assert.deepEqual(independent,[0]);
const pairRows=Array.from({length:40},(_,i)=>({owner:i%4,x:Math.cos(i),y:Math.sin(i),pressure:(i%7)/7}));
const original=structuredClone(pairRows),sortScratch=[];
assert.equal(maxEncirclementPair(pairRows,sortScratch),oldPos.maxEncirclementPair(pairRows));
assert.deepEqual(pairRows,original);
console.log('ALLOCATION_PARITY '+JSON.stringify({shortlists,risks,independentBuffers:true,exact:true}));
