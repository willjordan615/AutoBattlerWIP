import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveTargetGeometry} from '../src/engine/live-target-geometry.js?v=engine-360-r16';
import {distance} from '../src/engine/geometry.js?v=engine-360-r16';

test('live geometry matches exhaustive queries through changes to positions, membership and order',()=>{
 const units=Array.from({length:36},(_,id)=>({id,owner:id%4,x:(id*71)%370,y:(id*43)%290,hp:id%7===0?0:10}));
 const state={units},facts=createLiveTargetGeometry(state);
 const check=()=>{
  facts.refresh();
  for(let owner=0;owner<=5;owner++){
   const team=state.units.filter(a=>a.hp>0&&a.owner===owner);
   assert.deepEqual(facts.team(owner),team);
   for(const target of state.units)for(const excluded of [target,...team]){
    const list=team.filter(a=>a.id!==excluded.id);
    const expected=list.length?Math.min(...list.map(a=>distance(a,target))):250;
    assert.equal(facts.nearestOther(target,owner,excluded.id,250),expected);
   }
  }
 };
 check();check();units[1].x=2000;units[2].hp=0;check();
 units[3].owner=5;units[0].hp=1;units[4].id=units[8].id;check();
 units.push({id:100,owner:2,hp:1,x:12,y:34});units.reverse();check();
 units.splice(0,4);check();units[5].x=NaN;check();
 units[5].x=8;check();
});
test('nearest two cache handles ties, singletons and unrelated target movement',()=>{
 const state={units:[{id:1,owner:0,hp:1,x:3,y:4},{id:2,owner:0,hp:1,x:-3,y:-4},{id:3,owner:1,hp:1,x:0,y:0}]};
 const f=createLiveTargetGeometry(state),target={x:0,y:0};
 f.refresh();assert.equal(f.nearestOther(target,0,1,200),5);
 assert.equal(f.nearestOther(target,0,2,200),5);
 assert.equal(f.nearestOther(target,1,3,200),200);
 target.x=3;target.y=4;
 assert.equal(f.nearestOther(target,0,2,200),0);
 state.units[0].hp=0;f.refresh();assert.equal(f.nearestOther(target,0,2,200),200);
});

test('singleton fast path survives motion, eligibility, summons and return to singleton ownership',()=>{
 const units=Array.from({length:100},(_,id)=>({id,owner:id,x:id*3,y:id*7,hp:10}));
 const state={units},facts=createLiveTargetGeometry(state),target={x:0,y:0};
 const check=()=>{
  facts.refresh();
  for(const u of units){
   const team=units.filter(a=>a.hp>0&&a.owner===u.owner);
   assert.deepEqual(facts.team(u.owner),team);
   for(const excluded of [u,{id:-1}]){
    const others=team.filter(a=>a.id!==excluded.id);
    assert.equal(facts.nearestOther(target,u.owner,excluded.id,200),others.length?Math.min(...others.map(a=>distance(a,target))):200);
   }
  }
 };
 check();units[2].x+=500;units[1].id=800;check();
 units[0].hp=0;check();units[0].hp=1;check();
 units.push({id:1000,owner:3,x:0,y:0,hp:10});check();
 units.at(-1).owner=1000;check();units.reverse();check();
});
