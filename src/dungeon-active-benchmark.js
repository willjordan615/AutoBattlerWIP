import {dungeonTickHz,dungeonStep} from './dungeon-tick-rate.js';
import {profileTick} from './engine/phase-profiler.js?v=engine-360-r16';
// Scenario setup only: all decisions, movement and combat use the shared tick.
import {makeChassis,spawn,stats,tick,distance} from './simulation.js?v=engine-360-r16';
import {physicalLineClear} from './engine/navigation.js?v=engine-360-r16';
import {arenaWidth,arenaHeight} from './engine/world-bounds.js?v=engine-360-r16';
import {expeditionSquad} from './dungeon-draft.js';
export const ACTIVE_WORKLOADS=Object.freeze(['roaming','distributed','concentrated']);
export const FFA_WORKLOADS=Object.freeze(['ffa-concentrated','ffa-distributed']);
export const ALL_ACTIVE_WORKLOADS=Object.freeze([...ACTIVE_WORKLOADS,...FFA_WORKLOADS]);
export const BENCHMARK_TICKS=300;
const types=['bruiser','rogue','ranged'];
const legal=(p,a)=>physicalLineClear(p,p,a,18,true)&&!(a.terrain||[]).some(o=>p.x>o.x-18&&p.x<o.x+o.w+18&&p.y>o.y-18&&p.y<o.y+o.h+18);
function sample(rows,n){if(rows.length<n)throw Error('Not enough legal benchmark positions');return Array.from({length:n},(_,i)=>rows[Math.floor((i+.5)*rows.length/n)]);}
function placements(layout,mode,n){
 const a=layout.arena,w=arenaWidth(a),h=arenaHeight(a);
 if(mode==='roaming')return [...layout.starts,...layout.enemies].map((p,i)=>({x:p.x,y:p.y,owner:0,type:types[i%3]}));
 const rows=[];
 if(mode==='distributed'){
  for(let y=65;y<h-65;y+=130)for(let x=65;x<w-65;x+=130){
   const left={x:x-20,y},right={x:x+20,y};
   if(legal(left,a)&&legal(right,a)&&physicalLineClear(left,right,a,0,true))rows.push([left,right]);
  }
  return sample(rows,Math.ceil(n/2)).flatMap((pair,i)=>pair.map((p,owner)=>({...p,owner,type:types[(i+owner)%3]}))).slice(0,n);
 }
 const cols=Math.ceil(Math.sqrt(n)),gap=40;
 for(let i=0;i<n;i++){
  const col=i%cols,row=Math.floor(i/cols),p={x:50+col*gap,y:50+row*gap};
  if(!legal(p,a))throw Error('Concentrated benchmark exceeds clear staging area');
  rows.push({...p,owner:(col+row)%2,type:types[i%3]});
 }
 return rows;
}
export function createActiveBenchmark(seed,layout,{benchmark,worldPreset,workload,utilities,loadout,tickHz=30}){
 if(!ALL_ACTIVE_WORKLOADS.includes(benchmark))throw RangeError('Unknown active benchmark');
 const n=layout.starts.length+layout.enemies.length,ffa=FFA_WORKLOADS.includes(benchmark),points=placements(layout,ffa?benchmark.slice(4):benchmark,n);
 // The FFA uses explicit positions, avoiding the small-match formation search.
 // Independent owners use the ordinary global targeting and one-fighter stats.
 if(ffa){
  const builds=Array.from({length:8},(_,i)=>expeditionSquad(seed+i*7919,utilities?'drafted':'bare'));
  const players=points.map((p,i)=>({name:'Fighter '+i,hp:100,squad:[structuredClone(builds[Math.floor(i/3)%builds.length].find(c=>c.type===p.type))]}));
  const b=spawn(players,layout.arena,seed,1,null,points.map(p=>[p]));
  for(const [i,u] of b.units.entries()){
   u.id=i;
   // Cosmetic seat only. Keep a bounded shared renderer palette/outfit cache
   // without confusing independent combat owners with appearance slots.
   u.appearanceOwner=i===0?0:1+(i-1)%3;
  }
  b.workloadPolicy={mode:workload||'balanced'};
  tickHz=dungeonTickHz(benchmark,tickHz);
  // Keep the established deliberation policy in tick units. Low-rate runs
  // intentionally trade reaction granularity for compute, not game speed.
  if(tickHz!==30)b.stepSeconds=1/tickHz;
  return {course:true,tickHz,benchmark,status:'exploring',seed,layout,battle:b,worldPreset,workload,utilities,loadout,discovered:new Set(b.units.map(u=>u.id)),progress:{},history:[],health:[]};
 }
 const sides=[points.filter(p=>p.owner===0),points.filter(p=>p.owner===1)];
 const players=sides.map((side,i)=>({name:i?'Amber':'Azure',hp:100,squad:side.map(p=>makeChassis(p.type))}));
 const b=spawn(players,layout.arena,seed,1,null,sides);
 const goals={};
 for(const [i,u] of b.units.entries()){
  // Unique IDs before first tick; normal three-fighter stats, not weak residents.
  u.id=i;u.squadSize=3;u.hp=u.maxHp=stats(u).hp;u.awarenessDistance=110;
  if(benchmark==='roaming'){const p=points[(i+Math.floor(n/2))%n];goals[u.id]={x:p.x,y:p.y};}
 }
 b.exploration={partyOwner:0,awarenessDistance:110,goals};
 b.workloadPolicy={mode:workload||'balanced'};
 return {course:true,benchmark,status:'exploring',seed,layout,battle:b,worldPreset,workload,utilities,loadout,discovered:new Set(b.units.map(u=>u.id)),progress:{},history:[],health:[]};
}
export function stepActiveBenchmark(run,profiler=null){
 if(run.status!=='exploring')return run.status;
 const hz=run.tickHz??30,dt=dungeonStep(run);
 const step=hz===30?tick:b=>tick(b,dt);
 const terminal=profiler?profileTick(profiler,step,run.battle):step(run.battle);
 if(run.battle.tick>=BENCHMARK_TICKS*hz/30||!run.battle.units.some(u=>u.hp>0)||FFA_WORKLOADS.includes(run.benchmark)&&terminal!==null)run.status='complete';
 return run.status;
}
export function activeBenchmarkMetrics(run){
 const units=run.battle.units;let living=0,engaged=0,moving=0,attacking=0,attacks=0,traveling=0;
 for(const u of units){
  attacks+=u.combatStats?.attacks||0;if(u.hp<=0)continue;living++;
  if(u.focus!=null)engaged++;if(u.attack||u.cast)attacking++;
  if(u.move?.x||u.move?.y||u.moveDecision?.x||u.moveDecision?.y)moving++;
  const goal=run.battle.exploration?.goals?.[u.id];if(goal&&distance(u,goal)>3)traveling++;
 }
 return {actors:units.length,living,engaged,moving,attacking,attacks,traveling};
}
