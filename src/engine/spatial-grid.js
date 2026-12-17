// Sparse numeric cell grid. Stable caller ordinals preserve original array
// order; nested numeric maps avoid allocating coordinate strings per query.
export function createSpatialGrid(points,cellSize=64){
 const columns=new Map(),locations=new Map();let cellCount=0,queryCache=null;
 function update(i,p){
  const x=Math.floor(p.x/cellSize),y=Math.floor(p.y/cellSize),old=locations.get(i);
  if(old&&Object.is(old.x,x)&&Object.is(old.y,y))return;
  // Candidate membership changes only when an ordinal enters/leaves a cell.
  queryCache?.clear();
  if(old){
   old.bucket.delete(i);
   if(!old.bucket.size){const col=columns.get(old.x);col.delete(old.y);cellCount--;if(!col.size)columns.delete(old.x);}
  }
  let col=columns.get(x);if(!col){col=new Map();columns.set(x,col);}
  let bucket=col.get(y);if(!bucket){bucket=new Set();col.set(y,bucket);cellCount++;}
  bucket.add(i);locations.set(i,{x,y,bucket});
 }
 for(let i=0;i<points.length;i++)update(i,points[i]);
 function fill(x0,x1,y0,y1,result,after=-1){
  result.length=0;
  // Nonfinite or very large envelopes fall back to all candidates.
  if(!Number.isSafeInteger(x0)||!Number.isSafeInteger(x1)||!Number.isSafeInteger(y0)||!Number.isSafeInteger(y1)||(x1-x0+1)*(y1-y0+1)>Math.max(64,cellCount*4)){
   for(const i of locations.keys())if(i>after)result.push(i);
  }else for(let x=x0;x<=x1;x++){
   const col=columns.get(x);if(!col)continue;
   for(let y=y0;y<=y1;y++){const bucket=col.get(y);if(bucket)for(const i of bucket)if(i>after)result.push(i);}
  }
  return result;
 }
 function queryInto(point,radius,result,after=-1){
  fill(Math.floor((point.x-radius)/cellSize),Math.floor((point.x+radius)/cellSize),Math.floor((point.y-radius)/cellSize),Math.floor((point.y+radius)/cellSize),result,after);
  if(result.length>1)result.sort((a,b)=>a-b);return result;
 }
 function query(point,radius,after=-1){return queryInto(point,radius,[],after);}
 // Private read-only candidate lists for order-independent consumers. Cache
 // cell envelopes, never actual distances, eligibility or line of sight.
 function candidates(point,radius){
  const x0=Math.floor((point.x-radius)/cellSize),x1=Math.floor((point.x+radius)/cellSize),y0=Math.floor((point.y-radius)/cellSize),y1=Math.floor((point.y+radius)/cellSize);
  const key=x0+','+x1+','+y0+','+y1;
  queryCache??=new Map();
  let result=queryCache.get(key);
  if(!result){
   if(queryCache.size>=4096)queryCache.clear();
   result=fill(x0,x1,y0,y1,[]);queryCache.set(key,result);
  }
  return result;
 }
 return {query,queryInto,update,candidates};
}
