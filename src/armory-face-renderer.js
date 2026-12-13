import {RESOURCE_BUDGETS} from './browser/resource-governor.js?v=2026-12-13-headwear-fit-612';
import {rasterStats,trimOldest,RasterCache,rgbaBytes} from './browser/asset-lifecycle.js?v=2026-12-13-headwear-fit-612';
import {FACE_ATLASES,faceItem,faceParts,faceColor} from './armory-face-data.js?v=2026-12-13-headwear-fit-612';
import {applyArmoryClip} from './armory-layers.js?v=2026-12-13-headwear-fit-612';
// Explicit material tags: blue-shifted neutral hair, cool iris, warm mouth. Preserve ink, teeth, white highlights and alpha.
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
export function tintFacePixels(data,group,value){
 const hair=rgb(faceColor(value,group==='beard'?'beard':'hair')),eye=rgb(faceColor(value,'eyes')),mouth=rgb(faceColor(value,'mouth'));
 for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;const r=data[i],g=data[i+1],b=data[i+2],l=(r+g+b)/3;
  let target=null,level=1;
  if(group==='mouth'&&r-g>25&&b-g>3){target=mouth;level=Math.min(1,l/170);}
  else if(group==='eyes'&&b-r>=10&&g>=r+3){target=eye;level=Math.min(1,l/145);}
  else if(group!=='mouth'&&r>=50&&b>r&&Math.abs(g-r)<=3){const lift=Math.max(0,48-Math.max(...hair));target=hair.map(n=>n+lift);level=Math.min(1,l/224);}
  if(target)for(let k=0;k<3;k++)data[i+k]=Math.round(18+(target[k]-18)*level);
 }
}
export function createFaceRenderer({makeCanvas,load,onReady=()=>{},limit=32}){
 let assets=null,loading=null;const cache=new RasterCache(RESOURCE_BUDGETS.face);
 const ready=()=>!!assets;
 function prepare(){
  if(!loading)loading=Promise.all(Object.entries(FACE_ATLASES).map(async ([group,size])=>{
   const im=await load('armory-face-'+group+'.png');if(im.naturalWidth!==size[0]||im.naturalHeight!==size[1])throw Error('Unexpected '+group+' atlas size');return [group,im];
  })).then(entries=>{assets=Object.fromEntries(entries);onReady();return true;}).catch(()=>false);
  return loading;
 }
 function art(item,value){
  if(!assets)return null;
  const group=item.atlas,key=group+'|'+faceColor(value,item.slot)+'|'+(group==='eyes'?faceColor(value,'hair'):'');
  if(cache.has(key)){const a=cache.get(key);cache.delete(key);cache.set(key,a);return a;}
  const im=assets[group],c=makeCanvas(im.naturalWidth,im.naturalHeight),g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0);const pixels=g.getImageData(0,0,c.width,c.height);tintFacePixels(pixels.data,item.slot,value);g.putImageData(pixels,0,0);
  cache.set(key,c);while(cache.size>limit)cache.delete(cache.keys().next().value);return c;
 }
 function draw(ctx,value,layer='all'){
  const list=faceParts(value,layer);
  if(list.length&&!ready())prepare();
  if(!ready())return false;
  for(const item of list){const image=art(item,value);if(!image)continue;if(item.clip||item.exclude){ctx.save();try{applyArmoryClip(ctx,item);ctx.drawImage(image,...item.rect,...item.dest);}finally{ctx.restore();}}else ctx.drawImage(image,...item.rect,...item.dest);}
  return list.some(item=>item.slot==='eyes');
 }
 function thumbnail(id,value){
  const item=faceItem(id);if(!item||!ready())return null;const c=makeCanvas(80,80),g=c.getContext('2d'),[x,y,w,h]=item.rect,s=Math.min(70/w,70/h);g.drawImage(art(item,value),x,y,w,h,(80-w*s)/2,(80-h*s)/2,w*s,h*s);return c;
 }
 return {prepare,ready,draw,thumbnail,resourceStats:()=>({source:rasterStats(Object.values(assets||{})),derived:cache.stats()}),trim:level=>trimOldest(cache,level==='pressure'?0:8)};
}
