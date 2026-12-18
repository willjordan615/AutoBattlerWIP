// Integer mirror of engine/batched-movement-field.js. One workgroup gathers
// a conservative, uncapped nearby set; one lane evaluates each spatial sample.
import {FIELD_ROW,FIELD_VALUES,FIELD_SAMPLES} from '../engine/batched-movement-field.js';

export const MOVEMENT_SHADER=`
const ROW=${FIELD_ROW}u;
const SAMPLES=${FIELD_SAMPLES}u;
const VALUES=${FIELD_VALUES}u;
const Q=1024;
@group(0) @binding(0) var<storage,read> rows:array<i32>;
// Header is rectangle count, followed by four coordinates per rectangle.
@group(0) @binding(1) var<storage,read> terrain:array<i32>;
@group(0) @binding(2) var<storage,read_write> result:array<i32>;
var<workgroup> nearby:array<u32,1500>;
var<workgroup> count:atomic<u32>;
fn root(dx:i32,dy:i32)->i32{
 let d2=dx*dx+dy*dy;
 var d=i32(sqrt(f32(d2)));
 while((d+1)*(d+1)<=d2){d+=1;}
 while(d*d>d2){d-=1;}
 return d;
}
fn within(x:i32,y:i32,ex:i32,ey:i32,span:i32)->bool{
 return abs(x-ex)<=span&&abs(y-ey)<=span;
}
fn clear(x:i32,y:i32,ex:i32,ey:i32)->bool{
 let dx=ex-x;let dy=ey-y;
 for(var i=0u;i<u32(terrain[0]);i++){
  let at=1u+i*4u;let l=terrain[at];let t=terrain[at+1u];let r=terrain[at+2u];let bottom=terrain[at+3u];
  if(max(x,ex)<l||min(x,ex)>r||max(y,ey)<t||min(y,ey)>bottom){continue;}
  let c0=dx*(t-y)-dy*(l-x);let c1=dx*(bottom-y)-dy*(l-x);
  let c2=dx*(t-y)-dy*(r-x);let c3=dx*(bottom-y)-dy*(r-x);
  if(min(min(c0,c1),min(c2,c3))<=0&&max(max(c0,c1),max(c2,c3))>=0){return false;}
 }
 return true;
}
fn prox(d:i32,reach:i32)->i32{return select(0,Q-4*Q*d/(10*reach),d<=reach);}
fn bin(dx:i32,dy:i32)->u32{
 let x=abs(dx);let y=abs(dy)*1000;var k=4u;
 if(y<=x*199){k=0u;}else if(y<=x*668){k=1u;}else if(y<=x*1497){k=2u;}else if(y<=x*5027){k=3u;}
 if(dx>=0){return select((16u-k)%16u,k,dy>=0);}
 return select(8u+k,8u-k,dy>=0);
}
@compute @workgroup_size(64)
fn main(@builtin(workgroup_id) group:vec3<u32>,@builtin(local_invocation_index) lane:u32){
 let i=group.x;let a=i*ROW;let n=arrayLength(&rows)/ROW;
 if(lane==0u){atomicStore(&count,0u);}
 workgroupBarrier();
 if(rows[a+2u]!=0){
  for(var j=lane;j<n;j+=64u){
   let b=j*ROW;if(j==i||rows[b+15u]==0){continue;}
   let span=2*rows[a+14u]+max(max(145,rows[a+5u]*95/100),max(rows[b+5u]+rows[b+6u]+108,rows[a+6u]+rows[b+6u]+30));
   let x=rows[a];let y=rows[a+1u];
   if(within(x,y,rows[b],rows[b+1u],span)||within(x,y,rows[b+8u],rows[b+9u],span)||within(x,y,rows[b+10u],rows[b+11u],span)||within(x,y,rows[b+16u],rows[b+17u],span)){
    let slot=atomicAdd(&count,1u);nearby[slot]=j;
   }
  }
 }
 workgroupBarrier();
 if(lane>=SAMPLES){return;}
 let small=lane<9u;let idx=select(lane-9u,lane,small);let side=select(5u,3u,small);
 let spacing=rows[a+select(14u,13u,small)];let center=select(2,1,small);
 let x=rows[a]+(i32(idx%side)-center)*spacing;let y=rows[a+1u]+(i32(idx/side)-center)*spacing;
 let safety=max(145,rows[a+5u]*95/100);
 var nearest=safety;var threat=0;var approach=0;var pressure=0;var nearId=0;var crowd=0;
 var bp:array<i32,16>;var bx:array<i32,16>;var by:array<i32,16>;var bid:array<i32,16>;
 for(var k=0u;k<16u;k++){bp[k]=0;bid[k]=2147483647;}
 let localCount=atomicLoad(&count);
 for(var k=0u;k<localCount;k++){
  let j=nearby[k];let b=j*ROW;
  if(rows[b+15u]!=0){
   let cx=rows[b+16u]-x;let cy=rows[b+17u]-y;let limit=rows[a+6u]+rows[b+6u]+30;
   if(abs(cx)<limit&&abs(cy)<limit){crowd+=max(0,limit-root(cx,cy));}
  }
  if(rows[b+2u]==0){continue;}
  let dx=rows[b]-x;let dy=rows[b+1u]-y;
  let fx=rows[b+8u]-x;let fy=rows[b+9u]-y;let gx=rows[b+10u]-x;let gy=rows[b+11u]-y;
  let reach=rows[b+5u];let radius=rows[b+6u];let dmg=rows[b+4u];let aimed=rows[b+3u]==i32(i);
  let bound=max(safety,reach+radius+108);
  if((abs(dx)>bound||abs(dy)>bound)&&(abs(fx)>bound||abs(fy)>bound)&&(abs(gx)>bound||abs(gy)>bound)){continue;}
  let now=root(dx,dy);let soon=root(fx,fy);let d=min(now,soon);
  nearest=min(nearest,d);
  let exposure=max(0,Q-d*Q/(reach+radius+35));
  threat+=exposure*dmg*select(4,5,aimed)/100;
  if(soon<now-3){approach+=max(0,Q-soon*Q/max(90,reach+80))*dmg*65/2500;}
  if(now<=reach||soon<=reach){
   if(clear(x,y,rows[b],rows[b+1u])){
    var future=0;
    if(rows[b+12u]!=0&&clear(x,y,rows[b+8u],rows[b+9u])){future=prox(soon,reach);}
    pressure+=(3*prox(now,reach)+future)*select(3,4,aimed)/16;
   }
  }
  if(now<=90){nearId=select(-1,i32(j)+1,nearId==0);}
  let encReach=reach+radius+12;let soon90=root(gx,gy);
  var p=0;var vx=dx;var vy=dy;var len=now;
  if(now<encReach+20&&clear(x,y,rows[b],rows[b+1u])){p=clamp((encReach+20-now)*Q/45,0,Q);}
  if(soon90<now-3&&soon90<encReach+95){
   let predicted=clamp(Q-max(0,soon90-encReach)*Q/95,0,Q);
   if(predicted>p&&clear(x,y,rows[b+10u],rows[b+11u])){p=predicted;vx=gx;vy=gy;len=soon90;}
  }
  if(p==0||len==0){continue;}
  let slot=bin(vx,vy);
  if(p>bp[slot]||(p==bp[slot]&&i32(j)<bid[slot])){
   bp[slot]=p;bid[slot]=i32(j);bx[slot]=vx*Q/max(1,len);by[slot]=vy*Q/max(1,len);
  }
 }
 var risk=0;
 for(var k=0u;k<16u;k++){
  if(bp[k]==0){continue;}
  for(var h=k+1u;h<16u;h++){
   if(bp[h]==0){continue;}
   let sep=clamp((256-(bx[k]*bx[h]+by[k]*by[h])/Q)*4/5,0,Q);
   risk=max(risk,sep*min(bp[k],bp[h])/Q);
  }
 }
 let offset=(i*SAMPLES+lane)*VALUES;
 result[offset]=bitcast<i32>(u32(nearest)|(u32(risk)<<10u)|(u32(nearId+1)<<21u));
 result[offset+1u]=threat;result[offset+2u]=approach;result[offset+3u]=pressure;result[offset+4u]=crowd;
}
`;
