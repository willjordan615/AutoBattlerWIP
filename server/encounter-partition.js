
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
 return weights[0]>=weights[1]?sides:sides.reverse();
}

export function snapshot({state:s,roster},ids,dt){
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
  visualEvents:[],units:units.filter(u=>ids.has(u.id)),projectiles:projectiles.filter(p=>ids.has(p.source.id))}};
}

