// Project each seed to a single four-seat match before comparing conditions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rng} from '../../src/simulation.js';

const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const percent=n=>+(n*100).toFixed(1);
const keys=['opening','focus','fighter','windup','hits','damage5','last','first','win'];
const matchStats=g=>{
 const rounds=g.rounds.filter(r=>r.rows.length===4);
 return g.slots.map((_,seat)=>{
  const rows=rounds.map(r=>r.rows[seat]);
  assert.ok(rows.every(x=>x.seat===seat&&x.liveTicks>0));
  const values=[
   mean(rows.map(x=>+(x.opening>=2))),
   mean(rows.map(x=>x.focusTicks/x.liveTicks)),
   mean(rows.map(x=>x.fighterFocusTicks/x.liveTicks)),
   mean(rows.map(x=>+(x.windupTicks>0))),
   mean(rows.map(x=>+(x.hitPairs>0))),
   mean(rows.map(x=>x.damage5/x.max)),
   mean(rounds.map(x=>+(x.ranking.at(-1)===seat))),
   mean(rounds.map(x=>+(x.ranking[0]===seat))),
   +(g.winner===seat)
  ];
  return Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
 });
};
const byProbe=new Map();
for(const path of process.argv.slice(2)){
 for(const line of readFileSync(path,'utf8').split('\n').filter(Boolean)){
  const g=JSON.parse(line);
  if(!byProbe.has(g.probe))byProbe.set(g.probe,new Map());
  const group=byProbe.get(g.probe);
  assert.ok(!group.has(g.seed));
  group.set(g.seed,{...g,stats:matchStats(g)});
 }
}
const seeds=[...byProbe.get(0).keys()].sort((a,b)=>a-b);
for(const [probe,group] of byProbe){
 assert.equal(group.size,seeds.length);
 const games=seeds.map(seed=>group.get(seed)),rounds=games.flatMap(g=>g.rounds);
 for(const g of games){
  const ref=byProbe.get(0).get(g.seed);
  assert.deepEqual(g.roster,ref.roster);
  assert.deepEqual(g.slots,ref.slots);
 }
 console.log({probe,games:games.length,rounds:rounds.length,four:rounds.filter(r=>r.rows.length===4).length,timeouts:rounds.filter(r=>r.ticks===900).length});
 console.table([0,1,2,3].map(i=>Object.fromEntries(keys.map(k=>[k,percent(mean(games.map(g=>g.stats[i][k])))]))));
}
// Keep each match and all its counterfactuals in one resampling block.
function interval(diffs){
 const draw=rng(1902),out=[];
 for(let i=0;i<5000;i++)out.push(mean(diffs.map(()=>diffs[Math.floor(draw()*diffs.length)])));
 out.sort((a,b)=>a-b);
 return [mean(diffs),out[125],out[4874]].map(percent);
}
function gap(seed,probe,k){
 const stats=byProbe.get(probe).get(seed).stats;
 return stats[0][k]-stats[3][k];
}
for(const k of keys){
 const intervals={baseline:interval(seeds.map(s=>gap(s,0,k)))};
 if([1,2,3].every(p=>byProbe.has(p))){
  for(const bit of [1,2])intervals[bit===1?'ties':'intent']=interval(seeds.map(s=>
   (gap(s,0,k)-gap(s,bit,k)+gap(s,3-bit,k)-gap(s,3,k))/2));
 }
 console.log(k,JSON.stringify(intervals));
}
