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
  if(!water.has(lot)&&!bridges.has(row(lot))){blocked.add(lot);lots.add(lot);}
  const mix=({4:[4,0,4,8],5:[8,8,4,8],6:[2,9,9,2],7:[1,3,4,1],1:[0,1,1,0]})[s.sprite]||[0,1,3,0];
  for(const [k,offset] of [-W-1,-W+1,W-2,2*W+1].entries()){
   const id=s.id+offset;
   if(bridges.has(row(id))||Math.abs(col(id)-river[row(id)]-.5)<2.5)continue;
   blocked.add(id);outskirts.set(id,mix[k]);
  }
 }
 connectClearings(world);
 for(const id of blocked){
  if(lots.has(id))continue;
  const near=sites.find(s=>s.kind==='poi'&&Math.hypot(col(s.id)-col(id),row(s.id)-row(id))<8);
  const pool=({5:[8,8,8,0],6:[9,9,2,3],7:[3,1,3],1:[1,1,0]})[near?.sprite]||[0,1,0,3];
  props.push({id,sprite:outskirts.get(id)??pool[int(pool.length)],size:1.3+rand()*.85});
 }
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
function connectClearings(w){
 const queue=[w.sites[0].id],seen=new Set(queue);
 for(const i of queue)for(const j of adjacent(i)){
  if(open(w,j)&&!seen.has(j)){queue.push(j);seen.add(j);}
 }
 // Clear a passage toward the nearest unobstructed bridge row for isolated pockets.
 for(let i=0;i<W*H;i++)if(open(w,i)&&!seen.has(i)){
  const y=row(i),target=[...w.bridges].sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))[0];
  const edge=col(i)<w.river[y]?0:W-1;
  for(let x=Math.min(edge,col(i));x<=Math.max(edge,col(i));x++)w.blocked.delete(cell(x,y));
  for(let r=Math.min(y,target);r<=Math.max(y,target);r++)w.blocked.delete(cell(edge,r));
 }
}
