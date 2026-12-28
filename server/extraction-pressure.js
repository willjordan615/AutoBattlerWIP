import {nearbySettlement,settlementPlan,findSettlementPatrol} from './extraction-settlement-pressure.js';
import {environmentPressure} from './extraction-environment.js';
import {distance} from '../src/simulation.js';
import {findPack,findLargePatrol,markVisited,offset} from './extraction-spawning.js';
import {choosePatrol,recentNoise,startPatrol} from './extraction-presence.js';
import {heatAt,sources} from '../src/expedition/heat.js';

// Four map tiles per side. A squad contributes once, even across a border.
// Existing nearby patrols count against both budgets at a seam.
import {W} from "../src/expedition/world.js";
import {dusk} from "./extraction-events.js";
export const chunkOf=u=>Math.floor(u.x/1600)+Math.ceil(W/4)*Math.floor(u.y/1600);
export function occupancy(parties){
 const cells=new Map();
 for(const p of parties){
  if(p.rival)continue;
  const alive=p.team.filter(u=>u.hp>0);
  if(!alive.length||p.done)continue;
  const anchor=alive[Math.floor(alive.length/2)],key=chunkOf(anchor);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(anchor);
 }
 return cells;
}
export function wave(n,time,heat=0){
 if(!n)return null;
 // A common clock prevents crossing a border from rerolling the quiet window.
 const phase=time%90;
 heat+=.6*dusk(time);
 if(phase<(n===1?15:5)||phase>=(n===1?55:78))return null;
 return {interval:Math.max(5,16-3*(n-1)-4*heat),size:Math.min(6,n+1+Math.round(heat*2)),cap:Math.min(24,5*n+2)};
}
export const undeadBudget=36;
// Ambient encounters are separate from the wave signal. Keep a quiet minimum
// with one to three roamers; occasionally a large coherent patrol forms.
// No additional global budget: crowded regions reserve slots for other squads.
export function wanderingPlan(n,clock,seed,key,free,nearby){
 const phase=clock%90,epoch=Math.floor(clock/90);
 const hash=(Math.imul((seed^key^Math.imul(epoch+1,0x45d9f3b))>>>0,0x9e3779b1)>>>0);
 const large=epoch>0&&phase>=65&&phase<82&&hash%4===0&&free>=12&&nearby<=3;
 if(large)return {size:Math.min(20,free),cap:20,interval:45,large:true};
 return {size:Math.min(3,Math.max(1,n+1)),cap:Math.min(8,Math.max(3,2*n+1)),interval:9,large:false};
}
// Only people set wave intensity and quiet windows. A distant AI crew can
// encounter a few locals, but never generate hordes or waves on its exit path.
export function patrolCells(run){
 const cells=occupancy(run.parties.values());
 const humans=[...cells.values()].flat();
 for(const p of run.parties.values()){
  if(!p.rival||p.done||p.directive==='Extract'||!p.team.length)continue;
  const anchor=p.team[Math.floor(p.team.length/2)],key=chunkOf(anchor);
  if(cells.has(key)||humans.some(h=>distance(h,anchor)<3200))continue;
  cells.set(key,[anchor]);
 }
 return [...cells];
}
export function patrols(run){
 const {state,random,factory,clock,cooldown}=run;
 const heroes=state.units.filter(u=>u.owner!==1&&u.hp>0);
 markVisited(run,heroes);recentNoise(run);
 const paths=state.exploration.patrols;
 const zombies=[];
 state.units=state.units.filter(u=>{
  if(u.owner!==1||u.eventKind&&u.chassis.aiPolicy!=='shambler')return true;
  if(u.eventKind){zombies.push(u);return true;}
  if(u.fixtureBell==null&&!u.attack&&u.focus==null&&!heroes.some(h=>distance(u,h)<2100)){delete paths[u.id];return false;}
  choosePatrol(run,u,heroes,zombies);zombies.push(u);return true;
 });
 const hot=sources(run.stock.cycle,clock);
 const cells=patrolCells(run);
 // Rotate admission priority to avoid starving the same region at the shared undead budget.
 const first=cells.length?Math.floor(clock)%cells.length:0;
 for(let i=0;i<cells.length;i++){
  const [key,group]=cells[(first+i)%cells.length];
  if(zombies.length>=undeadBudget||clock<(cooldown.get(key)??0))continue;
  const anchor=group[Math.floor(random()*group.length)];
  const nearby=zombies.filter(u=>distance(u,anchor)<1500).length;
  // A manually invoked bell reserves only its next unfinished wave.
  // Existing patrols are never evicted; other regions can use spare slots.
  const reserved=[...(run.bellChallenges?.values()??[])].reduce((n,c)=>n+(c.reward?0:Math.max(0,c.target-c.spawned)),0);
  const free=Math.max(0,undeadBudget-zombies.length-reserved);
  const remote=!!run.roster?.get(anchor.partyId)?.rival;
  const ambient=wanderingPlan(group.length,clock,run.seed,key,remote?0:Math.max(0,free-2*(cells.length-1)),nearby);
  const wavePlan=!remote&&wave(group.length,clock,heatAt(hot,anchor));
  const settlement=nearbySettlement(run,anchor);
  let w=wavePlan??ambient;
  if(remote)w={...ambient,settlement:!!settlement};
  else if(ambient.large)w=ambient;
  else if(settlement)w=settlementPlan(group.length,clock);
  if(wavePlan&&!w.large&&environmentPressure(run,anchor))w={...w,size:Math.min(6,w.size+2),cap:Math.min(24,w.cap+3)};
  if(group.every(u=>u.nextPack>clock))continue;
  const count=Math.min(w.size,w.cap-nearby,free,w.settlement?Math.max(0,free-2*(cells.length-1)):free);
  if(count<=0)continue;
  // A dense patrol uses small subformations so individual spawn points are
  // still checked against all players, geometry and already placed members.
  let points=w.large?findLargePatrol(run,anchor,count,heroes,zombies,hot):w.settlement?findSettlementPatrol(run,settlement,anchor,count,heroes,zombies):findPack(run,anchor,count,heroes,zombies,hot);
  if(w.settlement&&!points.length)points=findPack(run,anchor,Math.min(3,count),heroes,zombies,hot);
  const patrolGoal=points.patrolGoal??(!wavePlan?offset(anchor,random()*Math.PI*2,500):null);
  let added=0;
  for(const pos of points){
   factory.state.time=Math.min(95,clock%600);
   const u=factory.live.spawnAt({...pos,bodyMod:random()<.5?'skeletal':'withered'});
   if(!u)continue;
   factory.state.units.pop();
   u.id=run.nextId++;delete u.menuSpawnTime;
   u.patrolHome={x:u.x,y:u.y};
   if(pos.exit)u.patrolExit=pos.exit;
   if(pos.resident){u.settlementResident=settlement.id;u.residentUntil=state.time+8+random()*10;}
   state.units.push(u);zombies.push(u);added++;
   startPatrol(run,u,anchor,patrolGoal);
  }
  // Failed placement is deferred, not retried every simulation tick.
  cooldown.set(key,clock+(added?w.interval:3));
  if(added)for(const u of group)u.nextPack=clock+w.interval;
 }
}

