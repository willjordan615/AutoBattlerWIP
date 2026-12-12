import {rasterStats,trimOldest} from './asset-lifecycle.js?v=2026-12-12-presentation-600';
const caches=new Set();
export function vfxCacheStats(){let entries=0,estimatedBytes=0,instances=0;for(const ref of caches){const c=ref.deref();if(!c){caches.delete(ref);continue;}const s=c.resourceStats();entries+=s.entries;estimatedBytes+=s.estimatedBytes;instances++;}return {instances,entries,estimatedBytes};}
export function trimVfxCaches(level){for(const ref of caches){const c=ref.deref();if(!c)caches.delete(ref);else c.trim(level);}}
// Small bounded raster cache for repeatable translucent VFX. Only the initial
// draw incurs path/gradient/shadow work; subsequent frames use drawImage.
// Node mocks and unsupported environments retain the direct renderer.
export function createVfxSpriteCache(limit=64,makeCanvas=()=>{
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(1,1);
 if(typeof document!=='undefined'&&typeof document.createElement==='function')return document.createElement('canvas');
 return null;
}){
 const entries=new Map();
 const cache={get(key,size,paint){
  if(entries.has(key))return entries.get(key);
  try{
   const canvas=makeCanvas();if(!canvas)return null;
   canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');if(!ctx)return null;
   paint(ctx,size);
   if(entries.size>=limit)entries.delete(entries.keys().next().value);
   entries.set(key,canvas);return canvas;
  }catch{return null;}
 },get size(){return entries.size;},resourceStats:()=>rasterStats([...entries.values()]),trim:level=>trimOldest(entries,level==='pressure'?0:Math.ceil(limit/2))};
 if(typeof WeakRef==='function')caches.add(new WeakRef(cache));return cache;
}
