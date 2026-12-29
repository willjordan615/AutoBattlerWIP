// Optional apparel pages: untinted source is loaded by slot; only cropped pieces
// selected by the Armory or combat are tinted. The original team atlases stay fixed.
import {RasterCache,rasterStats} from './browser/asset-lifecycle.js?v=2026-12-20-population-rate-6122';
const slots=['head','armor','outer'],size=384;
export function createExpansionGear({makeCanvas,load,tint,onReady=()=>{}}){
 const pages=new Map(),requests=new Map(),pieces=new RasterCache(2*1048576);
 function prepare(slot){
  if(!slots.includes(slot))return Promise.resolve(false);
  if(pages.has(slot))return Promise.resolve(true);
  if(!requests.has(slot)){
   const request=Promise.all([load('armory-'+slot+'-2.webp'),load('armory-'+slot+'-2-mask.png')]).then(([image,mask])=>{
    if([image,mask].some(im=>im.naturalWidth!==size||im.naturalHeight!==size))throw Error('Invalid expansion atlas');
    if(requests.get(slot)!==request)return false;
    const canvas=makeCanvas(size,size),ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(mask,0,0);
    pages.set(slot,{image,mask:canvas});onReady();return true;
   }).catch(()=>false);
   requests.set(slot,request);
  }
  return requests.get(slot);
 }
 function art(item,color){
  const page=pages.get(item.slot);if(!page){prepare(item.slot);return null;}
  const key=item.id+'|'+color,old=pieces.get(key);
  if(old){pieces.delete(key);pieces.set(key,old);return old;}
  const [x,y,w,h]=item.rect,canvas=makeCanvas(w,h),ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(page.image,x,y,w,h,0,0,w,h);
  const mask=page.mask.getContext('2d').getImageData(x,y,w,h).data,image=ctx.getImageData(0,0,w,h);
  tint(image.data,mask,color);ctx.putImageData(image,0,0);pieces.set(key,canvas);return canvas;
 }
 function trim(level){pieces.clear();if(level==='pressure'){pages.clear();requests.clear();}}
 return {prepare,prepareAll:()=>Promise.all(slots.map(prepare)),ready:slot=>pages.has(slot),art,trim,stats:()=>({source:rasterStats([...pages.values()].flatMap(p=>[p.image,p.mask])),pieces:pieces.stats()})};
}
