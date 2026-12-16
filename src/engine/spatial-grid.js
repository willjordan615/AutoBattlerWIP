// Sparse uniform grid of point centers. Keys are stable caller ordinals;
// queries are conservative rectangles, not geometric contact decisions.
// Results retain original array order, including after moving an entry.
export function createSpatialGrid(points,cellSize=64){
 const cells=new Map(),locations=new Map();
 const key=(x,y)=>x+','+y;
 const cellOf=p=>key(Math.floor(p.x/cellSize),Math.floor(p.y/cellSize));
 function update(i,p){
  const next=cellOf(p),old=locations.get(i);
  if(next===old)return;
  if(old!==undefined){const bucket=cells.get(old);bucket.delete(i);if(!bucket.size)cells.delete(old);}
  if(!cells.has(next))cells.set(next,new Set());
  cells.get(next).add(i);locations.set(i,next);
 }
 for(let i=0;i<points.length;i++)update(i,points[i]);
 function query(point,radius,after=-1){
  const x0=Math.floor((point.x-radius)/cellSize),x1=Math.floor((point.x+radius)/cellSize);
  const y0=Math.floor((point.y-radius)/cellSize),y1=Math.floor((point.y+radius)/cellSize);
  const result=[];
  // Nonfinite or very large query envelopes fall back to all candidates.
  if(![x0,x1,y0,y1].every(Number.isSafeInteger)||(x1-x0+1)*(y1-y0+1)>Math.max(64,cells.size*4)){
   for(const i of locations.keys())if(i>after)result.push(i);
  }else for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const bucket=cells.get(key(x,y));if(bucket)for(const i of bucket)if(i>after)result.push(i);
  }
  return result.sort((a,b)=>a-b);
 }
 return {query,update};
}
