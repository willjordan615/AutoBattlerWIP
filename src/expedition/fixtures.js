// Interactive scenery uses an existing solid prop lot and a legal adjacent
// clearing. No new collision, heat sites, loot stashes or simulation RNG.
export const fixtureTypes={
 well:{name:'Well',action:'Drink',cooldown:150,scene:'fixture-well'},
 campfire:{name:'Campfire',action:'Rest',cooldown:180,scene:'fixture-campfire'},
 shrine:{name:'Shrine',action:'Bless',cooldown:240,scene:'fixture-shrine'},
 bell:{name:'Challenge bell',action:'Ring: 3 waves',cooldown:240},
 rack:{name:'Equipment rack',action:'Equip',cooldown:300,scene:'fixture-rack'}
};
export const fixtureAction=site=>site?.bellReward?'Claim':fixtureTypes[site?.fixture]?.action;
export function placeFixtures(w,{W,H,open,col,row,randomStream}){
 const rand=randomStream(w.seed^0x6e2175),fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
 const used=new Set([...w.sites,...w.cottages,...w.stashes].map(s=>s.id));
 for(const r of w.rooms)for(const d of r.plan.doors)used.add(d.id);
 const gap=(a,b)=>Math.hypot(col(a)-col(b),row(a)-row(b));
 const candidates=w.props.filter(p=>{
  const id=p.id+W;
  return !p.story&&!p.settlement&&w.blocked.has(p.id)&&open(w,id)&&!used.has(id)&&!fields.has(id)&&!w.water.has(id)&&
   col(id)>1&&col(id)<W-2&&row(id)>1&&row(id)<H-2&&!w.bridges.has(row(id));
 }).map(p=>({p,id:p.id+W,rank:rand()}));
 w.fixtures=[];
 const add=(anchor,kind,max)=>{
  const choice=candidates.filter(q=>!q.p.fixture&&gap(q.id,anchor)<=max&&[...used].every(id=>gap(q.id,id)>1.1))
   .sort((a,b)=>gap(a.id,anchor)-gap(b.id,anchor)+a.rank-b.rank||a.id-b.id)[0];
  if(!choice)return;
  const {p,id}=choice,spec=fixtureTypes[kind];
  p.fixture=kind;used.add(id);
  w.fixtures.push({id,lot:p.id,outdoor:true,kind:'fixture',fixture:kind,name:spec.name});
 };
 // Every large settlement gets healing, recovery, protection, diversion
 // and equipment somewhere around its outskirts, subject to legal lots.
 const kinds=Object.keys(fixtureTypes);
 for(const [i,town] of (w.settlements??[]).entries())for(let j=0;j<kinds.length;j++)add(town.id,kinds[(i+j)%kinds.length],10);
 for(const kind of kinds)for(const town of w.settlements??[]){
  if(w.fixtures.filter(s=>s.fixture===kind).length>=2)break;
  add(town.id,kind,18);
 }
 // Watch posts get a nearby recovery stop where suitable.
 for(const post of w.sites.filter(s=>s.kind==='start'))add(post.id,'campfire',7);
}
export function fixtureStock(site,cycle){
 if(site.fixture!=='rack')return [];
 return [(site.id+cycle)%2?{name:'Iron gauntlets',kind:'damage',value:35}:{name:'Wayfarer boots',kind:'speed',value:35}];
}
