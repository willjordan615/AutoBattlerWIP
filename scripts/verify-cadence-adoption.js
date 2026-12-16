// Both intentionally selected policies must match their verified predecessor.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=(label,seed)=>fs.readFileSync('scalability-artifacts/'+label+'-'+seed+'.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(r=>r.kind==='scalability-case');
for(const seed of [17,71]){
 const experiment=read('experiment',seed),adopted=read('default',seed),old=read('old-control',seed),control=read('control',seed);
 for(const cases of [experiment,adopted,old,control])assert.deepEqual(cases.map(r=>r.count),[12,60,120]);
 for(let i=0;i<3;i++){
  const x=experiment[i],y=adopted[i],a=old[i],b=control[i];
  for(const c of [x,y,a,b]){
   assert.equal(c.termination,'complete');assert.equal(c.samplesCompleted,30);assert.equal(c.warmupCompleted,5);
  }
  for(const c of [x,y]){
   assert.equal(c.targetTicks,3);assert.equal(c.movementTicks,3);
   assert.ok(c.decisionCadenceCounts?.retained>0&&c.movementCadenceCounts?.retained>0);
  }
  for(const c of [a,b]){
   assert.equal(c.targetTicks,1);assert.equal(c.movementTicks,1);
   assert.equal(c.decisionCadenceCounts,null);assert.equal(c.movementCadenceCounts,null);
  }
  assert.equal(x.fingerprint,y.fingerprint,'default must match verified 10/10 experiment');
  assert.equal(a.fingerprint,b.fingerprint,'explicit 30/30 control must preserve historical outcome');
  assert.deepEqual(x.decisionCadenceCounts,y.decisionCadenceCounts);
  assert.deepEqual(x.movementCadenceCounts,y.movementCadenceCounts);
  console.log('CADENCE_ADOPTED '+JSON.stringify({seed,count:y.count,defaultMs:y.meanMs,controlMs:b.meanMs,defaultP95:y.p95Ms,controlP95:b.p95Ms,speedup:b.meanMs/y.meanMs,defaultExact:true,controlExact:true}));
 }
}
