// Fixed-seed headless throughput and CPU samples of the same live workloads.
import {Session} from 'node:inspector/promises';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {ALL_ACTIVE_WORKLOADS,FFA_WORKLOADS} from '../src/dungeon-active-benchmark.js';
const [out='qa-artifacts',mode]=process.argv.slice(2);mkdirSync(out,{recursive:true});
for(const benchmark of mode?[mode]:ALL_ACTIVE_WORKLOADS)for(const count of FFA_WORKLOADS.includes(benchmark)?[1500,1000,750,500,250,120,100,36]:[150,300,600,1000,1500]){
 const run=createCourse(8127,{worldPreset:'benchmark'+count,benchmark,workload:'balanced'});
 const profiler=new Session();profiler.connect();
 const samples=[],coverage=[];let profile;
 try{
  await profiler.post('Profiler.enable');await profiler.post('Profiler.setSamplingInterval',{interval:1000});await profiler.post('Profiler.start');
  const start=performance.now();
  while(run.status==='exploring'&&samples.length<30&&performance.now()-start<30000){
   const t=performance.now();stepCourse(run);samples.push(performance.now()-t);coverage.push(courseSummary(run).benchmarkMetrics);
  }
  profile=(await profiler.post('Profiler.stop')).profile;
 }finally{profiler.disconnect();}
 const sorted=[...samples].sort((a,b)=>a-b),total=samples.reduce((a,b)=>a+b,0);
 const row={benchmark,count,seed:8127,runtime:process.version,ticks:samples.length,complete:samples.length===30,tps:total>0?samples.length*1000/total:null,p95:sorted[Math.ceil(sorted.length*.95)-1]??null,coverage};
 const tag=benchmark+'-'+count;writeFileSync(out+'/'+tag+'.json',JSON.stringify(row,null,2));writeFileSync(out+'/'+tag+'.cpuprofile',JSON.stringify(profile));
 console.log('ACTIVE_BASELINE '+JSON.stringify({...row,coverage:[coverage[0],coverage.at(-1)]}));
}
