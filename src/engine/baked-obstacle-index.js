// Static Extraction clearance broad phase. The actual wall intersection and
// fighter-radius geometry remain in physicalLineClear; other arenas fall back.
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
 indices.set(arena,{width,height,size,bins});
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
