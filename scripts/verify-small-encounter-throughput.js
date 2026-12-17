// Repeat the small encounter comparisons in alternating order on one runner.
// Avoid adopting a regression based on a single short timing sample.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runScalingCase as candidate} from './scalability-benchmark.js';
const base=process.argv[2];if(!base)throw Error('Provide baseline worktree');
const {runScalingCase:baseline}=await import(pathToFileURL(resolve(base,'scripts/scalability-benchmark.js')).href);
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
for(const count of [12,36,60]){
 const pairs=[];
 for(const seed of [17,71])for(let repeat=0;repeat<3;repeat++){
  const options={count,seed,warmup:15,ticks:60,budgetMs:90000};
  let before,after;
  if((repeat+(seed===71?1:0))%2){after=candidate(options);before=baseline(options);}
  else{before=baseline(options);after=candidate(options);}
  assert.equal(before.samplesCompleted,60);assert.equal(after.samplesCompleted,60);
  assert.equal(after.fingerprint,before.fingerprint);
  for(const key of ['workloadCounts','decisionCadenceCounts','movementCadenceCounts'])assert.deepEqual(after[key],before[key]);
  pairs.push({seed,repeat,baselineMs:before.meanMs,currentMs:after.meanMs,baselineP95:before.p95Ms,currentP95:after.p95Ms,ratio:after.meanMs/before.meanMs});
 }
 console.log('SMALL_ENCOUNTER_MATCHED '+JSON.stringify({count,pairs,medianRatio:median(pairs.map(p=>p.ratio)),exact:true}));
}
