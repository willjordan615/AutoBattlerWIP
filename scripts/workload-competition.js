// Matched 30-second rounds. One team uses a workload experiment while
// opponents retain the previous unmodified 10/10 policy. Use legal drafted builds
// applied before spawn; report performance/quality without hiding losses.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {ARENAS,STEP,spawn,tick,placementGroups,rng} from '../src/simulation.js?v=engine-360-r16';
import {initializeUnit} from '../src/engine/round.js?v=engine-360-r16';
import {assign,catalog} from '../src/headless.js?v=engine-360-r16';
import {makeScalingState,fingerprint} from './scalability-benchmark.js';
const count=Number(process.argv[2]||12);
assert.ok([12,36,60].includes(count));
// Balanced is now selected; verify it against the historical control at
// larger populations, with Dense Fast retained as the comparison candidate.
const modes=['balanced','denseFast','local'];
const seeds=count===12?[17,71,101,193,251,307]:count===36?[17,71,193]:[17,71],groups=new Map();
function fixture(seed){
 const initial=makeScalingState(count,seed),players=initial.players;
 // Three standard and three equipped scenarios. Use catalog and actual
 // assignment code, not direct mid-round stat edits.
 if(seed%2===1&&[71,193,307].includes(seed)){
  const builds=[
   [['target','vanguard'],['utility','dash'],['attack','knockback']],
   [['target','combatsense'],['utility','dodge'],['utility','flank']],
   [['target','skirmisher'],['attack','piercing'],['utility','reposition']]
  ];
  for(let owner=0;owner<players.length;owner++)for(let slot=0;slot<3;slot++)for(const [kind,key] of builds[slot]){
   const card=catalog.find(c=>c.kind===kind&&c.key===key);
   // Some catalogs use different labels; only available legal cards are used.
   if(!card)continue;
   const offered={...card,uid:'audit'};
   const match={phase:'draft',players,draft:{pool:[offered],order:[owner],turn:0,picks:[]}};
   assign(match,owner,offered.uid,slot);
  }
 }
 const arena=ARENAS[seeds.indexOf(seed)%ARENAS.length];
 if(count===12)return spawn(players,arena,seed);
 // Reinitialize synthetic dense fixtures after legal draft assignments.
 // Ordinary spawn is intentionally restricted to the three-unit FFA layout.
 initial.arena=arena;const random=rng(seed+981);
 initial.random=random;
 initial.units=initial.units.map(u=>initializeUnit(u.chassis,u.owner,u.id,players[u.owner].squad.length,{x:u.x,y:u.y},arena,random));
 return initial;
}
function trial(seed,mode,owner){
 const state=fixture(seed);
 state.workloadPolicy=mode==='default'?null:{mode,owners:[owner]};
 const start=performance.now(),initial=state.units.map(u=>({owner:u.owner,id:u.id,maxHp:u.maxHp}));
 let outcome=null,steps=0;
 while(steps<900&&outcome===null){outcome=tick(state,STEP);steps++;}
 assert.ok(state.units.every(u=>[u.x,u.y,u.hp].every(Number.isFinite)));
 assert.ok(outcome!==null||steps===900);
 const order=placementGroups(state).flatMap((group,i)=>group.map(owner=>({owner,place:i+1})));
 assert.equal(order.length,state.players.length);assert.equal(new Set(order.map(x=>x.owner)).size,state.players.length);
 const teams=state.players.map((_,i)=>{
  const ids=new Set(initial.filter(u=>u.owner===i).map(u=>u.id)),team=state.units.filter(u=>ids.has(u.id));
  const max=initial.filter(u=>u.owner===i).reduce((n,u)=>n+u.maxHp,0);
  return {owner:i,hp:team.reduce((n,u)=>n+Math.max(0,u.hp),0)/max,
   attacks:team.reduce((n,u)=>n+(u.combatStats?.attacks||0),0),damage:team.reduce((n,u)=>n+(u.combatStats?.damage||0),0),
   survivors:team.filter(u=>u.hp>0).length,survival:Number(team.some(u=>u.hp>0)),place:order.find(x=>x.owner===i).place};
 });
 return {count,seed,mode,owner,steps,wallMs:performance.now()-start,teams,outcome,workloadCounts:state.workloadCounts??null,localWorkloadCounts:state.localWorkloadCounts??null,fingerprint:fingerprint(state)};
}
for(const seed of seeds){
 const base=trial(seed,'default',null);
 console.log('WORKLOAD_CONTROL '+JSON.stringify(base));
 for(const owner of [0,1,2,3])for(const mode of modes){
  const c=trial(seed,mode,owner),a=base.teams[owner],b=c.teams[owner];
  if(count===12&&['dense','denseFast'].includes(mode))assert.equal(c.fingerprint,base.fingerprint,'density-gated policy changed normal FFA');
  const row=groups.get(mode)||{count,mode,pairs:0,baseDamage:0,damage:0,baseAttacks:0,attacks:0,baseHp:0,hp:0,baseSurvival:0,survival:0,basePlacement:0,placement:0,damageLoss25:0,damageGain25:0,placementLoss:0,placementGain:0};
  row.pairs++;row.baseDamage+=a.damage;row.damage+=b.damage;row.baseAttacks+=a.attacks;row.attacks+=b.attacks;
  row.baseHp+=a.hp;row.hp+=b.hp;row.baseSurvival+=a.survival;row.survival+=b.survival;
  row.basePlacement+=a.place;row.placement+=b.place;
  if(a.damage>0&&b.damage<a.damage*.75)row.damageLoss25++;
  if(a.damage>0&&b.damage>a.damage*1.25)row.damageGain25++;
  if(b.place>a.place)row.placementLoss++;
  if(b.place<a.place)row.placementGain++;
  groups.set(mode,row);
  console.log('WORKLOAD_PAIR '+JSON.stringify({count,seed,owner,mode,base:a,candidate:b,steps:c.steps,workloadCounts:c.workloadCounts,localWorkloadCounts:c.localWorkloadCounts,fingerprint:c.fingerprint}));
 }
}
for(const row of groups.values())console.log('WORKLOAD_SUMMARY '+JSON.stringify({...row,damageRatio:row.damage/Math.max(1,row.baseDamage),attackRatio:row.attacks/Math.max(1,row.baseAttacks),meanHpDelta:(row.hp-row.baseHp)/row.pairs,meanPlacementDelta:(row.placement-row.basePlacement)/row.pairs}));
