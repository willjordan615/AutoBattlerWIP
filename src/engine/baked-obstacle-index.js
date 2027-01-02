import {terrainLayer} from './terrain.js?v=engine-360-r16';
// Static Extraction broad phase. Exact intersections stay in the original
// geometry routines. Unbaked and unsupported queries use the full scan.
const indices=new WeakMap(),MAX_QUERY_CELLS=48;

export function bakeObstacleIndex(arena){
 const {width,size,cells}=arena.routeGrid,height=cells.length/width;
 const bins=Array.from({length:cells.length},()=>[]);
 const walls=arena.obstacles;
 // Extraction's current terrain patches only obscure sight. Do not index a
 // map with additional movement/lethal terrain using the obstacle list alone.
 if(!Object.isFrozen(arena)||!Object.isFrozen(walls)||!walls.every(Object.isFrozen)||
    (arena.terrain&&(!Object.isFrozen(arena.terrain)||arena.terrain.some(o=>!Object.isFrozen(o)||o.properties||!Object.isFrozen(o.tags)||o.tags?.some(tag=>tag!=='obscure')))))return;
 for(const wall of walls){
  if(wall.shape==='circle'||![wall.x,wall.y,wall.w,wall.h].every(Number.isFinite)||wall.w<0||wall.h<0)return;
  const x0=Math.floor(wall.x/size),x1=Math.floor((wall.x+wall.w)/size);
  const y0=Math.floor(wall.y/size),y1=Math.floor((wall.y+wall.h)/size);
  if(x0<0||y0<0||x1>width||y1>height)return;
  for(let y=y0;y<=Math.min(height-1,y1);y++)for(let x=x0;x<=Math.min(width-1,x1);x++)bins[y*width+x].push(wall);
 }
 // terrainLayers places the original obstacles first. Keep every additional
 // region in each layer, including wheat and its close-contact exception.
 const extras={};
 for(const key of ['sight','projectiles','voluntary']){
  extras[key]=terrainLayer(arena,key).slice(walls.length);
 }
 const order=new Map(walls.map((wall,i)=>[wall,i]));
 indices.set(arena,{width,height,size,bins,extras,order});
}

export function bakedObstacleCandidates(arena,a,b,r){
 const index=indices.get(arena);
 if(!index||!Number.isFinite(r)||r<0||![a.x,a.y,b.x,b.y].every(Number.isFinite))return null;
 const {width,height,size,bins}=index,margin=r+1e-9;
 const x0=Math.floor((Math.min(a.x,b.x)-margin)/size),x1=Math.floor((Math.max(a.x,b.x)+margin)/size);
 const y0=Math.floor((Math.min(a.y,b.y)-margin)/size),y1=Math.floor((Math.max(a.y,b.y)+margin)/size);
 // Out-of-bounds and long/thick queries retain the reference full scan.
 if(x0<0||y0<0||x1>=width||y1>=height||(x1-x0+1)*(y1-y0+1)>MAX_QUERY_CELLS)return null;
 if(x0===x1&&y0===y1)return bins[y0*width+x0];
 const candidates=[];
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)for(const wall of bins[y*width+x])candidates.push(wall);
 return candidates;
}

export function bakedLineCandidates(arena,a,b,pad,key){
 const nearby=bakedObstacleCandidates(arena,a,b,pad);
 if(!nearby)return null;
 const {order,extras}=indices.get(arena);
 // Projectile ties favor the last contact in terrain order. Repeated walls
 // from neighboring cells cannot take part twice. Boolean lines need no sort.
 const walls=key==='projectiles'&&nearby.length>1?
  [...new Set(nearby)].sort((x,y)=>order.get(x)-order.get(y)):nearby;
 return extras[key].length?walls.concat(extras[key]):walls;
}
