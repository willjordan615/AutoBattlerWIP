// Frozen, independent-owner movement/threat fields. Only normal tactical
// deliberation consumes samples; emergency and physical decisions stay live.
import {stats} from './stats.js?v=engine-360-r16';
import {STEP} from './config.js?v=engine-360-r16';
import {clearLine,movementLine} from './geometry.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {createSpatialGrid} from './spatial-grid.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';

export const FIELD_ROW=18,FIELD_VALUES=5,FIELD_SAMPLES=34,FIELD_SCALE=1024,FIELD_RECT=4;
// Nearest (10 bits), risk (11 bits), near ordinal+1 (11 bits) fit one i32.
export const packFieldMeta=(nearest,risk,nearId)=>(nearest&1023)|((risk&2047)<<10)|(((nearId+1)&2047)<<21);
export const unpackFieldMeta=word=>({nearest:word&1023,risk:(word>>>10)&2047,nearId:(word>>>21)-1});
const Q=FIELD_SCALE,round=Math.round,div=(a,b)=>Math.trunc(a/b),clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
export function packMovementFrame(state,frame){
 if(!frame||frame.tick!==state.tick+1)return null;
 const sight=terrainLayer(state.arena,'sight');
 // Unknown/circular sight geometry uses the existing live scorer.
 if(sight.length>128||sight.some(o=>o.shape==='circle'||![o.x,o.y,o.x+o.w,o.y+o.h].every(v=>finite(v,-2000,18000))))return null;
 const rects=new Int32Array(sight.length*FIELD_RECT);
 for(let i=0;i<sight.length;i++){const o=sight[i];rects.set([round(o.x),round(o.y),round(o.x+o.w),round(o.y+o.h)],i*FIELD_RECT);}
 const data=new Int32Array(frame.n*FIELD_ROW);
 for(let i=0;i<frame.n;i++){
  const u=frame.units[i],st=stats(u),dir=u.intent||{x:0,y:0};
  if(!finite(st.speed,0,500)||!finite(st.radius,0,100)||!finite(st.range,0,1000)||!finite(st.damage,0,500)||!finite(dir.x,-2,2)||!finite(dir.y,-2,2))return null;
  const f45={x:u.x+dir.x*st.speed*.45,y:u.y+dir.y*st.speed*.45};
  let f90={x:clip(u.x+dir.x*st.speed*.9,20+st.radius,arenaRight(state.arena)-st.radius),y:clip(u.y+dir.y*st.speed*.9,20+st.radius,arenaBottom(state.arena)-st.radius)};
  if(!movementLine(u,f90,state.arena,st.radius))f90=u;
  if(![f45.x,f45.y,f90.x,f90.y].every(v=>finite(v,-2000,18000)))return null;
  data.set([round(u.x),round(u.y),Number(u.hp>0&&!(u.stasisUntil>state.time+STEP)),frame.ordinals.get(u.focus)??-1,
   round(st.damage),Math.max(1,round(st.range)),round(st.radius),round(st.speed),round(f45.x),round(f45.y),round(f90.x),round(f90.y),
   Number(clearLine(u,f45,state.arena)),Math.max(5,Math.ceil(st.speed*STEP+3)),Math.max(12,Math.ceil(st.speed*.45+4)),Number(u.hp>0),round(u.x+dir.x*st.speed*STEP*.8),round(u.y+dir.y*st.speed*STEP*.8)],i*FIELD_ROW);
 }
 return {n:frame.n,data,rects,arena:state.arena};
}

