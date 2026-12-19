// Paired same-seed headless measurement, first 150 engine ticks by default.
// Optional comparator checkout has the previous engine; never import its timing hooks.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {createPhaseProfiler} from '../src/engine/phase-profiler.js?v=engine-360-r16';
import {formatPhaseReport} from '../src/browser/dungeon-phase-panel.js';
const ticksArg=process.argv.find(a=>a.startsWith('--ticks='));
const ticks=ticksArg?Number(ticksArg.split('=')[1]):150;
if(!Number.isInteger(ticks)||ticks<1||ticks>300)throw Error('Use --ticks=1..300');
const previous=process.argv.find(a=>a.startsWith('--base='));
const old=previous?await import(pathToFileURL(resolve(previous.slice(7),'src/dungeon-course.js')).href):null;
const canonical=b=>JSON.stringify(b,(_key,v)=>v instanceof Map?{map:[...v]}:v instanceof Set?{set:[...v]}:v);
const stats=rows=>{const s=rows.slice().sort((a,b)=>a-b);return {mean:rows.reduce((a,b)=>a+b,0)/rows.length,p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1],max:s.at(-1)};};
console.log('Node '+process.version+' | '+process.arch+' | seed 8127 | '+ticks+' ticks requested');
for(const population of [36,100])for(const scenario of ['ffa-concentrated','ffa-distributed']){
 const options={worldPreset:'benchmark'+population,benchmark:scenario,workload:'balanced',utilities:true};
 const runs=[
  {name:'hooks inactive',run:createCourse(8127,options),step:stepCourse,rows:[]},
  {name:'baseline',run:createCourse(8127,options),step:stepCourse,profiler:createPhaseProfiler({limit:ticks,detailed:false}),rows:[]},
  {name:'detail',run:createCourse(8127,options),step:stepCourse,profiler:createPhaseProfiler({limit:ticks}),rows:[]}
 ];
 if(old)runs.push({name:'previous',run:old.createCourse(8127,options),step:old.stepCourse,rows:[]});
 for(let i=0;i<ticks&&runs[0].run.status==='exploring';i++){
  // Alternate ordering to reduce systematic warmup bias.
  for(const row of i%2?runs.slice().reverse():runs){const start=performance.now();row.step(row.run,row.profiler);row.rows.push(performance.now()-start);}
  const expected=canonical(runs[0].run.battle);
  for(const row of runs.slice(1))assert.equal(canonical(row.run.battle),expected,row.name+' '+scenario+' '+population+' tick '+i);
 }
 console.log('\n'+scenario+' '+population+' | exact states | outer step ms (mean/p50/p95/max)');
 for(const row of runs){
  console.log(row.name+' '+JSON.stringify(stats(row.rows)));
  if(row.profiler)console.log(formatPhaseReport(row.profiler.summary(),{seed:8127,scenario,population,workload:'balanced',utilities:true,requested:'reference'},'node-reference'));
 }
}
