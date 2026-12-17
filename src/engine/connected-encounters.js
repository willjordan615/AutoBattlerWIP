// Connected-world partition for the open, basic-chassis diagnostic.
// World coordinates and actor references never change on a merge or split.
// Join radius covers local sight (200), one-hop allied reports (150+200),
// ordinary reach and a conservative fixed-step motion buffer. Retain existing
// group edges to a larger radius to avoid boundary oscillation.
import {createSpatialGrid} from './spatial-grid.js?v=engine-360-r16';

export const CONNECTED_JOIN=400,CONNECTED_LEAVE=480;
export function partitionConnectedEncounters(units,shots,previous=new Map()){
 const actors=units.filter(u=>u.hp>0);
 const nodes=[...actors,...shots],n=actors.length;
 const parent=Array.from({length:nodes.length},(_,i)=>i);
 function root(i){
  while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
  return i;
 }
 function join(a,b){
  a=root(a);b=root(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);
 }
 const grid=createSpatialGrid(nodes,CONNECTED_LEAVE),scratch=[];
 const actorIndex=new Map(actors.map((u,i)=>[u,i])),volleyIndex=new Map();
 for(let i=0;i<nodes.length;i++){
  const a=nodes[i],old=previous.get(a);
  grid.queryInto(a,CONNECTED_LEAVE,scratch,i);
  for(const j of scratch){
   const b=nodes[j],radius=old!==undefined&&old===previous.get(b)?CONNECTED_LEAVE:CONNECTED_JOIN;
   const dx=a.x-b.x,dy=a.y-b.y;
   if(dx*dx+dy*dy<=radius*radius)join(i,j);
  }
  if(i>=n){
   // All lanes share one volley, and living sources retain their references.
   // A shot with a dead source remains a world entity until resolved/expired.
   const source=actorIndex.get(a.source);
   if(source!==undefined)join(i,source);
   if(a.volley){
    const prior=volleyIndex.get(a.volley);
    if(prior!==undefined)join(i,prior);else volleyIndex.set(a.volley,i);
   }
  }
 }
 const byRoot=new Map(),membership=new Map();
 for(let i=0;i<nodes.length;i++){
  const r=root(i),node=nodes[i];
  let group=byRoot.get(r);
  if(!group){group={id:r<n?actors[r].id:-nodes[r].id,units:[],projectiles:[]};byRoot.set(r,group);}
  (i<n?group.units:group.projectiles).push(node);
  membership.set(node,group.id);
 }
 return {groups:[...byRoot.values()],membership};
}
