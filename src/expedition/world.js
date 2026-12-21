// One cell is a strategic waypoint. Only roads are used for the route preview.
export const W=36,H=48;
export function randomStream(seed){
 let x=seed>>>0;
 return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
}
export const col=i=>i%W,row=i=>Math.floor(i/W);
const cell=(x,y)=>y*W+x;
function neighbors(i){
 const x=col(i),y=row(i);
 return [x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1].filter(j=>j>=0);
}
export function route(world,start,end,building=false){
 const queue=[start],prev=new Int32Array(W*H).fill(-1);
 prev[start]=start;
 for(let k=0;k<queue.length;k++){
  const i=queue[k];
  if(i===end){
   const path=[end];
   while(path.at(-1)!==start)path.push(prev[path.at(-1)]);
   return path.reverse();
  }
  const next=neighbors(i);
  if(building&&((Math.floor(col(i)/4)+Math.floor(row(i)/4)+world.seed)%2))next.reverse();
  for(const j of next){
   if(prev[j]>=0||world.water.has(j)&&!world.bridges.has(row(j)))continue;
   if(building?world.blocked.has(j):!world.roads.has(j))continue;
   prev[j]=i;queue.push(j);
  }
 }
 return [];
}
export function generateWorld(seed){
 const rand=randomStream(seed),int=n=>Math.floor(rand()*n);
 const river=[],water=new Set(),roads=new Set(),blocked=new Set(),props=[],sites=[];
 const bridges=new Set([6+int(6),21+int(6),36+int(6)]);
 let x=15+int(6);
 for(let y=0;y<H;y++){
  if(!bridges.has(y+1)&&!bridges.has(y)&&!bridges.has(y-1))x=Math.max(12,Math.min(22,x+int(3)-1));
  river.push(x);water.add(cell(x,y));water.add(cell(x+1,y));
 }
 const world={seed,water,roads,blocked,bridges,river,props,sites};
 function add(name,kind,sprite,x,y){sites.push({name,kind,sprite,id:cell(x,y)});}
 add('Westwatch','start',10,3,6+int(3));
 add('Eastwatch','start',10,32,20+int(3));
 add('Southwatch','start',10,4,42);
 add('Far Gate','exit',11,31,5);
 add('Marsh Gate','exit',11,30,42);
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
 const reserved=i=>sites.some(s=>Math.abs(col(s.id)-col(i))<4&&Math.abs(row(s.id)-row(i))<4);
 const forest=sites.find(s=>s.sprite===1);
 for(let i=0;i<W*H;i++){
  if(Math.abs(col(i)-river[row(i)]-.5)<2.5||reserved(i)||bridges.has(row(i)))continue;

  const density=Math.hypot(col(i)-col(forest.id),row(i)-row(forest.id)) < 7 ? .35 : .12;
  if(rand()<density)blocked.add(i);
 }
 const hubs=[...bridges].map(y=>cell(river[y],y));
 const nodes=[...sites.map(s=>s.id),...hubs];
 // Connect each node to two nearby predecessors. Carve a corridor if rocks enclose a site.
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i],dist=b=>Math.hypot(col(a)-col(b),row(a)-row(b));
  for(const b of nodes.slice(0,i).sort((u,v)=>dist(u)-dist(v)).slice(0,2)){
   let path=route(world,a,b,true);
   if(!path.length)path=route({...world,blocked:new Set()},a,b,true);
   for(const j of path){blocked.delete(j);roads.add(j);}
  }
 }
 for(const id of blocked){
  const near=sites.find(s=>s.kind==='poi'&&Math.hypot(col(s.id)-col(id),row(s.id)-row(id))<8);
  const pool=({5:[8,8,8,0],6:[9,9,2,3],7:[3,1,3],1:[1,1,0]})[near?.sprite]||[0,1,0,3];
  props.push({id,sprite:pool[int(pool.length)],size:1.3+rand()*.85});
 }
 return world;
}
