import {W,col,row,open} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';

// Walk connected streets out and back. Leave posts, the gate and bridge
// bottlenecks clear. Fixed direction order breaks ties reproducibly.
export function procession(world,site){
 const protectedSites=world.sites.filter(s=>s.kind==='start'||s.kind==='exit');
 const safe=id=>open(world,id)&&!world.water.has(id)&&protectedSites.every(s=>
  Math.hypot(col(id)-col(s.id),row(id)-row(s.id))>=4);
 if(!safe(site))return [];
 const seen=new Set([site]),queue=[[site]];
 let best=queue[0];
 for(const path of queue){
  const last=path.at(-1);
  if(path.length>best.length)best=path;
  if(best.length===5)break;
  for(const id of [last+1,last+W,last-1,last-W]){
   if(seen.has(id)||Math.abs(col(id)-col(last))>1||!safe(id))continue;
   seen.add(id);queue.push([...path,id]);
  }
 }
 return [...best,...best.slice(1,-1).reverse()].map(deploy);
}
