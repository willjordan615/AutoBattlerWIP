import {doodadCatalog} from './doodad-catalog.js?v=story-scenes1';
import {storyScenes} from './story-scenes.js?v=story-scenes1';

// Ten small atlases are shared across all rotations and archetypes. No
// individual prop URLs or simulation records. Old art survives failed loads.
const images=new Map(),cache=new Map();
const recipes=Object.fromEntries(Object.entries(storyScenes).map(([id,parts])=>[
 id,parts.slice().sort((a,b)=>a[3]-b[3])
]));
const ready=im=>im?.complete&&im.naturalWidth===512&&im.naturalHeight===512;
export function prepareDoodadArt(){
 if(typeof Image!=='function')return Promise.resolve();
 return Promise.all(Object.keys(doodadCatalog).map(kit=>{
  if(ready(images.get(kit)))return;
  return new Promise(resolve=>{
   const im=new Image();images.set(kit,im);im.onload=im.onerror=resolve;
   im.src='./assets/art/arena-skins/expedition/doodads-'+kit+'.webp?v=story-scenes1';
  });
 }));
}
export function storySceneReady(id){
 const parts=recipes[id];
 return !!parts&&parts.every(([kit,index])=>ready(images.get(kit))&&doodadCatalog[kit]?.[index]);
}
function drawPart(g,[kit,index,x,y,size],cx,cy,factor){
 const [sx,sy,sw,sh]=doodadCatalog[kit][index].rect;
 const s=size*factor/Math.max(sw,sh),w=sw*s,h=sh*s;
 const px=cx+x*factor,py=cy+y*factor;
 // Modest contact shadow anchors each item to the terrain. The same
 // shadow is baked into the distant scene cache, not a separate effect.
 g.fillStyle='#252b1e38';g.beginPath();
 g.ellipse(px+w*.07,py-h*.035,w*.40,Math.max(.15*factor,Math.min(w,h)*.13),0,0,Math.PI*2);g.fill();
 g.drawImage(images.get(kit),sx,sy,sw,sh,px-w/2,py-h,w,h);
}
function composite(id){
 if(cache.has(id)){
  const im=cache.get(id);cache.delete(id);cache.set(id,im);return im;
 }
 if(typeof globalThis.document?.createElement!=='function')return null;
 const im=document.createElement('canvas');im.width=im.height=128;
 const g=im.getContext('2d');if(!g)return null;
 for(const part of recipes[id])drawPart(g,part,64,102.4,6.4);
 if(cache.size>=32)cache.delete(cache.keys().next().value);
 cache.set(id,im);return im;
}
// Map icons use the same recipes and art as the actual depth compositor.
// A full scene fits a 20x20 lot. Distant views draw one cached 128px image.
export function drawStoryScene(g,id,x,y,span=20,useCache=false){
 if(!storySceneReady(id))return false;
 const f=span/20,im=useCache&&typeof document!=='undefined'?composite(id):null;
 if(im)g.drawImage(im,x-10*f,y-16*f,span,span);
 else for(const p of recipes[id])drawPart(g,p,x,y,f);
 return true;
}
// At close range each component has its own footpoint in the existing actor
// depth sort. At distance one precomposed sprite is a bounded visual LOD.
export function doodadDepthItems(g,p,view,scale){
 const id=p.story?.scene;
 if(!storySceneReady(id))return [];
 if(view.z<7)return [{
  y:(p.y+4)*scale,order:1,id:p.id*16,draw:()=>{
   g.save();g.translate(p.x*scale,p.y*scale);g.scale(scale,scale);
   drawStoryScene(g,id,0,0,20,true);g.restore();
  }
 }];
 return recipes[id].map((part,i)=>({
  y:(p.y+part[3])*scale,order:1,id:p.id*16+i,draw:()=>{
   g.save();g.translate(p.x*scale,p.y*scale);g.scale(scale,scale);
   drawPart(g,part,0,0,1);g.restore();
  }
 }));
}
export function doodadCacheStats(){
 return {atlases:[...images.values()].filter(ready).length,scenes:cache.size,sceneBytes:cache.size*128*128*4};
}

