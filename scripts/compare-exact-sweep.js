// Compare exact compiled Dungeon Lab battle states with a separate checkout.
// Usage: node scripts/compare-exact-sweep.js /path/to/baseline [--counts=100,500,1500] [--repeats=2]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const baseline=process.argv[2];
if(!baseline||baseline.startsWith('--'))throw Error('A separate baseline checkout is required');
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1];
const counts=(arg('counts')||'100,500,1500').split(',').map(Number),repeats=Number(arg('repeats')||2),seed=Number(arg('seed')||8127);
const backend=arg('backend')||'compiled',warmup=Number(arg('warmup')||0),paired=arg('paired')==='1';
if(!['compiled','reference'].includes(backend)||!Number.isInteger(warmup)||warmup<0)throw Error('Invalid --backend or --warmup');
const layouts=(arg('layouts')||'ffa-distributed,ffa-concentrated').split(',');
const load=async root=>({...await import(new URL('src/dungeon-course.js',root)),...await import(new URL('src/engine/geometry.js?v=engine-360-r16',root))});
const [before,after]=await Promise.all([load(pathToFileURL(resolve(baseline)+'/')),load(new URL('../',import.meta.url))]);
const hash=b=>createHash('sha256').update(JSON.stringify(b,(_,v)=>v instanceof Set?{set:[...v]}:v instanceof Map?{map:[...v]}:v)).digest('hex');
const percentile=(rows,p)=>rows.slice().sort((a,b)=>a-b)[Math.ceil(rows.length*p)-1];
function bench(eng,n,benchmark,ticks){
 const r=eng.createCourse(seed,{worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'}),h=backend==='compiled'?eng.attachCompiledTerrain(r.battle.arena):null;
 if(backend==='compiled')assert.ok(h,'Compiled terrain required');
 const trace=[],timings=[];
 try{for(let i=0;i<ticks+warmup;i++){assert.equal(r.status,'exploring');const t=performance.now();eng.stepCourse(r);if(i>=warmup)timings.push(performance.now()-t);trace.push(hash(r.battle));}}
 finally{h?.detach();}
 return {tps:ticks*1000/timings.reduce((a,b)=>a+b,0),trace,p50:percentile(timings,.5),p95:percentile(timings,.95)};
}
// Interleave same-seed engines on one machine to reduce temporal/thermal
// drift. Trace checks stay outside the timed step.
function benchPair(n,benchmark,ticks,repeat){
 const runs=[before,after].map(eng=>{
  const r=eng.createCourse(seed,{worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'});
  const h=backend==='compiled'?eng.attachCompiledTerrain(r.battle.arena):null;
  if(backend==='compiled')assert.ok(h,'Compiled terrain required');
  return {eng,r,h,timings:[]};
 });
 try{for(let i=0;i<ticks+warmup;i++){
  for(const row of (i+repeat)%2?[runs[1],runs[0]]:runs){
   assert.equal(row.r.status,'exploring');const t=performance.now();row.eng.stepCourse(row.r);
   if(i>=warmup)row.timings.push(performance.now()-t);
  }
  assert.equal(hash(runs[1].r.battle),hash(runs[0].r.battle),'Full paired battle-state mismatch at tick '+i);
 }}finally{for(const row of runs)row.h?.detach();}
 return runs.map(({timings})=>({tps:ticks*1000/timings.reduce((a,b)=>a+b,0),p50:percentile(timings,.5),p95:percentile(timings,.95),trace:[]}));
}
for(const n of counts)for(const layout of layouts)for(let i=0;i<repeats;i++){
 const ticks=Number(arg('ticks')||(n<=100?30:n<=500?8:2));let a,b;
 if(paired)[a,b]=benchPair(n,layout,ticks,i);
 else if(i%2){b=bench(after,n,layout,ticks);a=bench(before,n,layout,ticks);}
 else{a=bench(before,n,layout,ticks);b=bench(after,n,layout,ticks);}
 assert.deepEqual(b.trace,a.trace,'Full exact battle-state mismatch');
 console.log(JSON.stringify({n,layout,ticks,warmup,backend,paired,seed,repeat:i+1,before:a.tps,after:b.tps,gain:b.tps/a.tps-1,beforeP50:a.p50,afterP50:b.p50,beforeP95:a.p95,afterP95:b.p95,parity:true}));
}
