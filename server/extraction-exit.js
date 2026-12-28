// Gate channels and settlement are authoritative; each fighter exits independently.
import {hostile,defending} from './extraction-diplomacy.js';
import {deploy} from '../src/expedition/travel.js';
import {distance} from '../src/simulation.js';
import {physicalLineClear} from '../src/engine/navigation.js';

export const exitSeconds=5,exitRadius=45,contestRadius=180;
export function beginRun(p,time){
 p.risk={started:time,initial:p.team.length,escaped:0,dead:0,secured:0,lost:0,recovered:0,dropped:0,items:{},channels:new Map(),revision:0};
}
export function removeCargo(p,u,secure){
 const risk=p.risk,bag=p.bag,items=bag.items.filter(i=>i.looterId===u.id);
 bag.items=bag.items.filter(i=>i.looterId!==u.id);
 if(bag.patient===u){bag.patient=null;bag.until=0;}
 for(const i of items){
  bag.value-=i.value;
  if(i.kind==='potion'&&!i.consumed)bag.potions=Math.max(0,bag.potions-1);
  if(secure){
   risk.secured+=i.value;
   const name=i.name??i.kind;
   risk.items[name]=(risk.items[name]??0)+i.value;
  }else risk.lost+=i.value;
 }
}
export function casualties(p,dead){
 for(const u of dead){
  if(!p.team.includes(u))continue;
  p.risk.dead++;
  removeCargo(p,u,false);
  p.risk.channels.delete(u.id);
 }
}
export function gateStatus(p){
 const risk=p.risk;
 if(p.directive!=='Extract'||p.done)return null;
 const channels=[...risk.channels.values()];
 return {waiting:!risk.secured&&channels.some(c=>c.progress>=exitSeconds-1e-8),escaped:risk.escaped,remaining:p.team.length,channels:channels.map(({id,progress,blocked})=>({id,progress,blocked})),
  contested:channels.some(c=>c.blocked==='contested')};
}
function isEnemy(p,e){
 const enemy=p.roster.get(e.partyId);
 return enemy&&enemy.hostility!=='Passive'&&!e.extractionRun&&(hostile(enemy,p.runId)||defending(enemy,p.runId));
}
export const canExtract=p=>p.bag.value>0||p.risk.secured>0;
export function exitTick(p){
 const {risk,state,team}=p;
 const time=state.time;
 if(p.directive!=='Extract'||!canExtract(p)){risk.channels.clear();return 0;}
 const gate=deploy(p.world.sites.find(s=>s.kind==='exit').id),goals=state.exploration.goals;
 const escaped=[];
 for(const u of team){
  const old=risk.channels.get(u.id),goal=goals[u.id];
  if(!goal||distance(u,goal)>=exitRadius||distance(u,gate)>120){risk.channels.delete(u.id);continue;}
  // Hostile contacts must be alive, close and physically reachable. Neutral
  // squads do not contest; incoming attacks and damage reset the channel.
  const contested=state.units.some(e=>e.owner!==u.owner&&e.hp>0&&distance(e,u)<contestRadius&&
   (e.owner===1||isEnemy(p,e))&&physicalLineClear(e,u,p.arena,1));
  const hurt=old&&(u.hp<old.hp||(u.combatStats?.damageTaken??0)>old.damage);
  const stunned=u.stasisUntil>time||u.ricochetStunUntil>time;
  const blocked=contested?'contested':hurt?'hit':stunned?'stunned':old&&distance(u,old)>2?'moved':null;
  const start=blocked||!old||old.blocked?time:old.start;
  const progress=blocked?0:Math.min(exitSeconds,time-start);
  risk.channels.set(u.id,{id:u.id,x:u.x,y:u.y,hp:u.hp,damage:u.combatStats?.damageTaken??0,start,progress,blocked});
  if(progress+1e-8>=exitSeconds)escaped.push(u);
 }
 // Keep empty-handed fighters at the gate until the first carrier gets through.
 if(escaped.length&&!risk.secured&&!p.bag.items.some(i=>i.value>0&&escaped.some(u=>u.id===i.looterId)))return 0;
 for(const u of escaped){
  removeCargo(p,u,true);delete goals[u.id];risk.channels.delete(u.id);risk.escaped++;risk.revision++;
 }
 if(escaped.length){
  state.units=state.units.filter(u=>!escaped.includes(u));
  p.team=team.filter(u=>!escaped.includes(u));
 }
 return escaped.length;
}
export function riskReport(p,reason=p.done){
 const r=p.risk;
 return {runId:p.runId,reason,initial:r.initial,escaped:r.escaped,dead:r.dead,stranded:p.team.length,
  seconds:Math.max(0,Math.floor(p.state.time-r.started)),secured:r.secured,
  lost:r.lost+r.dropped+p.bag.value,recovered:r.recovered,items:Object.entries(r.items)};
}
export function finishRun(p,reason){
 if(p.done)return;
 p.done=reason;p.risk.channels.clear();p.risk.revision++;
 p.result=riskReport(p,reason);
}
