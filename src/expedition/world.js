export const W=36,H=48;
export function randomStream(seed){
 let x=seed>>>0;
 return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
}
export const col=i=>i%W,row=i=>Math.floor(i/W);
const cell=(x,y)=>y*W+x;
export function generateWorld(seed){
 const rand=randomStream(seed),int=n=>Math.floor(rand()*n);
 const river=[],water=new Set(),blocked=new Set(),props=[],sites=[];
 const bridges=new Set([6+int(6),21+int(6),36+int(6)]);
 let x=15+int(6);
 for(let y=0;y<H;y++){
  if(!bridges.has(y+1)&&!bridges.has(y)&&!bridges.has(y-1))x=Math.max(12,Math.min(22,x+int(3)-1));
  river.push(x);water.add(cell(x,y));water.add(cell(x+1,y));
 }
 const world={seed,water,blocked,bridges,river,props,sites};
 function add(name,kind,sprite,x,y){sites.push({name,kind,sprite,id:cell(x,y)});}
 add('Westwatch','start',10,3,6+int(3));
 add('Eastwatch','start',10,32,20+int(3));
 add('Southwatch','start',10,4,42);
 const places=[['Hearthwick',4],['Barley Mill',5],['Old Crypt',6],['Fallen Keep',7],['Crooked Wood',1]];
 for(const [a,b] of [[7,16],[27,12],[7,30],[27,30],[16,39]]){
  const [name,sprite]=places.splice(int(places.length),1)[0];
  const y=b+int(3)-1;
  let px=a+int(5)-2;
  if(a===16)px=river[y]>=17?Math.max(13,river[y]-5):Math.min(21,river[y]+6);
  else if(a>16)px=Math.max(px,river[y]+5);
  add(name,'poi',sprite,px,y);
 }
 // Protect approach lanes, then grow clusters of real obstacles.
 const candidates=[];
 for(let y=19;y<=28;y++)for(let x=12;x<24;x++){
  if(Math.abs(x-river[y]-.5)<4)continue;
  if(sites.every(s=>Math.abs(col(s.id)-x)>=7||Math.abs(row(s.id)-y)>=6))candidates.push(cell(x,y));
 }
 const gate=candidates[int(candidates.length)];
 add('Crown Gate','exit',11,col(gate),row(gate));
 const reserved=i=>sites.some(s=>Math.abs(col(s.id)-col(i))<4&&Math.abs(row(s.id)-row(i))<4);
 const forest=sites.find(s=>s.sprite===1);
 for(let i=0;i<W*H;i++){
  if(col(i)===0||col(i)===W-1||Math.abs(col(i)-river[row(i)]-.5)<2.5||reserved(i)||bridges.has(row(i)))continue;

  const density=Math.hypot(col(i)-col(forest.id),row(i)-row(forest.id)) < 7 ? .35 : .12;
  if(rand()<density)blocked.add(i);
 }
 // Landmarks occupy the lot behind the rally clearing.
 const lots=new Set();
 const outskirts=new Map();
 for(const s of sites){
  const lot=s.id-W;
  if(!water.has(lot)&&(!bridges.has(row(lot))||s.kind==="poi")){blocked.add(lot);lots.add(lot);}
  const mix=({4:[4,0,4,8],5:[8,8,4,8],6:[2,9,9,2],7:[1,3,4,1],1:[0,1,1,0]})[s.sprite]||[0,1,3,0];
  for(const [k,offset] of [-W-1,-W+1,W-2,2*W+1].entries()){
   const id=s.id+offset;
   if(bridges.has(row(id))||Math.abs(col(id)-river[row(id)]-.5)<2.5)continue;
   blocked.add(id);outskirts.set(id,mix[k]);
  }
 }
 connectClearings(world,lots);
 for(const id of blocked){
  if(lots.has(id))continue;
  const near=sites.find(s=>s.kind==='poi'&&Math.hypot(col(s.id)-col(id),row(s.id)-row(id))<8);
  const pool=({5:[8,8,8,0],6:[9,9,2,3],7:[3,1,3],1:[1,1,0]})[near?.sprite]||[0,1,0,3];
  const sprite=outskirts.get(id)??pool[int(pool.length)];
  props.push({id,sprite:sprite===8?3:sprite,size:1.3+rand()*.85});
 }
 world.rooms=sites.filter(s=>s.sprite>=4&&s.sprite<=7);
 // Reuse solid lots with a clear southern approach. Keep the strategic grid intact.
 world.cottages=[];
 for(const site of sites.filter(s=>s.kind==='poi')){
  let best=null,range=9;
  for(const prop of props){
   const id=prop.id+W;
   if(!open(world,id)||water.has(id))continue;
   const d=Math.hypot(col(id)-col(site.id),row(id)-row(site.id));
   if(d>=range||[...sites,...world.cottages].some(s=>Math.hypot(col(id)-col(s.id),row(id)-row(s.id))<4))continue;
   best=prop;range=d;
  }
  if(!best)continue;
  props.splice(props.indexOf(best),1);
  const cottage={name:site.name+' Cottage',sprite:4,id:best.id+W,kind:'house'};
  world.cottages.push(cottage);world.rooms.push(cottage);
 }
 world.fields=plantFields(world);
 return world;
}

