import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrderedProximity,createEnvelopeQuery} from '../src/engine/spatial-perception.js?v=engine-360-r16';
import {createPerceptionIndex,createLivePerceptionIndex,perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';
import {positionScoreContext,positionScore,encirclementContext,encirclementRisk,boundMovementScoreContexts} from '../src/engine/positioning.js?v=engine-360-r16';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {ARENAS} from '../src/engine/config.js?v=engine-360-r16';

test('ordered broad phase preserves inclusive boundary candidates and safe fallback',()=>{
 const points=Array.from({length:60},(_,i)=>({x:(i%10)*200-200,y:Math.floor(i/10)*200-200}));
 const index=createOrderedProximity(points);
 for(const p of points)for(const r of [0,65,200,400,Infinity]){
  const found=index.indices(p,r);
  const expected=points.flatMap((q,i)=>Math.hypot(q.x-p.x,q.y-p.y)<=r?[i]:[]);
  assert.deepEqual(found,[...new Set(found)].sort((a,b)=>a-b));
  assert.ok(expected.every(i=>found.includes(i)));
 }
 assert.equal(createOrderedProximity([{x:NaN,y:0},...points]),null);
});
test('indexed perception matches exhaustive direct and one-hop visibility after mutations',()=>{
 for(const arena of ARENAS)for(const teamwork of [true,false]){
  const state=makeScalingState(120,17);state.arena=arena;state.exploration={awarenessDistance:135};state.terrainTeamwork=teamwork;
  for(const [i,u] of state.units.entries()){
   u.x=(i*137)%1800;u.y=(i*89)%1400;
   if(i%11===0)u.hp=0;if(i%13===0)u.stasisUntil=state.time+2;
   if(i%7===0)u.awarenessDistance=320;
  }
  const index=createPerceptionIndex(state);assert.ok(index);
  const live=createLivePerceptionIndex(state,index);assert.ok(live);
  for(const u of state.units)assert.deepEqual(perceivedOpponents(state,u,index),perceivedOpponents(state,u,null));
  const u=state.units[1],e=state.units.find(a=>a.owner!==u.owner&&a.hp>0);
  e.x=u.x+1;e.y=u.y;e.stasisUntil=0;
  assert.deepEqual(perceivedOpponents(state,u,live.refresh()),perceivedOpponents(state,u,null));
  e.hp=0;assert.deepEqual(perceivedOpponents(state,u),perceivedOpponents(state,u,null));
 }
});
test('ally reports are not transitive and FFA retains global opponent eligibility',()=>{
 const units=Array.from({length:50},(_,i)=>({id:i,owner:i===3?1:0,hp:1,x:10000+i*1000,y:0}));
 Object.assign(units[0],{x:100,y:100});Object.assign(units[1],{x:240,y:100});
 Object.assign(units[2],{x:380,y:100});Object.assign(units[3],{x:490,y:100});
 const s={units,arena:{obstacles:[]},time:0,exploration:{awarenessDistance:120}};
 assert.deepEqual(perceivedOpponents(s,units[0],createPerceptionIndex(s)),[]);
 units[3].x=345;assert.deepEqual(perceivedOpponents(s,units[0],createPerceptionIndex(s)),[units[3]]);
 units[3].x=490;delete s.exploration;assert.deepEqual(perceivedOpponents(s,units[0],createPerceptionIndex(s)),[units[3]]);
});
test('dual endpoint envelopes preserve ordered union, including forecast-only rows',()=>{
 const rows=Array.from({length:80},(_,i)=>({e:{x:i*200,y:0},future:{x:i*200+100,y:100},reach:40+i%4*10}));
 const query=createEnvelopeQuery(rows,r=>r.reach);assert.ok(query);
 for(const point of [{x:100,y:100},{x:900,y:50},{x:6000,y:0},{x:NaN,y:0}]){
  const found=query(point);
  assert.deepEqual(found,rows.filter(r=>found.includes(r)));
  for(const row of rows)if([row.e,row.future].some(p=>Math.abs(p.x-point.x)<=row.reach&&Math.abs(p.y-point.y)<=row.reach))assert.ok(found.includes(row));
 }
 assert.equal(createEnvelopeQuery(rows.slice(0,12),r=>r.reach),null);
});
test('indexed wide-world forecasts retain exact tactical scores',()=>{
 const s=makeScalingState(120,71),u=s.units[0],st=stats(u);
 u.chassis.tactics={combatsense:1};
 for(const [i,e] of s.units.entries()){e.x=100+(i%15)*200;e.y=100+Math.floor(i/15)*180;e.intent={x:0,y:0};}
 const enemies=s.units.filter(e=>e.owner!==u.owner),target=enemies[0];
 const position=positionScoreContext(s,u,enemies),risk=encirclementContext(s,u,enemies);
 const scoped=boundMovementScoreContexts(u,st,4000,position,risk);
 assert.ok(scoped.position.enemyQuery);
 for(const p of [u,target,{x:650,y:600},{x:1400,y:900}]){
  assert.equal(encirclementRisk(scoped.encirclement,p),encirclementRisk(risk,p));
  assert.equal(positionScore(s,u,target,p,st,enemies,scoped.encirclement,scoped.position),positionScore(s,u,target,p,st,enemies,risk,position));
 }
});

test('live spatial view handles arbitrary displacement, membership and eligibility mutations',()=>{
 const state={units:Array.from({length:120},(_,i)=>({id:i,owner:i%4,hp:100,x:(i%12)*150,y:Math.floor(i/12)*150})),time:0,arena:{obstacles:[]},exploration:{awarenessDistance:180}};
 const u=state.units[0],v=state.units[119],live=createLivePerceptionIndex(state);
 assert.ok(live);const initial=live.refresh();assert.ok(initial);
 const verify=()=>{const index=live.refresh();for(const a of state.units)assert.deepEqual(perceivedOpponents(state,a,index),perceivedOpponents(state,a,null));};
 verify();
 v.x=u.x+10;v.y=u.y+10;assert.equal(live.refresh(),initial);verify();
 v.owner=u.owner;verify();v.owner=3;v.stasisUntil=2;verify();v.stasisUntil=0;v.hp=0;verify();
 state.units.push({id:120,owner:3,hp:100,x:15,y:15});verify();
 state.units.reverse();verify();state.units.splice(10,1);verify();
 state.units[8].x=NaN;assert.equal(live.refresh(),null);verify();
});
test('crowded and small populations bypass indexing',()=>{
 for(const n of [12,120]){
  const state={units:Array.from({length:n},(_,i)=>({x:(i%12)*25,y:Math.floor(i/12)*25})),exploration:{}};
  assert.equal(createPerceptionIndex(state),null);assert.equal(createLivePerceptionIndex(state),null);
 }
});
