import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,spawn,makeChassis,stats,tick,chooseTarget,targetScoreDetails,positionScore} from '../src/simulation.js';
import {equip} from '../scripts/final-audit-builds.js';
import {hasReasoning,reasoningWeights,reasoningMask,REASONING_CAPABILITIES} from '../src/engine/reasoning-capabilities.js?v=engine-360-r16';
import {opportunitiesEnabled} from '../src/engine/opportunity-recognition.js?v=engine-360-r16';
import {groundCastProposal} from '../src/engine/ground-cast.js?v=engine-360-r16';
function fixture(){
 const players=[{name:'A',hp:50,squad:[makeChassis('ranged'),makeChassis('rogue'),makeChassis('bruiser')]},{name:'B',hp:50,squad:[makeChassis('bruiser')]},{name:'C',hp:50,squad:[makeChassis('rogue')]}];
 equip(players,0,0,'hazardous');
 const b=spawn(players,ARENAS[0],9123,7);
 b.arena={name:'Fantasy arena test',obstacles:[],terrain:[],navigationMode:'exact'};
 const [u,a,c,e,f]=b.units;
 Object.assign(u,{x:100,y:200,cd:0});Object.assign(a,{x:70,y:420});Object.assign(c,{x:130,y:420});
 Object.assign(e,{x:180,y:200});Object.assign(f,{x:250,y:200,hp:1});
 b.reasoningPolicy='capability-shared';
 return {players,b,u,a,c,e,f};
}
test('all gates have at least one single-Tactic alternative and are live, same-owner only',()=>{
 for(const [key,choices] of Object.entries(REASONING_CAPABILITIES))for(const tactic of choices){
  const {b,u,a,c,e}=fixture();assert.equal(hasReasoning(b,u,key),false);
  e.chassis.tactics={[tactic]:1};assert.equal(hasReasoning(b,u,key),false);
  a.chassis.tactics={[tactic]:1};assert.equal(hasReasoning(b,u,key),true);
  c.chassis.tactics={[tactic]:1};a.hp=0;assert.equal(hasReasoning(b,u,key),true);
  c.hp=0;assert.equal(hasReasoning(b,u,key),false);
  u.chassis.tactics={[tactic]:1};assert.equal(hasReasoning(b,u,key),true);
 }
});
test('shared gate does not mutate chassis or copy weight deltas',()=>{
 const {b,u,a}=fixture(),initial=structuredClone(u.chassis),s=stats(u);
 a.chassis.tactics={vanguard:2};a.chassis.weights.protection+=2.2;
 const w=reasoningWeights(b,u,reasoningMask(b,u));assert.equal(w.protection,u.chassis.weights.protection);
 assert.deepEqual(u.chassis,initial);assert.deepEqual(stats(u),s);
 b.reasoningPolicy='capability-personal';assert.equal(hasReasoning(b,u,'allyAssessment'),false);
});
test('undrafted target scoring is nearest accessible, taunt and actual drafted deltas persist',()=>{
 const {b,u,e,f}=fixture();b.moduleTelemetry={};assert.equal(chooseTarget(b,u,[e,f]),e);
 assert.ok(b.moduleTelemetry[u.id].reasoning.simpleTarget>0);
 assert.ok(Number.isFinite(positionScore(b,u,e,u,stats(u),[e,f])));
 assert.ok(b.moduleTelemetry[u.id].reasoning.simplePosition>0);
 u.tauntedBy=f.id;u.tauntedUntil=1;assert.equal(chooseTarget(b,u,[e,f]),f);
 u.chassis.weights.kill+=2;assert.equal(reasoningWeights(b,u,reasoningMask(b,u)).kill,2);
});
test('only relevant living capability unlocks advanced recognition and Hazardous',()=>{
 const {b,u,a,e,f}=fixture();b.arena.obstacles=[{x:208,y:185,w:20,h:30}];Object.assign(f,{x:250,y:212,hp:1.5});Object.assign(e,{x:145,y:310});
 a.chassis.tactics={vanguard:1};assert.equal(opportunitiesEnabled(b,u,'target'),false);assert.equal(groundCastProposal(b,u,stats(u),[e,f]),null);
 a.chassis.tactics={combatsense:1};assert.equal(opportunitiesEnabled(b,u,'target'),true);assert.ok(groundCastProposal(b,u,stats(u),[e,f])?.finishing);
 a.hp=0;assert.equal(opportunitiesEnabled(b,u,'target'),false);assert.equal(groundCastProposal(b,u,stats(u),[e,f]),null);
});
test('candidate is deterministic and finite; legacy remains default',()=>{
 for(const policy of ['legacy','capability-personal','capability-shared']){
  const a=fixture().b,b=fixture().b;a.reasoningPolicy=policy;b.reasoningPolicy=policy;
  for(let i=0;i<150;i++){assert.deepEqual(tick(a,STEP),tick(b,STEP));}
  assert.deepEqual(a.units,b.units);assert.ok(a.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.y)&&Number.isFinite(u.hp)));
 }
});