// Strategic passability only. No movement scripts or prescribed road network.
export function open(w,i){
 return i>=0&&i<W*H&&!w.blocked.has(i)&&(!w.water.has(i)||w.bridges.has(row(i)));
}
function adjacent(i){
 const x=col(i);
 return [i-W,i+W,x?i-1:-1,x<W-1?i+1:-1];
}
function connectClearings(w,lots){
 const start=w.sites[0].id,seen=new Set([start]);
 function flood(i){
  const queue=[i];seen.add(i);
  for(const a of queue)for(const b of adjacent(a)){
   if(open(w,b)&&!seen.has(b)){queue.push(b);seen.add(b);}
  }
 }
 flood(start);
 // Connect isolated clearings through removable scenery, never buildings or water.
 for(let i=0;i<W*H;i++){
  if(!open(w,i)||seen.has(i))continue;
  const queue=[i],parent=new Map([[i,-1]]);
  for(const a of queue){
   if(seen.has(a)){
    for(let j=a;j!==-1;j=parent.get(j))w.blocked.delete(j);
    flood(i);break;
   }
   for(const j of adjacent(a)){
    if(j<0||j>=W*H||parent.has(j)||lots.has(j)||w.water.has(j)&&!w.bridges.has(row(j)))continue;
    parent.set(j,a);queue.push(j);
   }
  }
 }
}

// Reserve open farmland near settlements, leaving gates and bridges clear.
function plantFields(w){
 const jitter=randomStream(w.seed^92789);
 const fields=[],used=new Set();
 for(const s of [...w.sites,...w.cottages])for(let dy=-3;dy<=1;dy++)for(let dx=-3;dx<=3;dx++)used.add(s.id+dy*W+dx);
 for(const sprite of [5,4,10,5,7,6]){
  const site=w.sites.find(s=>s.sprite===sprite);
  let best=null;
  for(let y=1;y<H-2;y++)for(let x=1;x<W-3;x++){
   const d=Math.hypot(x+1-col(site.id),y+.5-row(site.id))+jitter()*4;
   if(best&&d>=best.d)continue;
   const ids=[0,1,2,W,W+1,W+2].map(n=>cell(x,y)+n);
   if(ids.every(i=>open(w,i)&&!used.has(i)&&Math.abs(col(i)-w.river[row(i)]-.5)>2))
    best={x,y,d,ids};
  }
  if(!best)continue;
  for(const id of best.ids)for(const j of [id,...adjacent(id)])used.add(j);
  // Leave walkable furrows between distinct sight regions.
  const patches=best.ids.map((id,i)=>{
   const inset=1.5+((id+w.seed+i)%4)*.55;
   return {id,x:col(id)*20+inset,y:row(id)*20+2+(i%3)*.6,w:20-2*inset,h:15-(i%2)};
  });
  fields.push({x:best.x*20,y:best.y*20,w:60,h:40,id:best.ids[4],patches});
 }
 return fields;
}
