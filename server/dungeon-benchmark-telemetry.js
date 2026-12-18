// Private daily aggregates only. Timing observations are tenths of a millisecond.
import {BENCHMARK_KEYS,BENCHMARK_TIMINGS,validBenchmarkReport} from '../src/dungeon-benchmark-schema.js';
const DAY=86400000,MIN_REPORTS=3;
const keys=['day','build',...BENCHMARK_KEYS],counters=['reports','ms','frames','ticks','living',...BENCHMARK_TIMINGS.flatMap(k=>[k,k+'_n'])];
const numberKeys=new Set(['day','actors','targetFps','utilities']);
const rounded=n=>Math.round(n*10)/10;
export function summarizeDungeonBenchmark(row){
 const {day,build,reports,ms,frames,ticks,living}=row;
 const result={day,build,...Object.fromEntries(BENCHMARK_KEYS.map(k=>[k,row[k]])),reports,seconds:rounded(ms/1000),fps:rounded(frames*1000/ms),tps:rounded(ticks*1000/ms),avgLiving:rounded(living/reports)};
 for(const k of BENCHMARK_TIMINGS)result[k+'Ms']=row[k+'_n']?rounded(row[k]/row[k+'_n']/10):null;
 return result;
}
export function openDungeonBenchmarkTelemetry(db,{now=Date.now,limit=600}={}){
 db.exec('CREATE TABLE IF NOT EXISTS dungeon_benchmark_daily('+keys.map(k=>k+' '+(numberKeys.has(k)?'INTEGER':'TEXT')+' NOT NULL').join(',')+','+counters.map(k=>k+' INTEGER NOT NULL').join(',')+',PRIMARY KEY('+keys.join(',')+'))');
 const add=db.prepare('INSERT INTO dungeon_benchmark_daily('+[...keys,...counters].join(',')+') VALUES('+Array(keys.length+counters.length).fill('?').join(',')+') ON CONFLICT('+keys.join(',')+') DO UPDATE SET '+counters.map(k=>k+'='+k+'+excluded.'+k).join(','));
 const prune=db.prepare('DELETE FROM dungeon_benchmark_daily WHERE day<?');
 const read=db.prepare('SELECT * FROM dungeon_benchmark_daily WHERE day>=? AND reports>=? ORDER BY day DESC,build,layout,actors,requested,backend,adapter,targetFps,detail,utilities');
 let start=now(),count=0,lastPrune=-1;
 function cleanup(){const day=Math.floor(now()/DAY);if(day!==lastPrune){prune.run(day-29);lastPrune=day;}}
 function record(v){
  if(!validBenchmarkReport(v))return 400;
  const t=now();if(t-start>=60000){start=t;count=0;}if(count>=limit)return 429;count++;cleanup();
  add.run(Math.floor(t/DAY),v.build,...BENCHMARK_KEYS.map(k=>k==='utilities'?Number(v[k]):v[k]),1,v.ms,v.frames,v.ticks,v.living,...BENCHMARK_TIMINGS.flatMap(k=>[v[k]??0,Number(v[k]!==null)]));
  return 200;
 }
 function report(days=30){cleanup();return read.all(Math.floor(now()/DAY)-Math.max(1,Math.min(30,days))+1,MIN_REPORTS).map(summarizeDungeonBenchmark);}
 cleanup();return {record,cleanup,report};
}
