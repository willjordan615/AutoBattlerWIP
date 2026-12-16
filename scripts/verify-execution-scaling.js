// Compare exact simulation state against the verified Balanced base.
import fs from 'node:fs';import assert from 'node:assert/strict';
const read=(label,seed)=>fs.readFileSync('scalability-artifacts/'+label+'-'+seed+'.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(r=>r.kind==='scalability-case');
for(const seed of [17,71]){
 const old=read('old',seed),current=read('current',seed);
 assert.deepEqual(old.map(r=>r.count),[12,36,60,120,240]);assert.deepEqual(current.map(r=>r.count),old.map(r=>r.count));
 for(let i=0;i<old.length;i++){
  const a=old[i],b=current[i];
  for(const r of [a,b]){assert.equal(r.termination,'complete');assert.equal(r.samplesCompleted,30);assert.equal(r.warmupCompleted,5);}
  assert.equal(a.fingerprint,b.fingerprint);for(const field of ['workloadCounts','decisionCadenceCounts','movementCadenceCounts'])assert.deepEqual(a[field],b[field]);
  console.log('EXECUTION_MATCHED '+JSON.stringify({seed,count:b.count,baselineMs:a.meanMs,currentMs:b.meanMs,baselineP95:a.p95Ms,currentP95:b.p95Ms,exact:true}));
 }
}