export function fieldPoint(data,a,k){
 const small=k<9,idx=small?k:k-9,side=small?3:5,spacing=data[a+(small?13:14)],center=small?1:2;
 return [data[a]+(idx%side-center)*spacing,data[a+1]+(Math.floor(idx/side)-center)*spacing];
}
export function fieldNearby(data,a,b){
 const span=2*data[a+14]+Math.max(145,div(data[a+5]*95,100),data[b+5]+data[b+6]+108,data[a+6]+data[b+6]+30);
 const x=data[a],y=data[a+1];
 return (Math.abs(x-data[b])<=span&&Math.abs(y-data[b+1])<=span)||
  (Math.abs(x-data[b+8])<=span&&Math.abs(y-data[b+9])<=span)||
  (Math.abs(x-data[b+10])<=span&&Math.abs(y-data[b+11])<=span)||
  (Math.abs(x-data[b+16])<=span&&Math.abs(y-data[b+17])<=span);
}
// Integer segment vs axis-aligned rectangle (separating axes). Coordinates
// bounded on pack; signed cross products fit i32 on both backends.
export function fieldClear(rects,x,y,ex,ey){
 const dx=ex-x,dy=ey-y;
 for(let i=0;i<rects.length;i+=4){
  const l=rects[i],t=rects[i+1],r=rects[i+2],b=rects[i+3];
  if(Math.max(x,ex)<l||Math.min(x,ex)>r||Math.max(y,ey)<t||Math.min(y,ey)>b)continue;
  const c0=dx*(t-y)-dy*(l-x),c1=dx*(b-y)-dy*(l-x),c2=dx*(t-y)-dy*(r-x),c3=dx*(b-y)-dy*(r-x);
  if(Math.min(c0,c1,c2,c3)<=0&&Math.max(c0,c1,c2,c3)>=0)return false;
 }
 return true;
}
const root=(dx,dy)=>Math.floor(Math.sqrt(dx*dx+dy*dy));
const prox=(d,reach)=>d<=reach?Q-div(4*Q*d,10*reach):0;
const unit=(d,v)=>div(v*Q,Math.max(1,d));
export function fieldBin(dx,dy){
 const x=Math.abs(dx),y=Math.abs(dy)*1000;
 const k=y<=x*199?0:y<=x*668?1:y<=x*1497?2:y<=x*5027?3:4;
 return dx>=0?(dy>=0?k:(16-k)%16):(dy>=0?8-k:8+k);
}
const makeBins=()=>({p:new Int32Array(16),x:new Int32Array(16),y:new Int32Array(16),id:new Int32Array(16)});
function sample(data,rects,a,x,y,near,bins,out,offset){
 const safety=Math.max(145,div(data[a+5]*95,100));let nearest=safety,threat=0,approach=0,pressure=0,nearId=0,crowd=0;
 bins.p.fill(0);bins.id.fill(2147483647);
 if(data[a+2])for(const j of near){
  const b=j*FIELD_ROW;
  if(data[b+15]){const cx=data[b+16]-x,cy=data[b+17]-y,limit=data[a+6]+data[b+6]+30;if(Math.abs(cx)<limit&&Math.abs(cy)<limit)crowd+=Math.max(0,limit-root(cx,cy));}
  if(!data[b+2])continue;
  const dx=data[b]-x,dy=data[b+1]-y,fx=data[b+8]-x,fy=data[b+9]-y,gx=data[b+10]-x,gy=data[b+11]-y;
  const reach=data[b+5],radius=data[b+6],dmg=data[b+4],aimed=data[b+3]===a/FIELD_ROW;
  const bound=Math.max(safety,reach+radius+108);
  if((Math.abs(dx)>bound||Math.abs(dy)>bound)&&(Math.abs(fx)>bound||Math.abs(fy)>bound)&&(Math.abs(gx)>bound||Math.abs(gy)>bound))continue;
  const now=root(dx,dy),soon=root(fx,fy),d=Math.min(now,soon);
  nearest=Math.min(nearest,d);
  const exposure=Math.max(0,Q-div(d*Q,reach+radius+35));
  threat+=div(exposure*dmg*(aimed?5:4),100);
  if(soon<now-3)approach+=div(Math.max(0,Q-div(soon*Q,Math.max(90,reach+80)))*dmg*65,2500);
  if(now<=reach||soon<=reach){
   if(fieldClear(rects,x,y,data[b],data[b+1])){
    const future=data[b+12]&&fieldClear(rects,x,y,data[b+8],data[b+9])?prox(soon,reach):0;
    pressure+=div((3*prox(now,reach)+future)*(aimed?4:3),16);
   }
  }
  if(now<=90)nearId=nearId===0?j+1:-1;
  const encReach=reach+radius+12,soon90=root(gx,gy);
  let p=0,vx=dx,vy=dy,len=now;
  if(now<encReach+20&&fieldClear(rects,x,y,data[b],data[b+1]))p=clip(div((encReach+20-now)*Q,45),0,Q);
  if(soon90<now-3&&soon90<encReach+95){
   const predicted=clip(Q-div(Math.max(0,soon90-encReach)*Q,95),0,Q);
   if(predicted>p&&fieldClear(rects,x,y,data[b+10],data[b+11])){p=predicted;vx=gx;vy=gy;len=soon90;}
  }
  if(!p||!len)continue;
  const k=fieldBin(vx,vy);
  if(p>bins.p[k]||(p===bins.p[k]&&j<bins.id[k])){
   bins.p[k]=p;bins.id[k]=j;bins.x[k]=unit(len,vx);bins.y[k]=unit(len,vy);
  }
 }
 let risk=0;
 for(let i=0;i<16;i++)if(bins.p[i])for(let j=i+1;j<16;j++)if(bins.p[j]){
  const sep=clip(div((256-div(bins.x[i]*bins.x[j]+bins.y[i]*bins.y[j],Q))*4,5),0,Q);
  risk=Math.max(risk,div(sep*Math.min(bins.p[i],bins.p[j]),Q));
 }
 out[offset]=packFieldMeta(nearest,risk,nearId);out[offset+1]=threat;out[offset+2]=approach;out[offset+3]=pressure;out[offset+4]=crowd;
}
// Reuse scratch across rows. Every sample is bit-identical to the eager grid.
export function createMovementRowKernel(frame,{spatial=true}={}){
 const {data,rects,n}=frame,bins=makeBins(),near=[],indices=[];
 // Conservative broad phase: each opponent may contribute at any of its
 // four sampled positions. The largest possible per-row envelope bounds
 // all four points; the original predicate and ordinal order are retained.
 let grid=null,maxReach=0,maxRadius=0,maxSpacing=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 if(spatial&&n>=128){
  for(let i=0;i<n;i++){const b=i*FIELD_ROW;
   maxReach=Math.max(maxReach,data[b+5]+data[b+6]+108);maxRadius=Math.max(maxRadius,data[b+6]);maxSpacing=Math.max(maxSpacing,data[b+14]);
   for(const k of [0,8,10,16]){minX=Math.min(minX,data[b+k]);maxX=Math.max(maxX,data[b+k]);minY=Math.min(minY,data[b+k+1]);maxY=Math.max(maxY,data[b+k+1]);}
  }
  const typical=2*maxSpacing+Math.max(145,maxReach,2*maxRadius+30);
  // A dense hotspot is cheaper as a contiguous scan, not four grid hits.
  if(Math.max(maxX-minX,maxY-minY)>typical*4){
   const points=[];for(let i=0;i<n;i++)for(const k of [0,8,10,16])points.push({x:data[i*FIELD_ROW+k],y:data[i*FIELD_ROW+k+1]});
   grid=createSpatialGrid(points,128);
  }
 }
 let previous=-1;
 return (i,k,out,offset)=>{
  const a=i*FIELD_ROW;
  if(i!==previous){
   near.length=0;
   if(data[a+2]){
    const add=j=>{if(j!==i&&data[j*FIELD_ROW+15]&&fieldNearby(data,a,j*FIELD_ROW))near.push(j);};
    if(grid){
     const span=2*data[a+14]+Math.max(145,div(data[a+5]*95,100),maxReach,data[a+6]+maxRadius+30);
     grid.queryInto({x:data[a],y:data[a+1]},span,indices);
     let last=-1;for(const index of indices){const j=Math.floor(index/4);if(j!==last)add(j);last=j;}
    }else for(let j=0;j<n;j++)add(j);
   }
   previous=i;
  }
  const [x,y]=fieldPoint(data,a,k);sample(data,rects,a,x,y,near,bins,out,offset);
 };
}
export function cpuMovementRows(frame,rows,masks=null){
 const out=new Int32Array(rows.length*FIELD_SAMPLES*FIELD_VALUES),write=createMovementRowKernel(frame);
 for(let i=0;i<rows.length;i++)for(let k=0;k<FIELD_SAMPLES;k++)if(!masks||masks[i*FIELD_SAMPLES+k])write(rows[i],k,out,(i*FIELD_SAMPLES+k)*FIELD_VALUES);
 return out;
}
export function cpuMovementBatch(frame){
 const out=new Int32Array(frame.n*FIELD_SAMPLES*FIELD_VALUES),write=createMovementRowKernel(frame);
 for(let i=0;i<frame.n;i++)for(let k=0;k<FIELD_SAMPLES;k++)write(i,k,out,(i*FIELD_SAMPLES+k)*FIELD_VALUES);
 return out;
}
