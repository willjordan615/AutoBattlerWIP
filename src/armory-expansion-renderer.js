// Optional apparel pages: untinted source is loaded by slot; only cropped pieces
// selected by the Armory or combat are tinted. The original team atlases stay fixed.
import {RasterCache,rasterStats} from './browser/asset-lifecycle.js?v=2026-12-20-population-rate-6122';
import {EXPANSION_ITEMS} from './armory-expansion-data.js?v=hardware-fit-643';
const size=384;
const groups=[...new Map(EXPANSION_ITEMS.map(e=>[e.slot+':'+e.page,[e.slot,e.page]])).values()];
const keyFor=(slot,page)=>slot+':'+page;
export function createExpansionGear({makeCanvas,load,tint,onReady=()=>{}}){
 const pages=new Map(),requests=new Map(),pieces=new RasterCache(2*1048576);
 function prepare(slot,page=1){
  const key=keyFor(slot,page);
  if(!groups.some(([s,p])=>s===slot&&p===page))return Promise.resolve(false);
  if(pages.has(key))return Promise.resolve(true);
  if(!requests.has(key)){
   const stem='armory-'+slot+'-'+(page+1);
   const request=Promise.all([load(stem+'.webp'),load(stem+'-mask.png')]).then(([image,mask])=>{
    if([image,mask].some(im=>im.naturalWidth!==size||im.naturalHeight!==size))throw Error('Invalid expansion atlas');
    if(requests.get(key)!==request)return false;
    const canvas=makeCanvas(size,size),ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(mask,0,0);
    pages.set(key,{image,mask:canvas});onReady();return true;
   }).catch(()=>false);
   requests.set(key,request);
  }
  return requests.get(key);
 }
 function art(item,color){
  const page=pages.get(keyFor(item.slot,item.page));if(!page){prepare(item.slot,item.page);return null;}
  const key=item.id+'|'+color,old=pieces.get(key);
  if(old){pieces.delete(key);pieces.set(key,old);return old;}
  const [x,y,w,h]=item.rect,canvas=makeCanvas(w,h),ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(page.image,x,y,w,h,0,0,w,h);
  const mask=page.mask.getContext('2d').getImageData(x,y,w,h).data,image=ctx.getImageData(0,0,w,h);
  tint(image.data,mask,color);ctx.putImageData(image,0,0);pieces.set(key,canvas);return canvas;
 }
 function trim(level){pieces.clear();if(level==='pressure'){pages.clear();requests.clear();}}
 return {prepare,prepareAll:()=>Promise.all(groups.map(([slot,page])=>prepare(slot,page))),ready:(slot,page=1)=>pages.has(keyFor(slot,page)),art,trim,stats:()=>({source:rasterStats([...pages.values()].flatMap(p=>[p.image,p.mask])),pieces:pieces.stats()})};
}
