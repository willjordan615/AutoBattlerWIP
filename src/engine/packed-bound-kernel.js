// Exact sweep-wide visibility proof. The union AABB of every legal probe
// and both opponent endpoints must miss every sight obstacle; ambiguous
// rows fall back to original geometry. Proofs are lazy, scoped per sweep.
// Exact data-oriented sweep kernel. One reusable battle-local numerical
// workspace; synchronous movement caller consumes it before another actor
// can borrow it. Actor-specific scoring and visibility remain authoritative.
import {clearLine} from './geometry.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {encounterPressure} from './targeting.js?v=engine-360-r16';
const workspaces=new WeakMap(),suffixSpaces=new WeakMap(),metrics=new WeakMap(),WIDTH=15,SUFFIX=5;
export function movementBoundMetrics(state){return metrics.get(state)??null;}
function counters(state){let m=metrics.get(state);if(!m){m={attempted:0,pruned:0,rowsSkipped:0};metrics.set(state,m);}return m;}
function workspace(state,n){
 let a=workspaces.get(state);
 if(!a||a.length<n*WIDTH){a=new Float64Array(Math.max(n,64)*WIDTH);workspaces.set(state,a);}
 return a;
}
export function packedBoundKernel(state,u,target,st,context,radius,step){
 const rows=context.enemyForecast,n=rows.length;
 if(context.enemyQuery||n<4)return null;
 const data=workspace(state,n),safety=Math.max(145,st.range*.95);
 let boundSafe=n>=24&&n<=2048&&Number.isFinite(step)&&Math.abs(step)<=100&&Number.isFinite(safety);
 const shapes=terrainLayer(state.arena,'sight');
 const usable=Number.isFinite(radius)&&radius>=0&&radius<=1e7&&Number.isFinite(u.x)&&Number.isFinite(u.y)&&Math.abs(u.x)<=1e7&&Math.abs(u.y)<=1e7&&
  shapes.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.w)&&Number.isFinite(o.h)&&o.w>=0&&o.h>=0&&Math.max(Math.abs(o.x),Math.abs(o.y),o.w,o.h)<=1e7&&(!o.shape||o.shape==='rect'||o.shape==='circle'&&o.w===o.h));
 const left=u.x-radius-1,right=u.x+radius+1,top=u.y-radius-1,bottom=u.y+radius+1;
 function proven(k){
  const x0=Math.min(left,data[k],data[k+2]),x1=Math.max(right,data[k],data[k+2]);
  const y0=Math.min(top,data[k+1],data[k+3]),y1=Math.max(bottom,data[k+1],data[k+3]);
  for(const o of shapes)if(!(x1<o.x-1||x0>o.x+o.w+1||y1<o.y-1||y0>o.y+o.h+1))return false;
  return true;
 }
 for(let i=0,k=0;i<n;i++,k+=WIDTH){
  const r=rows[i],e=r.e,s=r.es,f=r.future,aimed=r.aimed??(r.focus===u.id?1.25:1);
  if(!Number.isFinite(e.x)||!Number.isFinite(e.y)||!Number.isFinite(f.x)||!Number.isFinite(f.y)||
    !Number.isFinite(s.range)||!Number.isFinite(s.radius)||!Number.isFinite(s.damage)||!Number.isFinite(aimed)||!Number.isFinite(r.envelope)||
    Math.max(Math.abs(e.x),Math.abs(e.y),Math.abs(f.x),Math.abs(f.y))>1e7)return null;
  if(s.damage<0||s.damage>10000||aimed<0||aimed>2||s.range<0||s.range>1e5)boundSafe=false;
  data[k]=e.x;data[k+1]=e.y;data[k+2]=f.x;data[k+3]=f.y;
  data[k+4]=Math.max(1,s.range);data[k+5]=Math.max(1,s.range+s.radius+35);data[k+6]=Math.max(90,s.range+80);
  data[k+7]=s.damage;data[k+8]=aimed;data[k+9]=Math.max(safety+1,r.envelope);
  data[k+10]=e.x===f.x&&e.y===f.y?1:0;data[k+11]=e===target?1:0;data[k+12]=usable?0:-1;
 }
 // Distances from the actor give conservative bounds for every local step.
 // The one-micro-unit slack dwarfs coordinate rounding in the bounded domain.
 // Suffix sums are rounded outward below before they are used in pruning.
 let suffix=null;
 const motion=Math.abs(step)+1e-6;
 if(boundSafe&&usable){
  suffix=suffixSpaces.get(state);if(!suffix||suffix.length<(n+1)*SUFFIX){suffix=new Float64Array(Math.max(n+1,65)*SUFFIX);suffixSpaces.set(state,suffix);}
  suffix.fill(0,n*SUFFIX,(n+1)*SUFFIX);
  suffix[n*SUFFIX]=Infinity;suffix[n*SUFFIX+4]=1;
  for(let i=n-1;i>=0;i--){
   const k=i*WIDTH,j=i*SUFFIX,next=j+SUFFIX;
   const dx=u.x-data[k],dy=u.y-data[k+1],fx=u.x-data[k+2],fy=u.y-data[k+3],limit=data[k+9]+motion;
   if((Math.abs(dx)>limit||Math.abs(dy)>limit)&&(Math.abs(fx)>limit||Math.abs(fy)>limit)){
    for(let q=0;q<SUFFIX;q++)suffix[j+q]=suffix[next+q];
    data[k+13]=data[k+14]=NaN;continue;
   }
   const now=Math.hypot(dx,dy),soon=data[k+10]?now:Math.hypot(fx,fy);
   data[k+13]=now;data[k+14]=soon;
   const a=now+motion,b=soon+motion,near=Math.min(a,b);
   const lowerThreat=Math.max(0,1-near/data[k+5])*data[k+7]/25*data[k+8];
   const lowerApproach=(b<now-motion-3?Math.max(0,1-b/data[k+6])*.65:0)*data[k+7]/25;
   let lowerPressure=0;
   if(!(rows[i].e.hp<=0)&&near<=data[k+4]){
    data[k+12]=proven(k)?1:-1;
    if(data[k+12]===1){
    const reach=data[k+4],prox=d=>d<=reach?.6+.4*(1-d/reach):0;
    lowerPressure=(.75*prox(a)+.25*prox(b))*(rows[i].e.focus===u.id?1:.75);
    }
   }
   suffix[j]=Math.min(suffix[next],near<=safety?near:Infinity);
   suffix[j+1]=suffix[next+1]+lowerThreat;
   suffix[j+2]=suffix[next+2]+lowerApproach;
   suffix[j+3]=suffix[next+3]+lowerPressure;
   suffix[j+4]=suffix[next+4]&&(data[k+11]||a>90)?1:0;
  }
 }
 const evaluate=(point,loses)=>{
  const px=point.x,py=point.y;
  if(!Number.isFinite(px)||!Number.isFinite(py)||Math.abs(px)>1e7||Math.abs(py)>1e7)return null;
  const inside=usable&&px>=left&&px<=right&&py>=top&&py<=bottom;
  let nearest=Infinity,threat=0,approachingThreat=0,pressure=0,isolated=true;
  const bounded=!!(loses&&suffix&&inside&&Math.hypot(px-u.x,py-u.y)<=motion);
  const stats=bounded&&state.movementBoundMetrics?counters(state):null;
  if(stats)stats.attempted++;
  // Forward exact prefix + reverse lower suffix. Subtract a relative
  // 1e-9 padding from the nonnegative totals: far larger than the rounding
  // error of at most 2048 bounded nonnegative binary64 additions.
  const lower=(a,b)=>Math.max(0,a+b-(a+b+1)*1e-9);
  const reject=i=>{
   const j=i*SUFFIX;
   const result=loses({nearest:Math.min(nearest,suffix[j]),threat:lower(threat,suffix[j+1]),
    approachingThreat:lower(approachingThreat,suffix[j+2]),pressure:lower(pressure,suffix[j+3]),isolated:isolated&&!!suffix[j+4]});
   if(result&&stats){stats.pruned++;stats.rowsSkipped+=n-i;}return result;
  };
  if(bounded&&reject(0))return false;
  const half=n>>1,origin=!!suffix&&px===u.x&&py===u.y;
  for(let i=0,k=0;i<n;i++,k+=WIDTH){
   if(bounded&&i===half&&reject(i))return false;
   const dx=px-data[k],dy=py-data[k+1],fx=px-data[k+2],fy=py-data[k+3],bound=data[k+9];
   if((Math.abs(dx)>bound||Math.abs(dy)>bound)&&(Math.abs(fx)>bound||Math.abs(fy)>bound))continue;
   const now=origin?data[k+13]:Math.hypot(dx,dy),soon=origin?data[k+14]:data[k+10]?now:Math.hypot(fx,fy),near=Math.min(now,soon);
   const exposure=Math.max(0,1-near/data[k+5]);
   nearest=Math.min(nearest,now,soon);
   threat+=exposure*data[k+7]/25*data[k+8];
   approachingThreat+=(soon<now-3?Math.max(0,1-soon/data[k+6])*.65:0)*data[k+7]/25;
   const reach=data[k+4];
   if(!(now>reach&&soon>reach)){
    const row=rows[i],{e,es,future}=row;
    if(!(e.hp<=0)){
     if(inside&&data[k+12]===0)data[k+12]=proven(k)?1:-1;
     if(inside&&data[k+12]===1){
      const a=now<=reach?.6+.4*(1-now/reach):0,b=soon<=reach?.6+.4*(1-soon/reach):0;
      pressure+=(.75*a+.25*b)*(e.focus===u.id?1:.75);
     }else{
      if(!(soon>reach)&&row.forecastVisible===undefined)row.forecastVisible=clearLine(e,future,state.arena);
      pressure+=encounterPressure(state,u,point,e,es,now,soon,future,row.forecastVisible);
     }
    }
   }
   if(!data[k+11]&&!(now>90))isolated=false;
  }
  return {nearest,threat,approachingThreat,pressure,isolated};
 };
 evaluate.canPrune=!!suffix;return evaluate;
}
