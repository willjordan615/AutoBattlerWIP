// Outdoor caches are not hotspot rooms. Their props occupy the edge of an
// existing solid lot, while the search point is in the adjacent clearing.
export const searchSites=w=>[...w.rooms,...(w.stashes??[])];
export const searchLot=(site,width)=>site.outdoor?site.id:site.id-width;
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
  const kind=w.stashes.length%2?'cart':'camp';
  p.story=kind;
  w.stashes.push({id,lot:p.id,outdoor:true,kind,name:(kind==='camp'?'Abandoned camp ':'Supply cart ')+(1+Math.floor(w.stashes.length/2))});
  if(w.stashes.length===8)break;
 }
 for(const {p} of candidates.filter(({p})=>!p.story).slice(0,12))p.story='barricade';
}
