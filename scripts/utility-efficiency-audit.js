// Opt-in comparison of two complete engine checkouts. Each arm executes the
// same full-function benchmark; state comparisons are outside timed sections.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const checkout=process.argv[2];
if(!checkout)throw Error('Usage: node scripts/utility-efficiency-audit.js BASELINE [--counts=36,100,300] [--ticks=20] [--warmup=3] [--standings]');
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const base=await import(pathToFileURL(resolve(checkout,'src/dungeon-course.js')).href);
const live=await import('../src/dungeon-course.js');
const nTicks=Number(arg('ticks')||20),warmup=Number(arg('warmup')||3),counts=(arg('counts')||'36,100,300').split(',').map(Number),standings=process.argv.includes('--standings');
function withStandings(run){
 if(!standings)return;
 for(const [i,p] of run.battle.players.entries())p.hp=15+(i*17)%86;
 for(const u of run.battle.units)Object.assign(u.chassis.weights,{matchElimination:2,roundElimination:1,underdog:2});
}
if(!Number.isInteger(nTicks)||nTicks<1||!Number.isInteger(warmup)||warmup<0)throw Error('Invalid tick counts');
const canonical=s=>JSON.stringify(s,(k,v)=>v instanceof Map?{map:[...v]}:v instanceof Set?{set:[...v]}:v);
const hash=s=>createHash('sha256').update(canonical(s)).digest('hex');
for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const n of counts){
 const rows=[];
 for(let rep=0;rep<2;rep++){
  const opts={worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'};
  const a=base.createCourse(8127+rep,opts),b=live.createCourse(8127+rep,opts);
  withStandings(a);withStandings(b);
  assert.equal(hash(a.battle),hash(b.battle),'initial state differs');
  let aMs=0,bMs=0,measured=0;
  for(let i=0;i<nTicks+warmup&&a.status==='exploring';i++){
   for(const arm of (rep?[1,0]:[0,1])){
    const start=performance.now();
    if(arm===0)base.stepCourse(a);else live.stepCourse(b);
    const elapsed=performance.now()-start;
    if(i>=warmup){if(arm===0)aMs+=elapsed;else bMs+=elapsed;}
   }
   assert.equal(hash(b.battle),hash(a.battle),benchmark+' '+n+' seed '+(8127+rep)+' tick '+i);
   assert.equal(b.status,a.status);if(i>=warmup)measured++;
  }
  rows.push({rep,oldMs:aMs/measured,newMs:bMs/measured,ticks:measured,activity:live.courseSummary(b).benchmarkMetrics});
 }
 const oldMs=rows.reduce((s,r)=>s+r.oldMs,0)/rows.length,newMs=rows.reduce((s,r)=>s+r.newMs,0)/rows.length;
 console.log(JSON.stringify({benchmark,n,standings,oldMs,newMs,ratio:newMs/oldMs,exact:true,rows}));
}
