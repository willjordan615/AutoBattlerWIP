// Send measured scene draws and delivered simulation ticks, not target FPS/TPS.
// Samples are ephemeral; only anonymous daily cohort sums are stored server-side.
import {performancePreference} from './performance-telemetry.js?v=extraction-sustained-636';
import {BENCHMARK_BUILD,BENCHMARK_REVISION,BENCHMARK_KEYS,BENCHMARK_TIMINGS,validBenchmarkReport} from '../dungeon-benchmark-schema.js?v=extraction-sustained-636';
const post=data=>fetch('./api/playtest/dungeon-benchmark',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true});
export function createDungeonBenchmarkTelemetry({enabled=performancePreference,visible=()=>!document.hidden,send=post}={}){
 let baseline=null,lastPoll=-Infinity;
 function reset(){baseline=null;lastPoll=-Infinity;}
 function observe(now,read){
  if(now-lastPoll<500)return;
  lastPoll=now;
  if(!enabled()||!visible()){baseline=null;return;}
  const current=read();
  if(!current){baseline=null;return;}
  const {cohort,frames,ticks,living,timing}=current;
  const key=JSON.stringify(BENCHMARK_KEYS.map(k=>cohort[k]));
  if(!baseline||baseline.key!==key||frames<baseline.frames||ticks<baseline.ticks){baseline={key,now,frames,ticks};return;}
  const ms=Math.round(now-baseline.now);
  if(ms<5000)return;
  const report={schema:BENCHMARK_REVISION,build:BENCHMARK_BUILD,...cohort,ms,frames:frames-baseline.frames,ticks:ticks-baseline.ticks,living};
  for(const k of BENCHMARK_TIMINGS)report[k]=Number.isFinite(timing[k])?Math.round(timing[k]*10):null;
  baseline={key,now,frames,ticks};
  if(!validBenchmarkReport(report)||!enabled()||!visible())return;
  try{Promise.resolve(send(report)).catch(()=>{});}catch{}
 }
 return {observe,reset};
}
