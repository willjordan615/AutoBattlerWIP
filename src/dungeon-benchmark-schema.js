// Closed aggregate schema. No IDs, hardware strings, seeds or free-form fields.
import {RELEASE as BENCHMARK_BUILD} from './release.js?v=extraction-sustained-636';
export {BENCHMARK_BUILD};
export const BENCHMARK_REVISION=1;
export const BENCHMARK_COHORTS=Object.freeze({
 layout:['ffa-concentrated','ffa-distributed'],
 actors:[36,100,120,150,225,250,300,325,500,600,750,1000,1250,1500],
 requested:['main','worker','batch-cpu','batch-gpu','batch-full-cpu','batch-full-gpu','batch-adaptive-cpu','batch-parallel-cpu','batch-staggered-cpu','compiled-reference','batch-compiled-cpu','compiled-reference-15hz','compiled-reference-10hz','worker-15hz','worker-10hz','main-15hz','main-10hz','compiled-reference-auto','worker-auto','main-auto'],
 backend:['reference-main','reference-worker','pending','batch-cpu','batch-full-cpu','webgpu','webgpu-full','batch-adaptive-cpu','batch-parallel-cpu','batch-staggered-cpu','compiled-reference','batch-compiled-cpu'],
 adapter:['none','unknown','fallback','non-fallback'],
 targetFps:[20,30,60],detail:['tokens','silhouette','cached','full'],utilities:[true,false]
});
export const BENCHMARK_TIMINGS=['step','draw','snapshot','plan','dispatch'];
export const BENCHMARK_KEYS=Object.keys(BENCHMARK_COHORTS);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const fields=['schema','build',...BENCHMARK_KEYS,'ms','frames','ticks','living',...BENCHMARK_TIMINGS];
export function validBenchmarkReport(v){
 return !!v&&Object.keys(v).length===fields.length&&fields.every(k=>Object.hasOwn(v,k))&&
 v.schema===BENCHMARK_REVISION&&v.build===BENCHMARK_BUILD&&BENCHMARK_KEYS.every(k=>BENCHMARK_COHORTS[k].includes(v[k]))&&
 (v.backend.startsWith('webgpu')?v.adapter!=='none':v.adapter==='none')&&
 integer(v.ms,5000,60000)&&integer(v.frames,0,7200)&&integer(v.ticks,0,3600)&&integer(v.living,0,6000)&&
 BENCHMARK_TIMINGS.every(k=>v[k]===null||integer(v[k],0,600000));
}
