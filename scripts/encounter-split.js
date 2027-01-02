// Research harness only. Shadow results are never installed on a live world.
import {Worker,MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import {once} from 'node:events';
import {simulate} from './encounter-worker.js';
import {syncLivingAllies} from '../src/engine/stats.js?v=engine-360-r16';

// A conservative halo for these stock chassis. Join non-undead teammates,
// active contacts and distant projectile endpoints before balancing by size.
export function split(s){
 const units=s.units;
 if(s.zones.length||s.followthroughPending?.size||units.some(u=>u.cast||u.summonedBy!=null||
  u.owner===1&&u.chassis.mods.coordinated||!Number.isFinite(u.x)||!Number.isFinite(u.y)))return;
 const parent=new Map(units.map(u=>[u.id,u.id]));
 function root(i){while(parent.get(i)!==i)i=parent.get(i);return i;}
 function link(i,j){if(parent.has(j))parent.set(root(i),root(j));}
 for(let i=0;i<units.length;i++){
  const u=units[i];
  link(u.id,u.focus);link(u.id,u.attack?.targetId);
  for(let j=0;j<i;j++){
   const v=units[j],r=Math.max(1800,u.awarenessDistance??0,v.awarenessDistance??0,s.exploration.awarenessDistance??0);
   if(u.owner!==1&&u.owner===v.owner||Math.abs(u.x-v.x)<=r&&Math.abs(u.y-v.y)<=r)link(u.id,v.id);
  }
 }
 for(const p of s.projectiles){
  if(!parent.has(p.source.id)||!Number.isFinite(p.remaining))return;
  link(p.source.id,p.aimedAtId);
  for(const u of units)if(Math.hypot(u.x-p.x,u.y-p.y)<=p.remaining+1800)link(p.source.id,u.id);
 }
 const groups=new Map();
 for(const u of units){
  const key=root(u.id);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(u.id);
 }
 const sides=[new Set(),new Set()],weights=[0,0];
 for(const group of [...groups.values()].sort((a,b)=>b.length-a.length)){
  const k=Number(weights[0]>weights[1]);
  for(const id of group)sides[k].add(id);
  weights[k]+=group.length**2;
 }
 if(sides.some(ids=>!units.some(u=>ids.has(u.id)&&u.owner!==1)))return;
 return sides;
}

function snapshot({state:s,roster},ids,dt){
 const {arena,random,exploration,units,projectiles,visualEvents,...base}=s;
 const {canAttack,aggression,mayPursue,marches,...local}=exploration;
 const parties=new Map(),march=new Map();
 for(const [id,p] of roster){
  const {team,owner,directive,hostility,hostile,alerts,overrides,risk}=p;
  if(!team.some(u=>ids.has(u.id)))continue;
  parties.set(id,{runId:id,team,owner,directive,hostility,hostile,alerts,overrides,risk:{channels:risk.channels}});
  if(marches.has(owner))march.set(owner,marches.get(owner));
 }
 return {dt,parties,state:{...base,exploration:{...local,marches:march},
  units:units.filter(u=>ids.has(u.id)),projectiles:projectiles.filter(p=>ids.has(p.source.id))}};
}

function merge(s,parts){
 const order=new Map(s.units.map((u,i)=>[u.id,i]));
 const bySource=(a,b)=>order.get(a.sourceId)-order.get(b.sourceId);
 const releases=[],launches=[],events=[],impacts=[],units=[],projectiles=[],alerts=new Map();
 const damageDealt=s.damageDealt.slice();
 for(const p of parts){
  units.push(...p.units);
  for(const [id,a] of p.alerts)alerts.set(id,a);
  for(const u of p.units)damageDealt[u.owner]=p.damageDealt[u.owner];
  p.attacks=new Map();p.shots=new Map();
  for(const e of p.visualEvents)if(e.kind==='attackRelease')releases.push({...e,part:p});
  for(const e of p.launches)launches.push({...e,part:p});
 }
 releases.sort(bySource).forEach((e,i)=>e.part.attacks.set(e.attackId,s.nextAttackId+i));
 launches.sort(bySource).forEach((e,i)=>e.part.shots.set(e.id,s.nextProjectileId+i));
 for(const p of parts){
  for(const e of p.visualEvents){
   if(e.attackId!=null)e.attackId=p.attacks.get(e.attackId)??e.attackId;
   events.push(e);
  }
  for(const hit of p.impacts)impacts.push({id:p.shots.get(hit.id)??hit.id,event:hit.event});
  const seen=new Set();
  for(const shot of p.projectiles){
   shot.id=p.shots.get(shot.id)??shot.id;
   if(shot.volley&&!seen.has(shot.volley)){
    seen.add(shot.volley);
    shot.volley.attackId=p.attacks.get(shot.volley.attackId)??shot.volley.attackId;
   }
   projectiles.push(shot);
  }
 }
 for(const u of units)if(u.engagementViability)Object.setPrototypeOf(u.engagementViability,null);
 units.sort((a,b)=>order.get(a.id)-order.get(b.id));
 syncLivingAllies({units});
 projectiles.sort((a,b)=>a.id-b.id);
 const noise=events.filter(e=>e.kind==='attackRelease').sort(bySource)
  .concat(impacts.sort((a,b)=>a.id-b.id).map(h=>h.event));
 return {events,noise,units,projectiles,alerts,damageDealt,nextAttackId:s.nextAttackId+releases.length,
  nextProjectileId:s.nextProjectileId+launches.length};
}

export async function encounterPool(world){
 const {port1,port2}=new MessageChannel(),signal=new Int32Array(new SharedArrayBuffer(4));
 const worker=new Worker(new URL('./encounter-worker.js',import.meta.url),{
  workerData:{arena:world.arena,encounter:true,port:port2,signal},transferList:[port2]});
 let generation=0;
 await once(worker,'message');
 return {close(){port1.close();return worker.terminate();},run(dt){
  const sides=split(world.state);
  if(!sides)return;
  const id=++generation;
  worker.postMessage({id,job:snapshot(world,sides[0],dt)});
  const local=simulate(structuredClone(snapshot(world,sides[1],dt)),world.arena);
  Atomics.wait(signal,0,id-1,5000);
  const reply=receiveMessageOnPort(port1)?.message;
  if(reply?.id!==id||Atomics.load(signal,0)!==id||reply.error)throw Error(reply?.error??'Incomplete encounter');
  return merge(world.state,[reply.result,local]);
 }};
}
