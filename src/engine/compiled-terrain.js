// Experimental exact line geometry over persistent, immutable terrain data.
// No snapshots of actor state, per-ray packing, readback, or reduced accuracy.
import {terrainKernelBytes} from './terrain-kernel-bytes.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
const layers=['sight','voluntary','projectiles'];
let kernelModule;
export function createCompiledTerrain(arena){
 if(!Object.isFrozen(arena)||![arena.obstacles,arena.terrain].every(rows=>!rows||(Object.isFrozen(rows)&&rows.every(Object.isFrozen))))return null;
 try{
  kernelModule??=new WebAssembly.Module(terrainKernelBytes);
  const {memory,blocked}=new WebAssembly.Instance(kernelModule).exports;
  const rows=Object.create(null),values=[];
  for(const key of layers){
   const regions=terrainLayer(arena,key);
   // Exact JS remains the oracle for circles and unsupported geometry.
   if(regions.some(o=>o.shape==='circle'||![o.x,o.y,o.x+o.w,o.y+o.h].every(Number.isFinite)))continue;
   rows[key]={ptr:values.length*8,count:regions.length};
   for(const o of regions)values.push(o.x,o.y,o.x+o.w,o.y+o.h);
  }
  const pages=Math.ceil(values.length*8/65536);
  if(pages>1)memory.grow(pages-1);
  new Float64Array(memory.buffer,0,values.length).set(values);
  return {
   line(a,b,key,pad=0){
    const row=rows[key];
    if(!row||!Number.isFinite(a.x)||!Number.isFinite(a.y)||!Number.isFinite(b.x)||!Number.isFinite(b.y)||!Number.isFinite(pad))return null;
    return row.count===0||!blocked(a.x,a.y,b.x,b.y,pad,row.ptr,row.count);
   },
   packedBytes:values.length*8
  };
 }catch{return null;} // unsupported or policy-disabled WebAssembly
}
