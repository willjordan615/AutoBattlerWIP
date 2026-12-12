import {performance} from 'node:perf_hooks';
import {makeChassis} from '../src/simulation.js';
import {simulateChampionSeries} from '../src/champions-match.js';
function squad(i){
 return ['bruiser','rogue','ranged'].map((type,j)=>{
  const c=makeChassis(type);
  c.mods.damage=2+(i+j)%3;c.mods.hp=2;c.mods.area=1;c.mods.rate=1;c.mods.burning=1;
  c.mods[type==='ranged'?'projectiles':'chain']=1;
  return c;
 });
}
const count=12,start=performance.now();let ticks=0,rounds=0;
for(let i=0;i<count;i++){
 const r=simulateChampionSeries([{name:'A',squad:squad(i)},{name:'B',squad:squad(i+1)}],(i*2654435761)>>>0);
 rounds+=r.rounds.length;ticks+=r.rounds.reduce((n,x)=>n+x.ticks,0);
}
const elapsedMs=performance.now()-start;
console.log(JSON.stringify({sampleSeries:count,rounds,ticks,elapsedMs:Math.round(elapsedMs),meanSeriesMs:Math.round(elapsedMs/count),estimatedFullBatchMinutes:Math.round(elapsedMs/count*4950/60000*10)/10,disclaimer:'Sample CPU estimate only; not a full tournament or Railway capacity measurement.'}));
