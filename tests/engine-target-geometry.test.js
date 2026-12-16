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
