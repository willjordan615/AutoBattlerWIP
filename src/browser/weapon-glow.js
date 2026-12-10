// Persistent cosmetic enchantment glow. Radial gradients have no hard edge;
// never depend on the pooled particle budget, frame cadence, or simulation RNG.
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-10-terrain-readability-5926';
const cache=createVfxSpriteCache(2);
const PALETTES={
 burning:['#fff2bb','#ffab52','#e65327'],
 chain:['#f3f6ff','#a4c2ff','#787cdb']
};
function paintGlow(ctx,x,y,radius,kind){
 const [core,mid,outer]=PALETTES[kind],g=ctx.createRadialGradient?.(x,y,0,x,y,radius);
 if(!g?.addColorStop)return;
 g.addColorStop(0,core+'e6');g.addColorStop(.22,mid+'ba');g.addColorStop(.52,outer+'65');g.addColorStop(.78,outer+'20');g.addColorStop(1,outer+'00');
 ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
}
function glowSprite(kind){return cache.get(kind,64,(g,n)=>paintGlow(g,n/2,n/2,n/2,kind));}
export function* weaponWarmTasks(){for(const kind of Object.keys(PALETTES))yield ()=>glowSprite(kind);}
export function drawWeaponGlow(ctx,points,mods,time=0,animate=true,scale=1){
 if(!mods?.burning&&!mods?.chain||!points.length)return;
 ctx.save();
 const both=!!(mods.burning&&mods.chain),parentAlpha=ctx.globalAlpha;
 for(let i=0;i<points.length;i++){
  const point=points[i],phase=animate?.94+.06*Math.sin(time*5+i*1.4):1;
  const radius=Math.max(7,Math.min(17,12*scale))*phase;
  for(const kind of ['burning','chain']){
   if(!mods[kind])continue;
   const x=point.x+(both?(kind==='burning'?-2:2)*scale:0),y=point.y;
   const sprite=glowSprite(kind);
   ctx.globalAlpha=parentAlpha*(both?.83:1);
   if(sprite&&typeof ctx.drawImage==='function')ctx.drawImage(sprite,x-radius,y-radius,2*radius,2*radius);
   else paintGlow(ctx,x,y,radius,kind);
  }
 }
 ctx.restore();
}
