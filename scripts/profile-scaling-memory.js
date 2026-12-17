// Headless memory diagnostic, separate from the primary throughput benchmark.
// Forced GC is outside timed simulation. Heap snapshots are retained memory,
// not total allocated bytes; GC entries record observed V8 collection cost.
import {PerformanceObserver} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setImmediate as immediate} from 'node:timers/promises';
const file=process.argv[2],label=process.argv[3];
if(!file||!label||typeof global.gc!=='function')throw Error('Usage: node --expose-gc scripts/profile-scaling-memory.js <benchmark.js> <label>');
const {runScalingCase}=await import(pathToFileURL(resolve(file)).href);
for(const count of [12,120,240]){
 global.gc();await immediate();await immediate();
 const before=process.memoryUsage().heapUsed;
 const entries=[];
 const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())entries.push(e.duration);});
 observer.observe({entryTypes:['gc']});
 const run=runScalingCase({count,seed:17,warmup:10,ticks:60,budgetMs:90000});
 const peakSample=process.memoryUsage().heapUsed;
 await immediate();await immediate();await immediate();
 observer.disconnect();
 if(run.samplesCompleted!==60)throw Error('Incomplete memory profile for '+count);
 global.gc();await immediate();
 const retained=process.memoryUsage().heapUsed;
 console.log('MEMORY_PROFILE '+JSON.stringify({label,count,samples:run.samplesCompleted,meanMs:run.meanMs,p95Ms:run.p95Ms,gcCount:entries.length,gcMs:entries.reduce((a,b)=>a+b,0),heapBeforeBytes:before,heapAfterSimulationBytes:peakSample,heapAfterGcBytes:retained,fingerprint:run.fingerprint}));
}
