// Matched FFA standings diagnostic. No change to default engine.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {ARENAS,STEP,makeChassis,spawn,tick,teamPercent} from '../src/simulation.js';
import {rankRound,createMatch,draftPool,beginCombat,completeCombat,assign,skipDraft} from '../src/headless.js';
import {chooseCpuDraft} from '../src/draft-ai.js';
import {builds,equip,types} from './final-audit-builds.js';
import {policies,applyPolicy} from './ai-calibration-policies.js';
const arm=process.argv[2],policy=policies[arm],shard=Number(process.argv[3]);
assert.ok(policy);assert.ok([0,1,2].includes(shard));
const newMetrics=()=>({rounds:0,time:0,timeouts:0,leaderRounds:0,leaderWins:0,leaderPlace:0,leaderDamageTaken:0,otherDamageTaken:0,leaderHpLost:0,leaderEliminations:0,lowEliminations:0,lowCount:0,lowSurvived:0,focusLeader:0,focusOther:0,eligibleFocus:0,navRecovery:0});
function add(o,r){for(const [k,v] of Object.entries(r))o[k]=(o[k]||0)+v;}
function play(b,players,leader){
 applyPolicy(b,policy);
 const r=newMetrics();r.rounds=1;r.leaderRounds=Number(leader!=null);
 for(let t=0;t<900;t++){
  const end=tick(b,STEP);
  if(leader!=null&&t%10===0){
   const live=b.units.filter(u=>u.hp>0),owners=new Set(live.map(u=>u.owner));
   if(owners.size>=3&&owners.has(leader))for(const u of live){
    if(u.owner===leader)continue;
    const target=live.find(e=>e.id===u.focus);
    r.eligibleFocus++;
    if(target){if(target.owner===leader)r.focusLeader++;else r.focusOther++;}
   }
  }
  if(end!==null)break;
 }
 r.time=b.time;r.timeouts=Number(b.time>=30-1e-6);
 for(const u of b.units){assert.ok(Number.isFinite(u.hp)&&Number.isFinite(u.x)&&Number.isFinite(u.y)&&u.hp>=0&&u.hp<=u.maxHp+1e-6);r.navRecovery+=u.engagementRecoveries||0;}
 if(leader!=null){
  r.leaderDamageTaken=b.units.filter(u=>u.owner===leader).reduce((s,u)=>s+u.combatStats.damageTaken,0);
  r.otherDamageTaken=b.units.filter(u=>u.owner!==leader).reduce((s,u)=>s+u.combatStats.damageTaken,0);
 }
 return r;
}
function standings(players){const active=players.map((p,i)=>({i,hp:p.hp})).filter(x=>x.hp>0).sort((a,b)=>b.hp-a.hp||a.i-b.i);return active.length>=3&&active[0].hp-active[1].hp>=20?active[0].i:null;}
function rankingMetrics(r,rank,leader){if(leader!=null){r.leaderWins=Number(rank[0]===leader);r.leaderPlace=rank.indexOf(leader)+1;}}
const scenarios={},tournament={},matches=newMetrics(),chassis={},matchRows=[];
for(const n of [3,4])for(const profile of ['equal','moderate','unequal'])for(const size of [1,3]){
 const group=newMetrics();scenarios[[n,profile,size].join(':')]=group;
 for(let j=0;j<12;j++){
  const seed=41000+shard*12+j,leader=seed%n,round=7,arena=ARENAS[(j+shard)%3];
  const players=Array.from({length:n},(_,i)=>({name:'P'+i,hp:profile==='equal'?50:profile==='moderate'?(i===leader?50:35):i===leader?50:10,squad:Array.from({length:size},(_,k)=>makeChassis(types[(j+i+k)%3]))}));
  const actual=profile==='equal'?null:leader;
  const b=spawn(players,arena,seed,round);const r=play(b,players,actual),rank=rankRound({players,seed,round},b);
  rankingMetrics(r,rank,actual);add(group,r);
 }
}
// Same cyclic cross-build tournament schedule across all tested weights. A
// rotating leader is independent of build identity; equal-HP arm is a placebo.
for(const profile of ['equal','moderate','unequal']){
 const group={metrics:newMetrics(),builds:Object.fromEntries(builds.map(b=>[b.name,{n:0,wins:0,place:0,leaderN:0,leaderWins:0,otherN:0,otherWins:0}]))};tournament[profile]=group;
 for(let j=0;j<9;j++)for(let rot=0;rot<8;rot++){
  const seed=44000+shard*9+j,indices=[0,1,3,4].map(x=>(x+rot)%8),leader=(j+rot+shard)%4,round=8;
  const players=indices.map((id,i)=>({name:builds[id].name,hp:profile==='equal'?50:profile==='moderate'?(i===leader?50:35):i===leader?50:10,squad:[makeChassis(builds[id].type),makeChassis(types[(seed+i)%3]),makeChassis(types[(seed+i+1)%3])]}));
  for(let i=0;i<4;i++)for(const [k,key] of [...builds[indices[i]].core,...builds[indices[i]].other])equip(players,i,k,key);
  const actual=profile==='equal'?null:leader;
  const b=spawn(players,ARENAS[(j+shard)%3],seed,round),r=play(b,players,actual),rank=rankRound({players,seed,round},b);rankingMetrics(r,rank,actual);add(group.metrics,r);
  for(let i=0;i<4;i++){const v=group.builds[players[i].name],won=Number(rank[0]===i);v.n++;v.wins+=won;v.place+=rank.indexOf(i)+1;if(i===actual){v.leaderN++;v.leaderWins+=won;}else{v.otherN++;v.otherWins+=won;}}
 }
}
for(let j=0;j<12;j++){
 const seed=47000+shard*12+j,starting=Array.from({length:4},(_,i)=>types[(j+i)%3]),m=createMatch(starting,seed);
 draftPool(m);let initialLeader=null,comeback=false;
 while(m.phase!=='finished'&&m.round<=30){
  while(m.phase==='draft'){
   const seat=m.draft.order[m.draft.turn],c=chooseCpuDraft(m,seat,{policy:'horizonBlend'});
   if(c?.card)assign(m,seat,c.card.uid,c.chassisIndex,c.passiveSlot,c);else skipDraft(m,seat);
  }
  const before=m.players.map(p=>p.hp),leader=standings(m.players);
  if(leader!=null&&initialLeader===null)initialLeader=leader;
  const b=beginCombat(m),r=play(b,m.players,leader);
  const result=completeCombat(m,b);rankingMetrics(r,result.ranking,leader);
  if(leader!=null){
   r.leaderHpLost=result.damage[leader];r.leaderEliminations=Number(m.players[leader].hp===0);
   const lows=before.map((hp,i)=>({hp,i})).filter(x=>x.hp>0&&x.hp<=15&&x.i!==leader);
   r.lowCount=lows.length;r.lowSurvived=lows.filter(x=>m.players[x.i].hp>0).length;r.lowEliminations=r.lowCount-r.lowSurvived;
  }
  add(matches,r);
 }
 assert.equal(m.phase,'finished');const winner=m.players.findIndex(p=>p.hp>0);
 for(let i=0;i<4;i++){const row=chassis[starting[i]]||={n:0,wins:0};row.n++;row.wins+=Number(i===winner);}
 comeback=initialLeader!==null&&winner!==initialLeader;
 matchRows.push({seed,winner,initialLeader,comeback,rounds:m.history.length});
}
const report={arm,policy,shard,revision:process.env.GITHUB_SHA,scenarios,tournament,matches,chassis,matchRows};
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/calibration-'+arm+'-'+shard+'.json',JSON.stringify(report));
console.log('CALIBRATION '+JSON.stringify(report));
