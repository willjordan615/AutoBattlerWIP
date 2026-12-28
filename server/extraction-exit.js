// Gate channels and settlement are authoritative; each fighter exits independently.
import {exitSeconds} from '../src/expedition/exit-rules.js';
import {deploy} from '../src/expedition/travel.js';
import {distance} from '../src/simulation.js';

export {exitSeconds};
export const exitRadius=45;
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
 const channels=Array.from(risk.channels.values(),({id,progress})=>({id,progress}));
 return {waiting:!risk.secured&&channels.some(c=>c.progress>=exitSeconds),
  escaped:risk.escaped,remaining:p.team.length,channels};
}
export const canExtract=p=>p.bag.value>0||p.risk.secured>0;
export function exitTick(p){
 const {risk,state,team}=p;
 const time=state.time;
 if(p.directive!=='Extract'||!canExtract(p)){risk.channels.clear();return 0;}
 const gate=deploy(p.world.sites.find(s=>s.kind==='exit').id),goals=state.exploration.goals;
 const escaped=[];
 for(const u of team){
  // Check arrival only once. Forced movement and combat cannot undo it.
  let channel=risk.channels.get(u.id);
  if(!channel){
   const goal=goals[u.id];
   if(!goal||distance(u,goal)>=exitRadius||distance(u,gate)>120)continue;
   channel={id:u.id,start:time,progress:0};
   risk.channels.set(u.id,channel);
  }
  const elapsed=time-channel.start;
  channel.progress=elapsed+1e-8>=exitSeconds?exitSeconds:elapsed;
  if(channel.progress===exitSeconds)escaped.push(u);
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
