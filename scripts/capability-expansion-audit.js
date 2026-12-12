// Matched role-oriented round and full-match comparisons. Timing excludes
// setup and measurement/aggregation, uses the same fixed simulation step.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
import {ARENAS,STEP,makeChassis,spawn,tick,stats,teamPercent,rng,distance} from '../src/simulation.js';
import {attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {rankRound,createMatch,draftPool,autoDraft,beginCombat,completeCombat} from '../src/headless.js';
import {equip,randomPicks,types,builds} from './final-audit-builds.js';
const shard=Number(process.argv[2]);assert.ok([0,1,2,3].includes(shard));
const policies=['legacy','capability-personal','capability-shared'];
const tactics=['vanguard','coordinator','skirmish','combatsense','sentinel','opener','persistence','adaptability','opportunist','recuperation','pathfinder'];
const rows=[],matches=[];
function play(b,seat,telemetry=true){
 if(telemetry)b.moduleTelemetry={};
 let ms=0,ticks=0,hpAuc=0,allyHpAuc=0,aliveAuc=0,allyAccess=0,allyAttack=0,budget=0,ended=false;
 const team=b.units.filter(u=>u.owner===seat),focal=team[0],allies=team.slice(1);
 const hp=us=>us.reduce((n,u)=>n+Math.max(0,u.hp),0)/Math.max(1,us.reduce((n,u)=>n+u.maxHp,0));
 for(let i=0;i<900;i++){
  if(!ended){const start=performance.now();const end=tick(b,STEP);ms+=performance.now()-start;ticks++;ended=end!==null;}
  hpAuc+=hp(team)/900;allyHpAuc+=hp(allies)/900;aliveAuc+=team.filter(u=>u.hp>0).length/team.length/900;
  if(i%10===0){budget+=allies.length;if(!ended)for(const u of allies)if(u.hp>0){
   const st=stats(u);allyAccess+=Number(b.units.some(e=>e.owner!==seat&&e.hp>0&&distance(u,e)<=st.range&&attackLine(u,e,b.arena,st)));allyAttack+=Number(!!u.attack);
  }}
 }
 assert.ok(b.units.every(u=>Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.maxHp+1e-6&&Number.isFinite(u.x)&&Number.isFinite(u.y)));
 const counters={};
 for(const [id,modules] of Object.entries(b.moduleTelemetry||{}))for(const [k,metrics] of Object.entries(modules))for(const [m,v] of Object.entries(metrics))counters[k+'.'+m]=(counters[k+'.'+m]||0)+v;
 return {ticks,ms,hpAuc,allyHpAuc,aliveAuc,allyAccess,allyAttack,budget,endHp:teamPercent(b,seat),damage:b.damageDealt[seat],focalDamage:focal?.combatStats.damage||0,allyDamage:allies.reduce((n,u)=>n+u.combatStats.damage,0),focalAlive:Number(focal?.hp>0),timeout:Number(b.time>=30-1e-6),time:b.time,counters};
}
const scenarios=['undrafted','early','developed',...tactics];
for(const scenario of scenarios)for(let j=0;j<18;j++){
 const seed=83000+shard*2000+j*29,seat=(j+shard)%4,round=8,arena=ARENAS[j%ARENAS.length],size=scenario==='undrafted'?(1+j%3):2+j%2;
 const p=Array.from({length:4},(_,i)=>({name:'P'+i,hp:j%2?50:i===seat?35:50,squad:Array.from({length:size},(_,k)=>makeChassis(types[(j+i+k+shard)%3]))}));
 if(scenario==='early'||scenario==='developed'){for(let i=0;i<4;i++)randomPicks(p,i,scenario==='early'?2:8,rng(seed+i*19));}
 if(tactics.includes(scenario)){
  for(let i=0;i<4;i++)if(i!==seat)randomPicks(p,i,4,rng(seed+i*19));
  equip(p,seat,0,scenario);if(j%2&&scenario!=='pathfinder')equip(p,seat,0,scenario);
  if(scenario==='recuperation')equip(p,seat,0,'regen');
  if(scenario==='pathfinder')equip(p,seat,1,'dash');
  if(scenario==='combatsense'){const ranged=p[seat].squad.findIndex((c,k)=>k!==0&&c.type==='ranged');if(ranged>=0)equip(p,seat,ranged,'hazardous');}
 }
 for(let k=0;k<3;k++){
  const policy=policies[(j+k)%3],b=spawn(structuredClone(p),arena,seed,round);b.reasoningPolicy=policy;
  const result=play(b,seat),rank=rankRound({players:p,seed,round,reasoningPolicy:policy},b);
  rows.push({scenario,policy,seed,size,win:Number(rank[0]===seat),place:rank.indexOf(seat)+1,...result});
 }
}
for(let j=0;j<6;j++)for(let k=0;k<3;k++){
 const seed=99000+shard*1000+j*13,policy=policies[(j+k)%3],match=createMatch(undefined,seed);match.reasoningPolicy=policy;draftPool(match);
 let rounds=0,ms=0,ticks=0,timeouts=0,teamHp=0;
 while(match.phase!=='finished'&&rounds<20){
  autoDraft(match);const b=beginCombat(match),seat=b.units[0].owner,r=play(b,seat,false);
  rounds++;ms+=r.ms;ticks+=r.ticks;timeouts+=r.timeout;teamHp+=r.hpAuc;completeCombat(match,b);
 }
 matches.push({seed,policy,rounds,ms,ticks,timeouts,teamHp,finished:match.phase==='finished',winner:match.players.findIndex(p=>p.hp>0)});
}
const aggregate={};
for(const r of rows){const a=aggregate[r.scenario+':'+r.policy]||={n:0,counters:{}};a.n++;for(const [k,v] of Object.entries(r))if(typeof v==='number'&&!['seed','size'].includes(k))a[k]=(a[k]||0)+v;for(const [k,v] of Object.entries(r.counters))a.counters[k]=(a.counters[k]||0)+v;}
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/capability-expansion-'+shard+'.json',JSON.stringify({revision:process.env.GITHUB_SHA,shard,rows,matches,aggregate}));
console.log('EXPANSION '+JSON.stringify({shard,aggregate,matches}));
