// Outdoor caches are not hotspot rooms. Their props occupy the edge of an
// existing solid lot, while the search point is in the adjacent clearing.
import {scenerySources} from './scenery-loot.js?v=scavenge1';
export const outdoorSites=w=>[...(w.stashes??[]),...(w.fixtures??[]),...scenerySources(w).sites];
export const searchSites=w=>[...w.rooms,...outdoorSites(w)];
export const searchLot=(site,width)=>site.outdoor?site.id:site.id-width;
// Eight existing reward slots: discoveries change the setting, not the economy.
const discoveries=[['camp','Abandoned camp'],['cart','Supply cart'],
 ['expedition','Lost expedition'],['hidden','Hidden store'],
 ['camp','Abandoned camp'],['cart','Supply cart'],
 ['grave','Disturbed grave'],['hidden','Hidden store']];
export const advertised=site=>site.kind!=='hidden'&&site.kind!=='fixture'&&site.kind!=='scavenge';
export const knownSites=(w,caches)=>searchSites(w).flatMap(s=>{
 if(advertised(s))return [s];
 const c=caches.find(c=>c.center.id===s.id);
 return c?[s.fixture==='bell'?{...s,bellReward:c.bellReward,bellPhase:c.bellPhase,bellRemaining:c.bellRemaining}:s]:[];
});
export function placeStories(w,{W,H,open,randomStream,col,row}){
 const rand=randomStream(w.seed^0x5ca71e),fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
 const candidates=w.props.filter(p=>{
  const id=p.id+W;
  return row(id)>2&&row(id)<H-3&&col(id)>2&&col(id)<W-3&&open(w,id)&&!w.water.has(id)&&!fields.has(id)&&
   !w.bridges.has(row(id))&&[...w.sites,...w.cottages].every(s=>Math.hypot(col(s.id)-col(id),row(s.id)-row(id))>4);
 }).map(p=>({p,rank:rand()})).sort((a,b)=>a.rank-b.rank);
 w.stashes=[];
 for(const {p} of candidates){
  const id=p.id+W;
  if(w.stashes.some(s=>Math.hypot(col(s.id)-col(id),row(s.id)-row(id))<7))continue;
  const [kind,label]=discoveries[w.stashes.length];
  p.story=kind;
  w.stashes.push({id,lot:p.id,outdoor:true,kind,name:label+' '+(1+w.stashes.filter(s=>s.kind===kind).length)});
  if(w.stashes.length===8)break;
 }
 for(const [i,{p}] of candidates.filter(({p})=>!p.story).slice(0,12).entries())
  p.story=['barricade','grave','vigil'][i%3];
}

