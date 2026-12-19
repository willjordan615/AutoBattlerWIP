import test from 'node:test';
import assert from 'node:assert/strict';
import {createTargetGeometry} from '../src/engine/target-geometry.js?v=engine-360-r16';
import {distance} from '../src/engine/geometry.js?v=engine-360-r16';
test('decision geometry matches exhaustive nearest ally queries',()=>{
 const units=Array.from({length:36},(_,id)=>({id,owner:id%4,x:(id*71)%370,y:(id*43)%290,hp:id%7===0?0:10}));
 units.push({id:36,owner:4,x:30,y:40,hp:10});
 const state={units},facts=createTargetGeometry(state,true),direct=createTargetGeometry(state);
 for(const target of units)for(let owner=0;owner<=5;owner++)for(const excluded of units){
  const list=units.filter(a=>a.hp>0&&a.owner===owner&&a.id!==excluded.id);
  const expected=list.length?Math.min(...list.map(a=>distance(a,target))):250;
  assert.equal(facts.nearestOther(target,owner,excluded.id,250),expected);
  assert.equal(direct.nearestOther(target,owner,excluded.id,250),expected);
 }
 units[1].x=2000;units[2].hp=0;
 const next=createTargetGeometry(state);
 for(const target of units)for(let owner=0;owner<5;owner++){
  const list=units.filter(a=>a.hp>0&&a.owner===owner&&a.id!==target.id);
  assert.equal(next.nearestOther(target,owner,target.id,200),list.length?Math.min(...list.map(a=>distance(a,target))):200);
 }
});
test('nearest facts handle equal distances, duplicate IDs, singletons and excluded actors',()=>{
 const target={id:9,x:0,y:0},units=[{id:1,owner:0,hp:1,x:3,y:4},{id:2,owner:0,hp:1,x:-3,y:-4},{id:1,owner:0,hp:1,x:0,y:0},{id:3,owner:1,hp:1,x:0,y:0}];
 const f=createTargetGeometry({units},true);
 assert.equal(f.nearestOther(target,0,1,200),5);
 assert.equal(f.nearestOther(target,0,2,200),0);
 assert.equal(f.nearestOther(target,1,3,200),200);
});

test('axis pruning retains exact minima for distant, tied and nonfinite candidates',()=>{
 const target={x:0,y:0},units=[{id:0,owner:0,hp:1,x:3,y:4},{id:1,owner:0,hp:1,x:5,y:0},{id:2,owner:0,hp:1,x:1e100,y:1e100},{id:3,owner:0,hp:1,x:0,y:0},{id:4,owner:0,hp:1,x:NaN,y:2}];
 for(const group of [units.slice(0,4),units]){
  const geometry=createTargetGeometry({units:group});
  for(const a of group){
   const expected=Math.min(...group.filter(b=>b.id!==a.id).map(b=>distance(b,target)));
   assert.equal(geometry.nearestOther(target,0,a.id,200),expected);
  }
 }
});

import {maxEncirclementPair,boundMovementScoreContexts,encirclementContext,encirclementRisk,positionScoreContext,positionScore} from '../src/engine/positioning.js?v=engine-360-r16';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';

