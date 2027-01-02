import {counts} from './encounter-actions.js';

// Stage all writes until both clones have completed. Authoritative fighters
// retain identity for parties, pending shots, player chassis and inventories.
export function stage(s,parts){
 const actors=new Map(),original=new Map(s.units.map(u=>[u.id,u]));
 const events=[],attacks=[],shots=[],deltas=[];
 for(const part of parts){
  if(part.units.length!==part.starts.length||part.starts[0]!==0||
     part.nextProjectileId!==s.nextProjectileId+part.shots.length)return;
  part.ids=new Map();
  for(const [i,u] of part.units.entries()){
   if(!original.has(u.id)||actors.has(u.id))return;
   actors.set(u.id,{u,part,i});
  }
 }
 // New instrumentation keys must be created in global execution order.
 // Replay locally on their first use.
 for(const [i,key] of counts.entries()){
  for(const part of parts)for(const [k,v] of Object.entries(part.counts[i]??{})){
   if(!Object.hasOwn(s[key]??{},k))return;
   deltas.push([s[key],k,v-s[key][k]]);
  }
 }
 let next=s.nextAttackId;
 for(const old of s.units){
  const row=actors.get(old.id);
  if(!row)return;
  const {part,i,u}=row;
  if(u.owner!==old.owner||!Number.isFinite(u.x)||!Number.isFinite(u.y))return;
  for(const k of ["goals","patrols"]){
   const goal=part[k]?.[u.id];
   if(goal&&u.objectivePlan?.point===goal)u.objectivePlan.point=s.exploration[k][u.id];
   if(goal&&u.navigation?.path)for(const [j,p] of u.navigation.path.entries())if(p===goal)u.navigation.path[j]=s.exploration[k][u.id];
  }
  if(u.engagementViability)Object.setPrototypeOf(u.engagementViability,null);
  for(const e of part.events.slice(part.starts[i],part.starts[i+1])){
   if(e.kind==='attackRelease'){
    if(e.sourceId!==u.id)return;
    part.ids.set(e.attackId,next++);
   }
   if(e.attackId!=null){
    if(!part.ids.has(e.attackId))return;
    e.attackId=part.ids.get(e.attackId);
   }
   events.push(e);
  }
 }
 for(const part of parts){
  if(part.ids.size!==part.nextAttackId-s.nextAttackId)return;
  const seen=new Set();
  for(const shot of part.shots){
   if(!shot.volley||!original.has(shot.source.id))return;
   shot.source=original.get(shot.source.id);
   if(!seen.has(shot.volley)){
    seen.add(shot.volley);
    if(!part.ids.has(shot.volley.attackId))return;
    shot.volley.attackId=part.ids.get(shot.volley.attackId);
   }
   shots.push(shot);
  }
  for(const a of part.attacks){
   if(!part.ids.has(a.attackId)||!original.has(a.source.id)||!original.has(a.target.id))return;
   a.attackId=part.ids.get(a.attackId);
   a.source=original.get(a.source.id);a.target=original.get(a.target.id);
   attacks.push(a);
  }
 }
 attacks.sort((a,b)=>a.attackId-b.attackId);
 shots.sort((a,b)=>a.volley.attackId-b.volley.attackId);
 return ()=>{
  for(const old of s.units){
   const {u}=actors.get(old.id);
   u.chassis=old.chassis;
   if(old.menuOutfitOverride)u.menuOutfitOverride=old.menuOutfitOverride;
   for(const k of Object.keys(old))if(!Object.hasOwn(u,k))delete old[k];
   Object.assign(old,u);
  }
  for(const [obj,k,d] of deltas)obj[k]+=d;
  for(const shot of shots){shot.id=s.nextProjectileId++;s.projectiles.push(shot);}
  s.nextAttackId=next;
  s.visualEvents.push(...events);
  return attacks;
 };
}
