// Lazily load selected original weapon skins; never alter attack sockets or timing.
import {RasterCache,rasterStats} from './browser/asset-lifecycle.js?v=2026-12-20-population-rate-6122';
import {weaponSkinItem,weaponSkinId,WEAPON_SKINS} from './armory-weapon-cosmetics.js?v=b3-626';
import {ARMORY_PROPS,armoryPropTransform} from './armory-props.js?v=b3-621';
import {armoryGrip,normalizeArmoryPose} from './character-motion.js?v=b3-621';
export const WEAPON_PAGE_SIZE=384,WEAPON_TINT_BUDGET=512*1024;
const pages=[...new Set(WEAPON_SKINS.map(e=>e.page))];
export function createWeaponSkinRenderer({makeCanvas,load,tint,onReady=()=>{}}){
 const sources=new Map(),requests=new Map(),pieces=new RasterCache(WEAPON_TINT_BUDGET);
 function prepare(page){
  if(!pages.includes(page))return Promise.resolve(false);
  if(sources.has(page))return Promise.resolve(true);
  if(!requests.has(page)){
   const stem='armory-weapons-'+page;
   const work=Promise.all([load(stem+'.webp'),load(stem+'-mask.png')]).then(([image,mask])=>{
    if(requests.get(page)!==work)return false;
    if([image,mask].some(im=>im.naturalWidth!==WEAPON_PAGE_SIZE||im.naturalHeight!==WEAPON_PAGE_SIZE))throw Error('Invalid weapon atlas');
    const c=makeCanvas(WEAPON_PAGE_SIZE,WEAPON_PAGE_SIZE),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(mask,0,0);sources.set(page,{image,mask:c,maskCtx:g});onReady();return true;
   }).catch(()=>false);requests.set(page,work);
  }
  return requests.get(page);
 }
 function art(item,color){
  if(!item)return null;
  const page=sources.get(item.page);if(!page){prepare(item.page);return null;}
  const key=item.id+'|'+color,old=pieces.get(key);if(old){pieces.delete(key);pieces.set(key,old);return old;}
  const [x,y,w,h]=item.rect,c=makeCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(page.image,x,y,w,h,0,0,w,h);const pixels=g.getImageData(0,0,w,h),mask=page.maskCtx.getImageData(x,y,w,h);
  tint(pixels.data,mask.data,color);g.putImageData(pixels,0,0);pieces.set(key,c);return c;
 }
 function draw(ctx,kind,value,color,pose,relativeScale=1){
  const item=weaponSkinItem(weaponSkinId(value,kind)),im=art(item,color);
  if(!im)return false;
  const p=normalizeArmoryPose(pose),[gx,gy]=item.grip;
  ctx.save();try{
   if(kind==='bow'){
    const hand=armoryGrip(p,'far'),other=armoryGrip(p,'near'),[top,bottom]=item.tips;
    const s=96/Math.abs(bottom[1]-top[1]),t=p.bowTension??(p.bowDraw===true?1:0);
    const a=[(top[0]-gx)*s,(top[1]-gy)*s],b=[(bottom[0]-gx)*s,(bottom[1]-gy)*s];
    ctx.translate(hand.x,hand.y);ctx.beginPath();ctx.moveTo(...a);
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
    ctx.lineTo(mx+(other.x-hand.x-mx)*t,my+(other.y-hand.y-my)*t);ctx.lineTo(...b);ctx.strokeStyle='#eee2c9';ctx.lineWidth=1.7;ctx.lineCap='round';ctx.stroke();
    ctx.drawImage(im,-gx*s,-gy*s,im.width*s,im.height*s);
   }else{
    const spec=ARMORY_PROPS[kind],t=armoryPropTransform(kind,p);if(!spec||!t)return false;
    let scale,rotation=t.rotation;
    if(kind==='shield')scale=Math.min(99.75/im.height,77/im.width);
    else{
     const dx=spec.tip[0]-spec.grip[0],dy=spec.tip[1]-spec.grip[1],nx=item.tip[0]-gx,ny=item.tip[1]-gy;
     scale=Math.hypot(dx,dy)*spec.scale/Math.max(1,Math.hypot(nx,ny));rotation+=Math.atan2(dy,dx)-Math.atan2(ny,nx);
    }
    scale*=relativeScale;ctx.translate(t.x,t.y);ctx.rotate(rotation);ctx.drawImage(im,-gx*scale,-gy*scale,im.width*scale,im.height*scale);
   }
   return true;
  }finally{ctx.restore();}
 }
 function thumbnail(id,color){const item=weaponSkinItem(id),im=art(item,color);if(!im)return null;const c=makeCanvas(80,80),g=c.getContext('2d'),s=Math.min(70/im.width,70/im.height);const w=im.width*s,h=im.height*s;g.drawImage(im,(80-w)/2,(80-h)/2,w,h);return c;}
 function trim(level){pieces.clear();if(level==='pressure'){sources.clear();requests.clear();}}
 return {draw,thumbnail,prepareAll:()=>Promise.all(pages.map(prepare)),ready:id=>sources.has(weaponSkinItem(id)?.page),trim,stats:()=>({source:rasterStats([...sources.values()].flatMap(p=>[p.image,p.mask])),pieces:pieces.stats()})};
}
