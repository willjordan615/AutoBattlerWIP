// WebGPU compute only: a workgroup per fighter, 32 lanes scan all opponents,
// then reduce to eight ranked IDs. No NxN readback.
// Keep this integer contract synchronized with engine/batched-target-plan.js.
import {STRIDE,OUTPUT_STRIDE,MAX_ACTORS} from '../engine/batched-target-plan.js';

export const TARGET_SHADER=`
const K=8u;
const LANES=32u;
const STRIDE=${STRIDE}u;
const OUT=${OUTPUT_STRIDE}u;
const MIN_SCORE=-2147483647;
@group(0) @binding(0) var<storage,read> rows:array<i32>;
@group(0) @binding(1) var<storage,read_write> result:array<i32>;
var<workgroup> ranks:array<i32,256>;
var<workgroup> indices:array<i32,256>;
fn better(score:i32,id:i32,other:i32,otherId:i32)->bool {
 return id>=0 && (score>other || (score==other && (otherId<0 || id<otherId)));
}
fn score(a:u32,b:u32,d:i32)->i32 {
 let ratio=rows[b+4u];let damage=rows[a+5u];let range=rows[a+7u];
 let reach=max(35,range/2);
 var access=126*max(0,reach-(d-range))/reach;
 if(d<=range){access=410;}
 let efficiency=clamp(max(256,damage-rows[b+6u])*1024/max(256,damage),0,1024);
 let threat=rows[b+5u]*4/30+select(0,512,rows[b+3u]==i32(a/STRIDE));
 let dist=d*1024/500;let preferred=1024-abs(d-range)*1024/500;
 let opportunity=clamp(rows[b+9u]*1024/rows[b+8u],0,1024);
 let pursuer=select(max(0,(rows[b+10u]*(rows[b]-rows[a])+rows[b+11u]*(rows[b+1u]-rows[a+1u]))*4/max(1,d)),1024,rows[b+12u]!=0);
 return rows[a+13u]*(1024-ratio)+rows[a+14u]*(access*(768+efficiency/4)/1024)+
 rows[a+15u]*threat+rows[a+16u]*(1024-dist)+rows[a+17u]*dist+rows[a+18u]*preferred+
 rows[a+19u]*opportunity+rows[a+20u]*pursuer+rows[a+21u]*ratio+select(0,52429,rows[a+3u]==i32(b/STRIDE));
}
fn root(d2:i32)->i32 {
 var d=i32(sqrt(f32(d2)));
 // Correct floating approximation at integer boundaries.
 while((d+1)*(d+1)<=d2){d+=1;}
 while(d*d>d2){d-=1;}
 return d;
}
@compute @workgroup_size(32)
fn main(@builtin(workgroup_id) group:vec3<u32>,@builtin(local_invocation_index) lane:u32){
 let i=group.x;let a=i*STRIDE;let n=arrayLength(&rows)/STRIDE;
 let base=lane*K;let output=i*OUT;
 for(var k=0u;k<K;k++){ranks[base+k]=MIN_SCORE;indices[base+k]=-1;}
 if(rows[a+2u]!=0){
  for(var j=lane;j<n;j+=LANES){
   let b=j*STRIDE;
   if(i==j||rows[b+2u]==0){continue;}
   let dx=rows[b]-rows[a];let dy=rows[b+1u]-rows[a+1u];let d2=dx*dx+dy*dy;
   let s=score(a,b,root(d2));
   var k=K-1u;
   if(!better(s,i32(j),ranks[base+k],indices[base+k])){continue;}
   while(k>0u){
    if(!better(s,i32(j),ranks[base+k-1u],indices[base+k-1u])){break;}
    ranks[base+k]=ranks[base+k-1u];indices[base+k]=indices[base+k-1u];k-=1u;
   }
   ranks[base+k]=s;indices[base+k]=i32(j);
  }
 }
 workgroupBarrier();
 if(lane==0u){
  var top:array<i32,8>;var topId:array<i32,8>;
  for(var k=0u;k<K;k++){top[k]=MIN_SCORE;topId[k]=-1;}
  for(var l=0u;l<LANES;l++){
   for(var t=0u;t<K;t++){
    let s=ranks[l*K+t];let id=indices[l*K+t];var k=K-1u;
    if(!better(s,id,top[k],topId[k])){break;}
    while(k>0u){
     if(!better(s,id,top[k-1u],topId[k-1u])){break;}
     top[k]=top[k-1u];topId[k]=topId[k-1u];k-=1u;
    }
    top[k]=s;topId[k]=id;
   }
  }
  for(var k=0u;k<K;k++){result[output+k]=topId[k];}
 }
}
`;

export async function createGpuTargetBatch(gpu=globalThis.navigator?.gpu){
 if(!gpu)throw Error('WebGPU unavailable');
 const adapter=await gpu.requestAdapter({powerPreference:'high-performance'});
 if(!adapter)throw Error('No WebGPU adapter');
 const device=await adapter.requestDevice();
 let buffers=null,lost=false,disposed=false;
 device.lost.then(()=>{lost=true;});
 const destroyBuffers=()=>{if(buffers)for(const key of ['input','output','readback'])buffers[key].destroy();buffers=null;};
 const dispose=()=>{disposed=true;destroyBuffers();device.destroy();};
 try{
  const module=device.createShaderModule({code:TARGET_SHADER});
  const info=await module.getCompilationInfo();
  if(info.messages.some(m=>m.type==='error'))throw Error(info.messages.filter(m=>m.type==='error').map(m=>m.message).join('; '));
  const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
  return {adapter:adapter.info?.isFallbackAdapter?'software/fallback':adapter.info?.architecture||'WebGPU',dispose,
   async compute(frame){
    if(lost||disposed)throw Error('WebGPU device lost or closed');
    if(frame.n>MAX_ACTORS||frame.n<=0||frame.data.length!==frame.n*STRIDE)throw Error('Invalid batch dimensions');
    if(buffers?.n!==frame.n){
     destroyBuffers();
     const input=device.createBuffer({size:frame.data.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
     const size=frame.n*OUTPUT_STRIDE*4,output=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
     const readback=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
     buffers={n:frame.n,input,output,readback,size,bind:device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:input}},{binding:1,resource:{buffer:output}}]})};
    }
    const {input,output,readback,size,bind}=buffers;
    device.pushErrorScope('validation');
    let result,error;
    try{
     device.queue.writeBuffer(input,0,frame.data);
     const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();
     pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(frame.n);pass.end();
     encoder.copyBufferToBuffer(output,0,readback,0,size);device.queue.submit([encoder.finish()]);
     await readback.mapAsync(GPUMapMode.READ);try{result=new Int32Array(readback.getMappedRange().slice(0));}finally{readback.unmap();}
    }catch(e){error=e;}
    const validation=await device.popErrorScope();
    if(error||validation||lost)throw Error(error?.message||validation?.message||'WebGPU device lost');
    return result;
   }
  };
 }catch(error){dispose();throw error;}
}
