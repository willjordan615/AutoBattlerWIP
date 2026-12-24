// Compose a cosmetic, seeded road network on the finished authoritative layout.
// Paths never clear collision, replace cover, or prescribe how fighters move.
export function composeSettlements(w,{W,H,open,col,row}){
 const fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
 const walk=id=>open(w,id)&&!fields.has(id);
 const roads=[],network=new Set();
 const add=(ids,kind,door=null)=>{
  if(!ids.length)return;
  roads.push({ids,kind,door});
  for(const id of ids)network.add(id);
 };
 // Eight-way search, forbidding corner cuts even on concealed ground.
 // Ordered, bounded once per destination; no runtime pathfinding or new RNG.
 function connect(start,kind,door=null){
  if(!walk(start))return;
  const parent=new Int32Array(W*H).fill(-2),queue=[start];
  parent[start]=-1;
  for(const id of queue){
   if(network.has(id)){
    const path=[];
    for(let n=id;n!==-1;n=parent[n])path.push(n);
    add(path.reverse(),kind,door);return;
   }
   const x=col(id),y=row(id);
   for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){
    if(x+dx<0||x+dx>=W||y+dy<0||y+dy>=H)continue;
    const n=id+dy*W+dx;
    if(parent[n]!==-2||!walk(n))continue;
    if(dx&&dy&&(!walk(id+dx)||!walk(id+dy*W)))continue;
    parent[n]=id;queue.push(n);
   }
  }
 }
 // Crossings form the spine; connect each new crossing before adding its deck.
 for(const y of w.bridges){
  const x=w.river[y],ids=[-1,0,1,2].map(dx=>y*W+x+dx);
  if(!ids.every(walk))continue;
  if(network.size)connect(ids[0],'road');
  add(ids,'road');
 }
 // Largest landmarks, watches and exit get cart tracks. Footpaths reach ruins,
 // small houses and each actual door, not the obsolete south-facing clearing.
 for(const s of w.sites){
  if(s.plan)for(const d of s.plan.doors)connect(d.id,'road',{lot:s.plan.lot,id:d.id});
  else connect(s.id,s.kind==='ruin'||s.sprite===1?'trail':'road');
 }
 for(const s of w.cottages)for(const d of s.plan.doors)connect(d.id,s.settlement&&['Market','Inn','Infirmary'].includes(s.role)?'road':'trail',{lot:s.plan.lot,id:d.id});
 w.roads=roads;

 // Dress existing solid lots instead of placing new blockers on open ground.
 // Do not reuse story props, search lots, or any of the wheat concealment.
 const village=w.sites.find(s=>s.sprite===4),mill=w.sites.find(s=>s.sprite===5);
 const crypt=w.sites.find(s=>s.sprite===6),keep=w.sites.find(s=>s.sprite===7);
 const ruins=w.sites.filter(s=>s.kind==='ruin');
 const distance=(a,b)=>Math.hypot(col(a)-col(b),row(a)-row(b));
 const claimed=new Set();
 function dress(kind,anchors,count,range){
  for(const anchor of anchors){
   const candidates=w.props.filter(p=>!p.story&&!claimed.has(p.id)&&w.blocked.has(p.id)&&
    distance(p.id,anchor)<=range).sort((a,b)=>distance(a.id,anchor)-distance(b.id,anchor)||a.id-b.id);
   for(const p of candidates.slice(0,count)){p.settlement=kind;claimed.add(p.id);}
  }
 }
 dress('grave',[crypt.id],5,6);
 dress('ruin',[keep.id,...ruins.map(s=>s.id)],3,5);
 dress('orchard',[village.id,mill.id],4,6);
 dress('garden',[village.id,...w.cottages.slice(0,3).map(s=>s.id)],2,5);
 for(const town of w.settlements??[]){
  const homes=w.rooms.filter(r=>r.settlement===town.id&&['Market','Inn','Infirmary'].includes(r.role));
  dress('garden',homes.map(r=>r.id),1,3);
 }
}

