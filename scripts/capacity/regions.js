// Shadow only. These are candidate scheduling groups, never combat or visibility rules.
import {sightRadius} from '../../src/expedition/cover.js';

import {noiseRadius} from '../../server/extraction-presence.js';
import {stats} from '../../src/engine/stats.js';

const buffer=160; // Experimental allowance for approach between planning samples.
export function regionPlanner({holdSeconds=1}={}){
 const recent=new Map();
 let previous=-Infinity;
 return function plan(state){
  const now=state.time;
  if(now<previous)recent.clear();
  previous=now;
  const actors=state.units.filter(u=>u.hp>0).sort((a,b)=>a.id-b.id);
  const nodes=actors.map(u=>({x:u.x,y:u.y,reach:Math.max(sightRadius,noiseRadius,u.chassis?stats(u).range:0,u.awarenessDistance??0,u.orderRange??0),unit:u}));
  for(const shot of state.projectiles)nodes.push({x:shot.x,y:shot.y,reach:shot.radius+shot.remaining,shot});
  for(const zone of state.zones)nodes.push({x:zone.x,y:zone.y,reach:zone.radius,zone});
  const parent=nodes.map((_,i)=>i);
  function root(i){
   while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}
   return i;
  }
  function link(i,j){
   if(j===undefined)return;
   const a=root(i),b=root(j);
   parent[Math.max(a,b)]=Math.min(a,b);
  }
  const ids=new Map(actors.map((u,i)=>[u.id,i])),teams=new Map(),volleys=new Map();
  function together(map,key,i){
   if(key==null)return;
   if(map.has(key))link(i,map.get(key));else map.set(key,i);
  }
  for(const [i,node] of nodes.entries()){
   const {unit:u,shot,zone}=node;
   if(![node.x,node.y,node.reach].every(Number.isFinite)||node.reach<0)throw Error('Invalid region footprint');
   if(u){
    // Unrelated undead share owner 1. Keep actual parties and summons together.
    if(u.owner!==1)together(teams,u.owner,i);
    for(const id of [u.summonedBy,u.focus,u.attack?.targetId,u.cast?.targetId,u.cast?.enemyId,u.hookPull?.sourceId,
     u.guardUntil>now?u.lastAttacker:null])link(i,ids.get(id));
   }else{
    link(i,ids.get((shot??zone).source?.id));
    if(shot){link(i,ids.get(shot.aimedAtId));together(volleys,shot.volley,i);}
   }
   // Deliberately exhaustive reference for later spatial index comparisons.
   for(let j=0;j<i;j++){
    const other=nodes[j];
    const reach=(u&&other.unit?Math.max(node.reach,other.reach):node.reach+other.reach)+buffer;
    if((node.x-other.x)**2+(node.y-other.y)**2>reach**2)continue;
    link(i,j);
    if(u&&other.unit&&holdSeconds>0)recent.set(other.unit.id+':'+u.id,{a:other.unit.id,b:u.id,until:now+holdSeconds});
   }
  }
  for(const [key,{a,b,until}] of recent){
   if(until<=now||!ids.has(a)||!ids.has(b))recent.delete(key);
   else link(ids.get(a),ids.get(b));
  }
  const groups=new Map();
  for(const [i,n] of nodes.entries()){
   const key=root(i);
   if(!groups.has(key))groups.set(key,{actors:[],owners:new Set(),shots:0,zones:0});
   const group=groups.get(key);
   if(n.unit){
    group.actors.push(n.unit.id);
    if(n.unit.owner!==1)group.owners.add(n.unit.owner);
   }else if(n.shot)group.shots++;else group.zones++;
  }
  return [...groups.values()].map(g=>({...g,owners:[...g.owners].sort((a,b)=>a-b)}));
 };
}
