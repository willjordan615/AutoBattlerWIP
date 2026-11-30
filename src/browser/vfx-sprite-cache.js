// Small bounded raster cache for repeatable translucent VFX. Only the initial
// draw incurs path/gradient/shadow work; subsequent frames use drawImage.
// Node mocks and unsupported environments retain the direct renderer.
export function createVfxSpriteCache(limit=64,makeCanvas=()=>{
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(1,1);
 if(typeof document!=='undefined'&&typeof document.createElement==='function')return document.createElement('canvas');
 return null;
}){
 const entries=new Map();
 return {get(key,size,paint){
  if(entries.has(key))return entries.get(key);
  try{
   const canvas=makeCanvas();if(!canvas)return null;
   canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');if(!ctx)return null;
   paint(ctx,size);
   if(entries.size>=limit)entries.delete(entries.keys().next().value);
   entries.set(key,canvas);return canvas;
  }catch{return null;}
 },get size(){return entries.size;}};
}
