// Exact read-only pair facts for finite stationary actor coordinates.
// Stable row partition; each pair is written by only one executor.
import {segmentRect} from '../src/engine/geometry.js?v=engine-360-r16';
import {PROJECTILE_RADIUS} from '../src/engine/config.js?v=engine-360-r16';
export function fillPairFacts(points,distances,sight,obstacles,index=0,total=1){
 const n=points.length/3;
 for(let i=index;i<n;i+=total){
  if(!points[i*3+2])continue;
  const a={x:points[i*3],y:points[i*3+1]};
  for(let j=i;j<n;j++){
   if(!points[j*3+2])continue;
   const b={x:points[j*3],y:points[j*3+1]};
   const ab=i*n+j,ba=j*n+i,d=Math.hypot(a.x-b.x,a.y-b.y);
   distances[ab]=d;distances[ba]=d;
   if(obstacles.length){
    // Directional clipping order is retained; never assume visibility symmetry.
    for(const [p,q,k] of [[a,b,ab],[b,a,ba]]){
     let mask=1|2;
     for(const o of obstacles){
      if((mask&1)&&segmentRect(p,q,o,0))mask&=~1;
      if((mask&2)&&segmentRect(p,q,o,PROJECTILE_RADIUS))mask&=~2;
      if(!mask)break;
     }
     sight[k]=mask;
    }
   }
  }
 }
}
