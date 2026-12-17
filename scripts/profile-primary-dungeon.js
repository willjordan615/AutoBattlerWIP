// Profile matched original and full-resident expedition workloads.
import {Session} from 'node:inspector/promises';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
const out=process.argv[2]||'qa-artifacts';mkdirSync(out,{recursive:true});
const cases=[['legacy',true],['full',true],['full',false]];
for(const count of [150,300,600,1000,1500])for(const [residentProfile,diagnostics] of cases){
 const run=createCourse(8127,{worldPreset:'benchmark'+count,residentProfile,diagnostics,utilities:true,workload:'balanced'});
 const samples=[];const session=new Session();session.connect();
 let profile;
 try{
  await session.post('Profiler.enable');await session.post('Profiler.setSamplingInterval',{interval:1000});await session.post('Profiler.start');
  const start=performance.now();
  while(samples.length<60&&performance.now()-start<30000&&run.status==='exploring'){
   const t=performance.now();stepCourse(run);samples.push(performance.now()-t);
  }
  profile=(await session.post('Profiler.stop')).profile;
 }finally{session.disconnect();}
 const sorted=[...samples].sort((a,b)=>a-b),total=samples.reduce((a,b)=>a+b,0);
 const functions=new Map(profile.nodes.map(n=>[n.id,n.callFrame.functionName+' '+n.callFrame.url.split('/').at(-1)]));
 const counts=new Map();for(const id of profile.samples||[]){const name=functions.get(id);counts.set(name,(counts.get(name)||0)+1);}
 const hot=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,12);
 const row={count,residentProfile,diagnostics,ticks:samples.length,tps:samples.length*1000/total,p95:sorted[Math.ceil(sorted.length*.95)-1],engaged:run.battle.units.filter(u=>u.hp>0&&u.focus!=null).length,hot};
 const tag=count+'-'+residentProfile+'-'+diagnostics;writeFileSync(out+'/'+tag+'.json',JSON.stringify(row,null,2));writeFileSync(out+'/'+tag+'.cpuprofile',JSON.stringify(profile));
 console.log('PRIMARY_BASELINE '+JSON.stringify(row));
}
