// Conservative, stable-order spatial candidates for synchronous evaluations.
// Never share a position index across sequential engine mutations.
import {createSpatialGrid} from './spatial-grid.js?v=engine-360-r16';

const finitePoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const safePoint=p=>finitePoint(p)&&Math.abs(p.x)<1e12&&Math.abs(p.y)<1e12;
export function createOrderedProximity(points,{minimum=32,cellSize=96,minSpan=0}={}){
 if(points.length<minimum||!points.every(safePoint))return null;
 if(minSpan){
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const p of points){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}
  if(Math.max(maxX-minX,maxY-minY)<minSpan)return null;
 }
 const grid=createSpatialGrid(points,cellSize);
 const all=points.map((_,i)=>i);
 return {
  update(i,point){grid.update(i,point);},
  candidates(point,radius){
   if(!safePoint(point)||!Number.isFinite(radius)||radius<0||radius>1e12)return all;
   return grid.candidates(point,radius+1);
  },
  indices(point,radius,result){
   if(!safePoint(point)||!Number.isFinite(radius)||radius<0||radius>1e12)return all;
   return result?grid.queryInto(point,radius+1,result):grid.query(point,radius+1);
  }
 };
}
// Index both live and forecast positions. A row is retained if either endpoint
// could contribute. Use a broad maximum radius, then the caller's exact bound.
// Only invest in the two grids when the span is large enough for locality to
// matter; densely packed arenas retain their existing cheap ordered scan.
export function createEnvelopeQuery(rows,reach,{minimum=48}={}){
 if(rows.length<minimum)return null;
 let maxReach=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const row of rows){
  const r=reach(row);
  if(!Number.isFinite(r)||r<0||r>1e12||!safePoint(row.e)||!safePoint(row.future))return null;
  maxReach=Math.max(maxReach,r);
  for(const p of [row.e,row.future]){
   minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
   minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
  }
 }
 if(Math.max(maxX-minX,maxY-minY)<Math.max(288,maxReach*3))return null;
 const live=createOrderedProximity(rows.map(r=>r.e),{minimum:0});
 const future=createOrderedProximity(rows.map(r=>r.future),{minimum:0});
 const liveIndices=[],futureIndices=[];
 return point=>{
  if(!safePoint(point))return rows;
  const a=live.indices(point,maxReach,liveIndices),b=future.indices(point,maxReach,futureIndices),result=[];
  let i=0,j=0;
  while(i<a.length||j<b.length){
   const left=a[i]??Infinity,right=b[j]??Infinity,k=Math.min(left,right);
   result.push(rows[k]);
   if(left===k)i++;if(right===k)j++;
  }
  return result;
 };
}
