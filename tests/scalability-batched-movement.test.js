import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
import {buildHeadingPlans,PLAN_STRIDE} from '../scripts/batched-movement-kernel.js';
import {validateHeadingPlan} from '../scripts/batched-movement-pool.js';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';

test('batched heading proposals are ordered, bounded and partition independent',()=>{
 const state=makeScalingState(120,17);
 for(const u of state.units)u.focus=state.units.find(e=>e.owner!==u.owner).id;
 const n=state.units.length,eligible=new Uint8Array(n).fill(1);
 const serial=new Float64Array(n*PLAN_STRIDE),partitioned=new Float64Array(serial.length);
 buildHeadingPlans(state,eligible,serial);
 for(let i=0;i<4;i++)buildHeadingPlans(state,eligible,partitioned,Math.floor(n*i/4),Math.floor(n*(i+1)/4));
 assert.deepEqual(partitioned,serial);
 let usable=0;
 for(let i=0;i<n;i++){
  const mask=serial[i*PLAN_STRIDE];
  if(!mask)continue;
  usable++;
  assert.equal(mask&1,1);
  assert.ok(mask<(1<<17));
  assert.equal(mask.toString(2).replaceAll('0','').length,5);
 }
 assert.ok(usable>0);
 eligible.fill(0);buildHeadingPlans(state,eligible,serial);
 for(let i=0;i<n;i++)assert.equal(serial[i*PLAN_STRIDE],0);
});
test('live guards reject invalid, stale and emergency plans',()=>{
 const state=makeScalingState(120,17),u=state.units[0],target=state.units.find(e=>e.owner!==u.owner),st=stats(u);
 const row=[31,target.id,u.x,u.y,target.x,target.y,st.speed,.2,u.owner,target.owner];
 const args={state,u,target,st,exposed:false,recovering:false,frustration:0,terrainBlocked:false,currentRisk:.2};
 assert.equal(validateHeadingPlan(row,args),null);
 assert.equal(validateHeadingPlan([0,...row.slice(1)],args),'missing');
 assert.equal(validateHeadingPlan(row,{...args,exposed:true}),'urgent');
 assert.equal(validateHeadingPlan(row,{...args,recovering:true}),'urgent');
 assert.equal(validateHeadingPlan(row,{...args,frustration:.65}),'urgent');
 assert.equal(validateHeadingPlan(row,{...args,terrainBlocked:true}),'urgent');
 assert.equal(validateHeadingPlan(row,{...args,target:{...target,id:target.id+1000}}),'changed');
 assert.equal(validateHeadingPlan(row,{...args,st:{...st,speed:st.speed+1}}),'changed');
 assert.equal(validateHeadingPlan(row,{...args,u:{...u,x:u.x+3}}),'drift');
 assert.equal(validateHeadingPlan(row,{...args,target:{...target,y:target.y+9}}),'drift');
 assert.equal(validateHeadingPlan(row,{...args,currentRisk:.4}),'drift');
 assert.equal(validateHeadingPlan(row,{...args,state:{...state,zones:[{}]}}),'urgent');
});
