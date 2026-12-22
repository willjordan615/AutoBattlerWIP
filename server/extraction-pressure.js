import {distance} from '../src/simulation.js';
import {findPack,markVisited} from './extraction-spawning.js';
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
export function patrols(run){
 const {state,random,factory,clock,cooldown}=run;
 const heroes=state.units.filter(u=>u.owner!==1&&u.hp>0);
 markVisited(run,heroes);recentNoise(run);
 const paths=state.exploration.patrols;
 const zombies=[];
 state.units=state.units.filter(u=>{
  if(u.owner!==1||u.eventKind&&u.chassis.aiPolicy!=='shambler')return true;
  if(u.eventKind){zombies.push(u);return true;}
  if(!u.attack&&u.focus==null&&!heroes.some(h=>distance(u,h)<2100)){delete paths[u.id];return false;}
  zombies.push(u);choosePatrol(run,u,heroes);return true;
 });
 const hot=sources(run.stock.cycle,clock);
 const cells=[...occupancy(run.parties.values())];
 // Rotate admission priority to avoid starving the same region at the shared undead budget.
 const first=cells.length?Math.floor(clock)%cells.length:0;
 for(let i=0;i<cells.length;i++){
  const [key,group]=cells[(first+i)%cells.length];
  if(zombies.length>=undeadBudget||clock<(cooldown.get(key)??0))continue;
  const anchor=group[Math.floor(random()*group.length)];
  const w=wave(group.length,clock,heatAt(hot,anchor));
  if(!w||group.every(u=>u.nextPack>clock))continue;
  const nearby=zombies.filter(u=>distance(u,anchor)<1500).length;
  const count=Math.min(w.size,w.cap-nearby,undeadBudget-zombies.length);
  if(count<=0)continue;
  const points=findPack(run,anchor,count,heroes,zombies,hot);
  let added=0;
  for(const pos of points){
   factory.state.time=Math.min(95,clock%600);
   const u=factory.live.spawnAt({...pos,bodyMod:random()<.5?'skeletal':'withered'});
   if(!u)continue;
   factory.state.units.pop();
   u.id=run.nextId++;delete u.menuSpawnTime;
   u.patrolHome={x:u.x,y:u.y};
   if(pos.exit)u.patrolExit=pos.exit;
   state.units.push(u);zombies.push(u);added++;
   startPatrol(run,u,anchor);
  }
  // Failed placement is deferred, not retried every simulation tick.
  cooldown.set(key,clock+(added?w.interval:3));
  if(added)for(const u of group)u.nextPack=clock+w.interval;
 }
}