function exhaustivePairs(rows,allHostile=false){
 let risk=0;
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const a=rows[i],b=rows[j];if(!allHostile&&a.owner===b.owner)continue;
  const separation=Math.max(0,Math.min(1,(.25-a.x*b.x-a.y*b.y)/1.25));
  risk=Math.max(risk,separation*Math.min(a.pressure,b.pressure));
 }
 return risk;
}
test('pressure-ordered maximum is exact for sparse, dense, tied and single-owner inputs',()=>{
 for(const count of [0,2,15,16,36,120])for(let seed=1;seed<=20;seed++){
  const rows=Array.from({length:count},(_,i)=>{
   const angle=(i*73+seed*31)*.11;
   return {owner:seed%5===0?0:i%4,x:Math.cos(angle),y:Math.sin(angle),pressure:seed%3===0?.8:((i*13+seed*7)%101)/100};
  });
  assert.equal(maxEncirclementPair(rows),exhaustivePairs(rows));
  assert.equal(maxEncirclementPair(rows.slice().reverse()),exhaustivePairs(rows.slice().reverse()));
  assert.equal(maxEncirclementPair(rows,[],true),exhaustivePairs(rows,true));
 }
 const rows=Array.from({length:20},(_,i)=>({owner:i%2,x:0,y:1,pressure:.4}));
 rows[5].x=NaN;assert.equal(maxEncirclementPair(rows),NaN);
 const duplicate={owner:0,x:0,y:0,pressure:.9},repeated=Array(48).fill(duplicate);
 assert.equal(maxEncirclementPair(repeated,[],true),exhaustivePairs(repeated,true));
});
test('local movement sweep culls only zero-contribution rows, preserving exact scores',()=>{
 for(const seed of [17,71]){
  const state=makeScalingState(120,seed),u=state.units[0],st=stats(u);
  u.x=100;u.y=100;
  const enemies=state.units.filter(e=>e.owner!==u.owner);
  for(const [i,e] of enemies.entries()){
   e.x=i%3===0?130+i:510+i;e.y=i%3===0?130+i:390;
   e.intent={x:Math.sin(i),y:Math.cos(i)};
  }
  u.chassis.tactics={combatsense:1};
  const target=enemies[0],p=positionScoreContext(state,u,enemies),e=encirclementContext(state,u,enemies);
  const scoped=boundMovementScoreContexts(u,st,32,p,e);
  assert.ok(scoped.position.enemyForecast.length<p.enemyForecast.length);
  for(const dx of [-32,-16,0,16,32])for(const dy of [-32,-16,0,16,32]){
   const point={x:u.x+dx,y:u.y+dy};
   assert.equal(encirclementRisk(scoped.encirclement,point),encirclementRisk(e,point));
   assert.equal(positionScore(state,u,target,point,st,enemies,scoped.encirclement,scoped.position),positionScore(state,u,target,point,st,enemies,e,p));
  }
  assert.equal(boundMovementScoreContexts(u,st,NaN,p,e).position,p);
 }
});

test('prefix risk bounds preserve exact pressure across dense moving and obstructed probes',()=>{
 for(const [seed,count] of [[17,25],[81,36],[159,100],[17,240],[81,240],[159,240]]){
  const state=makeScalingState(count,seed),u=state.units[0];u.x=280;u.y=230;
  const enemies=state.units.filter(e=>e.owner!==u.owner);
  for(const [i,e] of enemies.entries()){
   const a=i*2.39996323+seed;
   e.x=u.x+Math.cos(a)*(25+(i*17)%210);e.y=u.y+Math.sin(a)*(25+(i*17)%210);
   e.intent={x:Math.cos(a+1.7),y:Math.sin(a+1.7)};
  }
  for(const allHostile of [false,true]){
   u.chassis.tactics={combatsense:1};
   const fast=encirclementContext(state,u,enemies),slow={...encirclementContext(state,u,enemies),riskPruning:false};
   fast.allHostile=slow.allHostile=allHostile;
   for(let i=0;i<30;i++){
    const p={x:u.x+Math.cos(i)*i*2,y:u.y+Math.sin(i)*i*2};
    assert.equal(encirclementRisk(fast,p),encirclementRisk(slow,p),'seed '+seed+' point '+i);
   }
  }
 }
});

test('risk pruning falls back for a nonfinite source and retains boundary probes',()=>{
 const state=makeScalingState(240,71),u=state.units[0],enemies=state.units.filter(e=>e.owner!==u.owner);
 u.x=250;u.y=250;
 for(const [i,e] of enemies.entries()){
  const a=i*2.39996323;e.x=u.x+Math.cos(a)*(40+i%90);e.y=u.y+Math.sin(a)*(40+i%90);
 }
 u.chassis.tactics={combatsense:1};
 const fast=encirclementContext(state,u,enemies),slow={...encirclementContext(state,u,enemies),riskPruning:false};
 for(const p of [u,{x:220,y:200},{x:390,y:250},{x:NaN,y:250}])assert.equal(encirclementRisk(fast,p),encirclementRisk(slow,p));
 const invalid={...fast,threats:fast.threats.map((r,i)=>i===50?{...r,future:{x:NaN,y:250}}:r)};
 assert.equal(encirclementRisk(invalid,u),encirclementRisk({...invalid,riskPruning:false},u));
});
