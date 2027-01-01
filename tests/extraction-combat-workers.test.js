import assert from 'node:assert/strict';
import test from 'node:test';
import {attackLine,withAttackLines} from '../src/engine/geometry.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {lineFrame,linePool} from '../scripts/capacity/line-pool.js';
import {fight} from '../scripts/capacity/combat-fixture.js';

test('attack previews only apply to unchanged live geometry and restore on throw',()=>{
 const w=fight(),[a,b]=w.state.units,st=stats(a);
 const m={workerHits:0,bypass:0},frame=lineFrame(w,m);
 const original=attackLine(a,b,w.arena,st);
 // Deliberately inverted sentinel distinguishes cache reads from fresh tests.
 Atomics.store(frame.table,2,original?-1:1);
 assert.throws(()=>withAttackLines(frame.lookup,()=>{
  assert.equal(attackLine(a,b,w.arena,st),!original);
  attackLine(a,b,w.arena,st,2);
  attackLine(a,b,w.arena,{...st,area:2});
  attackLine({...a},b,w.arena,st);
  attackLine(a,b,{...w.arena},st);
  b.x++;
  attackLine(a,b,w.arena,st);
  b.x--;
  assert.equal(m.bypass,5);
  assert.equal(m.workerHits,1);
  throw Error('stop preview');
 }),/stop preview/);
 assert.equal(attackLine(a,b,w.arena,st),original);
});

test('worker rows match ordered attack rays and reject a different map',async()=>{
 const w=fight(),pool=await linePool(w.epoch,2);
 const units=w.state.units;
 const rays=()=>units.map(a=>units.map(b=>attackLine(a,b,w.arena,stats(a))));
 const expected=rays();
 try{
  await assert.rejects(pool.step({...w,epoch:129},rays),/Invalid/);
  await pool.step(w,()=>{
   assert.deepEqual(rays(),expected);
   assert.deepEqual(rays(),expected);
  });
  assert.ok(pool.metrics.localHits+pool.metrics.workerHits>=units.length**2);
 }finally{await pool.close();}
 await assert.rejects(pool.step(w,rays),/Invalid/);
});
