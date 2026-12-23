// Live terrain LOD. One low-resolution overview plus at most eight local
// rasters; never allocate a world-sized high-resolution surface.
import {mapWidth,mapHeight} from './world.js?v=land1';
import {paintTerrain} from './terrain-art.js?v=story-scenes1';

export const terrainTilePixels=480;
export const terrainTileLimit=8;
const bleed=2,levels=[4,8,16,24];
export const terrainBaseSize=[720,960];
export const terrainRasterBudget=terrainBaseSize[0]*terrainBaseSize[1]*4+
 terrainTileLimit*(terrainTilePixels+bleed*2)**2*4;

export function densityForZoom(z,previous=0){
 // A small upward margin prevents zoom-slider chatter. Downward transitions
 // keep the visible raster demand <= 2/3 of the existing screen backing.
 let density=0;
 for(const level of levels)if(z>=level*(level>previous&&previous?1.55:1.5))density=level;
 return density;
}
export function visibleTerrainTiles(view,density){
 if(!density)return [];
 const span=terrainTilePixels/density;
 const left=Math.max(0,view.left),top=Math.max(0,view.top);
 const right=Math.min(mapWidth,view.left+view.width/view.z),bottom=Math.min(mapHeight,view.top+view.height/view.z);
 const tiles=[];
 for(let y=Math.floor(top/span);y<Math.ceil(bottom/span);y++)
  for(let x=Math.floor(left/span);x<Math.ceil(right/span);x++){
   const a=x*span,b=y*span,w=Math.min(span,mapWidth-a),h=Math.min(span,mapHeight-b);
   if(w>0&&h>0)tiles.push({key:density+':'+x+':'+y,x:a,y:b,w,h,density});
  }
 return tiles;
}
export function createTerrainCache(world,{makeCanvas=()=>document.createElement('canvas'),paint=paintTerrain}={}){
 const entries=new Map();let density=0,builds=0,disabled=false,clock=0;
 const discard=key=>{const old=entries.get(key);if(old){old.canvas.width=old.canvas.height=0;entries.delete(key);}};
 function clear(){for(const key of entries.keys())discard(key);density=0;}
 function draw(g,view){
  if(disabled)return;
  density=densityForZoom(view.z,density);
  let tiles=visibleTerrainTiles(view,density);
  // Defensive bound for very tall/wide backing surfaces and oversized screens.
  while(tiles.length>terrainTileLimit){
   density=levels[levels.indexOf(density)-1]??0;tiles=visibleTerrainTiles(view,density);
  }
  if(!tiles.length)return;
  const now=++clock,active=new Set(tiles.map(t=>t.key));
  for(const t of tiles){const e=entries.get(t.key);if(e)e.used=now;}
  const cx=view.left+view.width/(2*view.z),cy=view.top+view.height/(2*view.z);
  const missing=tiles.filter(t=>!entries.has(t.key)).sort((a,b)=>
   Math.hypot(a.x+a.w/2-cx,a.y+a.h/2-cy)-Math.hypot(b.x+b.w/2-cx,b.y+b.h/2-cy))[0];
  if(missing){
   // Generate at most ONE tile per presented frame. The overview remains
   // behind missing tiles, including on fast camera jumps and zoom changes.
   try{
    if(entries.size>=terrainTileLimit){
     const victim=[...entries].filter(([k])=>!active.has(k)).sort((a,b)=>a[1].used-b[1].used)[0];
     if(victim)discard(victim[0]);
    }
    const t=missing,d=t.density,canvas=makeCanvas();
    canvas.width=Math.round(t.w*d)+bleed*2;canvas.height=Math.round(t.h*d)+bleed*2;
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('terrain surface unavailable');
    ctx.setTransform(d,0,0,d,bleed-t.x*d,bleed-t.y*d);
    paint(ctx,world,{detail:true,fine:d>=8,region:{left:t.x-bleed/d,top:t.y-bleed/d,right:t.x+t.w+bleed/d,bottom:t.y+t.h+bleed/d}});
    entries.set(t.key,{canvas,used:now});builds++;
   }catch{clear();disabled=true;return;}
  }
  for(const t of tiles){
   const entry=entries.get(t.key);if(!entry)continue;
   // Shared snapped edges avoid cracks from independently filtered tiles.
   const x=Math.round((t.x-view.left)*view.z),y=Math.round((t.y-view.top)*view.z);
   const right=Math.round((t.x+t.w-view.left)*view.z),bottom=Math.round((t.y+t.h-view.top)*view.z);
   g.drawImage(entry.canvas,bleed,bleed,entry.canvas.width-2*bleed,entry.canvas.height-2*bleed,x,y,right-x,bottom-y);
  }
 }
 return {draw,clear,stats:()=>({density,tiles:entries.size,builds,disabled,bytes:[...entries.values()].reduce((n,e)=>n+e.canvas.width*e.canvas.height*4,0)})};
}
