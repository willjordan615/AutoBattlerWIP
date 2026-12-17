// Sparse numeric cell grid. Stable caller ordinals preserve original array
// order; nested numeric maps avoid allocating coordinate strings per query.
export function createSpatialGrid(points,cellSize=64){
 const columns=new Map(),locations=new Map();let cellCount=0;
 function update(i,p){
  const x=Math.floor(p.x/cellSize),y=Math.floor(p.y/cellSize),old=locations.get(i);
  if(old&&Object.is(old.x,x)&&Object.is(old.y,y))return;
  if(old){
   old.bucket.delete(i);
   if(!old.bucket.size){const col=columns.get(old.x);col.delete(old.y);cellCount--;if(!col.size)columns.delete(old.x);}
  }
  let col=columns.get(x);if(!col){col=new Map();columns.set(x,col);}
  let bucket=col.get(y);if(!bucket){bucket=new Set();col.set(y,bucket);cellCount++;}
  bucket.add(i);locations.set(i,{x,y,bucket});
 }
 for(let i=0;i<points.length;i++)update(i,points[i]);
 function queryInto(point,radius,result,after=-1){
  result.length=0;
  const x0=Math.floor((point.x-radius)/cellSize),x1=Math.floor((point.x+radius)/cellSize);
  const y0=Math.floor((point.y-radius)/cellSize),y1=Math.floor((point.y+radius)/cellSize);
  // Nonfinite or very large envelopes fall back to all candidates.
  if(!Number.isSafeInteger(x0)||!Number.isSafeInteger(x1)||!Number.isSafeInteger(y0)||!Number.isSafeInteger(y1)||(x1-x0+1)*(y1-y0+1)>Math.max(64,cellCount*4)){
   for(const i of locations.keys())if(i>after)result.push(i);
  }else for(let x=x0;x<=x1;x++){
   const col=columns.get(x);if(!col)continue;
   for(let y=y0;y<=y1;y++){const bucket=col.get(y);if(bucket)for(const i of bucket)if(i>after)result.push(i);}
  }
  result.sort((a,b)=>a-b);return result;
 }
 function query(point,radius,after=-1){return queryInto(point,radius,[],after);}
 return {query,queryInto,update};
}
