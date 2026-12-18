// Paired fixed-seed comparison of two revisions of the existing Dungeon Lab.
// Usage: node scripts/compare-active-ffa.js /path/to/baseline [count] [mode] [ticks] [seed] [repeats]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
const [basePath,countArg='1500',benchmark='ffa-concentrated',ticksArg='2',seedArg='8127',repeatArg='2']=process.argv.slice(2);
if(!basePath)throw Error('Baseline checkout path required');
const count=Number(countArg),ticks=Number(ticksArg),seed=Number(seedArg),repeats=Number(repeatArg);
if(![count,ticks,seed,repeats].every(Number.isInteger)||ticks<1||repeats<1)throw Error('Invalid benchmark arguments');
const base=await import(pathToFileURL(resolve(basePath,'src/dungeon-course.js')));
const candidate={createCourse,stepCourse,courseSummary};
function hash(battle){
 return createHash('sha256').update(JSON.stringify(battle,(_,v)=>v instanceof Set?{set:[...v]}:v instanceof Map?{map:[...v]}:v)).digest('hex');
}
function run(api){
 const course=api.createCourse(seed,{worldPreset:'benchmark'+count,benchmark,workload:'balanced',utilities:true});
 const samples=[],hashes=[],coverage=[];
 for(let i=0;i<ticks;i++){
  assert.equal(course.status,'exploring','Early end is not a complete sample');
  const start=performance.now();api.stepCourse(course);samples.push(performance.now()-start);
  hashes.push(hash(course.battle));coverage.push(api.courseSummary(course).benchmarkMetrics);
 }
 const total=samples.reduce((a,b)=>a+b,0),sorted=[...samples].sort((a,b)=>a-b);
 return {ticks,tps:1000*ticks/total,p95:sorted[Math.ceil(ticks*.95)-1],hashes,coverage:[coverage[0],coverage.at(-1)]};
}
for(let i=0;i<repeats;i++){
 let before,after;
 if(i%2){after=run(candidate);before=run(base);}else{before=run(base);after=run(candidate);}
 assert.deepEqual(after.hashes,before.hashes,'Battle-state trace mismatch');
 assert.deepEqual(after.coverage,before.coverage,'Active-population trace mismatch');
 console.log('FFA_PAIR '+JSON.stringify({count,benchmark,seed,runtime:process.version,repeat:i+1,order:i%2?'candidate-first':'base-first',before,after,gain:after.tps/before.tps-1}));
}
