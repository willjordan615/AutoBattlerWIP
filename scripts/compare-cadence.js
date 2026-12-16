// Compare identical headless populations/seeds; experimental fingerprints
// may legitimately differ, so the separate quality audit evaluates outcomes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const variants=[[3,1],[1,2],[1,3],[3,2],[3,3]];
const read=(seed,t,m)=>fs.readFileSync('scalability-artifacts/cadence-'+seed+'-'+t+'-'+m+'.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(r=>r.kind==='scalability-case');
for(const seed of [17,71]){
 const base=read(seed,1,1);assert.equal(base.length,3);
 for(const [t,m] of variants){
  const cases=read(seed,t,m);assert.equal(cases.length,3);
  for(let i=0;i<base.length;i++){
   const x=base[i],y=cases[i];assert.equal(x.count,y.count);assert.equal(y.targetTicks,t);assert.equal(y.movementTicks,m);
   assert.equal(x.termination,'complete');assert.equal(y.termination,'complete');assert.equal(x.samplesCompleted,y.samplesCompleted);assert.equal(x.warmupCompleted,y.warmupCompleted);
   if(t>1)assert.ok(y.decisionCadenceCounts?.retained>0);
   if(m>1)assert.ok(y.movementCadenceCounts?.retained>0);
   console.log('CADENCE_COMPARE '+JSON.stringify({seed,count:x.count,targetTicks:t,movementTicks:m,baseMs:x.meanMs,candidateMs:y.meanMs,speedup:x.meanMs/y.meanMs,baseP95:x.p95Ms,candidateP95:y.p95Ms,targetCounts:y.decisionCadenceCounts,moveCounts:y.movementCadenceCounts,fingerprintEqual:x.fingerprint===y.fingerprint}));
  }
 }
}
