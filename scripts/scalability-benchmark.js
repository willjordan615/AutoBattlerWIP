// Opt-in headless density benchmark; no production rules or timing changes.
import {performance} from 'node:perf_hooks';
import {cpus} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {STEP,tick} from '../src/simulation.js?v=engine-360-r16';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
export {makeScalingState};

export function fingerprint(state){
 const snapshot={tick:state.tick,time:state.time,units:state.units.map(u=>[u.id,u.owner,u.hp,u.x,u.y,u.focus,u.cd,u.attack?.phase??null]),projectiles:state.projectiles,eliminations:state.eliminations};
 return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}
const percentile=(sorted,p)=>sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]??null;
export function runScalingCase({count,seed=17,policy='full',warmup=5,ticks=20,budgetMs=20000,targetTicks=3,movementTicks=3,workload='default'}){
 if(!Number.isInteger(warmup)||warmup<0||!Number.isInteger(ticks)||ticks<1||!Number.isFinite(budgetMs)||budgetMs<=0)throw Error('invalid benchmark limits');
 if(!Number.isInteger(targetTicks)||targetTicks<1||targetTicks>30)throw Error('invalid target cadence');
 const state=makeScalingState(count,seed,policy),samples=[],start=performance.now();
 if(![1,2,3].includes(movementTicks))throw Error('invalid movement cadence');
 // Exercise the actual Balanced default unless explicitly selecting another
 // workload. Explicit cadence intervals retain the historical controls.
 if(targetTicks!==3||movementTicks!==3)state.decisionCadence={targetTicks,movementTicks};
 if(!['default','baseline','conservative','balanced','aggressive','dense','denseFast','local'].includes(workload))throw Error('invalid workload policy');
 if(workload==='baseline')state.workloadPolicy=null;
 else if(workload!=='default')state.workloadPolicy={mode:workload};
 let warmed=0,termination='complete';
 for(let i=0;i<warmup+ticks;i++){
  if(performance.now()-start>=budgetMs){termination='budget';break;}
  const t0=performance.now(),ended=tick(state,STEP),elapsed=performance.now()-t0;
  if(i<warmup)warmed++;else samples.push(elapsed);
  if(ended!==null){termination='round-ended';break;}
 }
 const sorted=samples.slice().sort((a,b)=>a-b),total=samples.reduce((a,b)=>a+b,0),mean=samples.length?total/samples.length:null;
 const alive=state.units.filter(u=>u.hp>0).length;
 if(state.units.some(u=>![u.x,u.y,u.hp].every(Number.isFinite)))throw Error('non-finite actor state');
 return {count,seed,policy,targetTicks,movementTicks,workload,workloadCounts:state.workloadCounts??null,localWorkloadCounts:state.localWorkloadCounts?{...state.localWorkloadCounts,balanced:state.units.filter(u=>u.hp>0&&state.localWorkloadRows?.get(u)?.mode==='balanced').length,denseFast:state.units.filter(u=>u.hp>0&&state.localWorkloadRows?.get(u)?.mode==='denseFast').length}:null,decisionCadenceCounts:state.decisionCadenceCounts??null,movementCadenceCounts:state.movementCadenceCounts??null,scenario:count===12?'ordinary-ffa':'synthetic-dense-grid',initialActors:count,finalAlive:alive,
  warmupRequested:warmup,warmupCompleted:warmed,samplesRequested:ticks,samplesCompleted:samples.length,termination,
  meanMs:mean,medianMs:percentile(sorted,.5),p95Ms:percentile(sorted,.95),maxMs:sorted.at(-1)??null,
  simulatedSecondsPerWallSecond:mean>0?STEP*1000/mean:null,wallMs:performance.now()-start,fingerprint:fingerprint(state)};
}
function main(){
 const options={counts:'12,24,60,120,240',seed:'17',policy:'full',warmup:'5',ticks:'20','budget-ms':'20000','target-ticks':'3','movement-ticks':'3',workload:'default'};
 for(const arg of process.argv.slice(2)){
  const m=/^--([^=]+)=(.+)$/.exec(arg);
  if(!m||!Object.hasOwn(options,m[1]))throw Error('Unknown option: '+arg);
  options[m[1]]=m[2];
 }
 const counts=options.counts.split(',').map(Number),seed=Number(options.seed);
 if(!Number.isSafeInteger(seed))throw Error('invalid seed');
 console.log(JSON.stringify({kind:'scalability-host',node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0]?.model,step:STEP,options}));
 for(const count of counts){
  const result=runScalingCase({count,seed,policy:options.policy,warmup:Number(options.warmup),ticks:Number(options.ticks),budgetMs:Number(options['budget-ms']),targetTicks:Number(options['target-ticks']),movementTicks:Number(options['movement-ticks']),workload:options.workload});
  console.log(JSON.stringify({kind:'scalability-case',...result}));
 }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();
