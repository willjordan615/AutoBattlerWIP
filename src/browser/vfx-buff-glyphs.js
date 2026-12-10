import {modulePath} from './module-glyphs.js?v=2026-12-10-terrain-readability-5926';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-10-terrain-readability-5926';
// Small deterministic buff glyph streams. No per-unit emitter allocations,
// simulation RNG, or dependency on pooled combat particle capacity.
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-10-terrain-readability-5926';
import {softStroke,effectPalette} from './vfx-particles.js?v=2026-12-10-terrain-readability-5926';
const TAU=Math.PI*2,cache=createVfxSpriteCache(24);
function paintBuffGlyph(ctx,kind,x,y,s,alpha,pal){
 if(alpha<=0)return;
 const shared=modulePath(kind);
 if(shared){
  ctx.save();ctx.translate(x,y);ctx.scale(s*.46,s*.46);ctx.translate(-12,-12);ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle=pal.primary;ctx.globalAlpha=alpha*(kind==='anchor'?.085:.22);ctx.lineWidth=kind==='anchor'?5:5.5;ctx.stroke(shared);
  ctx.strokeStyle=pal.highlight;ctx.globalAlpha=alpha*(kind==='anchor'?.34:1);ctx.lineWidth=kind==='anchor'?2.7:kind==='focus'?3:4;ctx.stroke(shared);ctx.restore();return;
 }
 ctx.save();ctx.beginPath();
 if(kind==='anchor'){
  // Small ring, shank, crossbar and curved flukes. No enclosing shield.
  ctx.arc(x,y-4.4*s,1.25*s,0,TAU);
  ctx.moveTo(x,y-3.15*s);ctx.lineTo(x,y+3.6*s);
  ctx.moveTo(x-2.65*s,y-1.65*s);ctx.lineTo(x+2.65*s,y-1.65*s);
  ctx.moveTo(x-4.4*s,y+.5*s);ctx.quadraticCurveTo(x-4*s,y+3.9*s,x,y+3.6*s);ctx.quadraticCurveTo(x+4*s,y+3.9*s,x+4.4*s,y+.5*s);
  ctx.moveTo(x-2.8*s,y+1.45*s);ctx.lineTo(x-4.4*s,y+.5*s);ctx.lineTo(x-4.8*s,y+2.2*s);
  ctx.moveTo(x+2.8*s,y+1.45*s);ctx.lineTo(x+4.4*s,y+.5*s);ctx.lineTo(x+4.8*s,y+2.2*s);
 }else if(kind==='focus'){
  // Upright miniature sword: tapered blade, crossguard, grip and pommel.
  ctx.moveTo(x,y-5.6*s);ctx.lineTo(x-1.25*s,y-3.1*s);ctx.lineTo(x-1.25*s,y+1.4*s);
  ctx.lineTo(x+1.25*s,y+1.4*s);ctx.lineTo(x+1.25*s,y-3.1*s);ctx.closePath();
  ctx.moveTo(x-3*s,y+1.4*s);ctx.lineTo(x+3*s,y+1.4*s);
  ctx.moveTo(x,y+1.4*s);ctx.lineTo(x,y+4.8*s);
  ctx.moveTo(x-.9*s,y+4.8*s);ctx.lineTo(x+.9*s,y+4.8*s);
 }else{
  ctx.moveTo(x,y-4.1*s);ctx.lineTo(x,y+4.1*s);
  ctx.moveTo(x-3.7*s,y);ctx.lineTo(x+3.7*s,y);
 }
 if(kind==='anchor'){
  // Deliberately quiet spectral glyph: a thin translucent core and faint halo.
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle=pal.primary;ctx.globalAlpha=alpha*.085;ctx.lineWidth=2.3*s;ctx.shadowColor=pal.primary;ctx.shadowBlur=1.5*s;ctx.stroke();
  ctx.strokeStyle=pal.highlight;ctx.globalAlpha=alpha*.34;ctx.lineWidth=1.25*s;ctx.shadowBlur=.65*s;ctx.stroke();ctx.restore();
 }else softStroke(ctx,pal.highlight,(kind==='focus'?1.4:2.2)*s,alpha,pal.primary);
 ctx.restore();
}
function glyphSprite(kind,pal){return cache.get(kind+':'+pal.primary+':'+pal.highlight,72,(g,n)=>paintBuffGlyph(g,kind,n/2,n/2,3,1,pal));}
export function* buffWarmTasks(){for(const kind of ['regen','anchor','focus'])yield ()=>glyphSprite(kind,effectPalette(kind));}
export function drawBuffGlyph(ctx,kind,x,y,s,alpha,pal){
 if(alpha<=0)return;
 const sprite=glyphSprite(kind,pal);
 if(sprite&&typeof ctx.drawImage==='function'){
  const extent=24*s;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(sprite,x-extent/2,y-extent/2,extent,extent);ctx.restore();
 }else paintBuffGlyph(ctx,kind,x,y,s,alpha,pal);
}
export function drawBuffGlyphs(ctx,kind,b,time,id,animate,pal,remaining=Infinity){
 if(remaining<=0)return;
 const count=animate?5:3,fade=Math.min(1,remaining/.20);
 const size=Math.max(.85,Math.min(1.55,b.scale||1));
 const width=Math.max(11,b.rx*.78),height=Math.max(17,b.ry*.95);
 const seed=(Number(id)||0)*.173+(kind==='anchor'?.37:kind==='focus'?.71:0);
 for(let i=0;i<count;i++){
  const phase=animate?((time/.95+i/count+seed)%1+1)%1:(i+.5)/count;
  const side=(i%2?1:-1),jitter=.66+.30*Math.sin(i*2.4+seed);
  // Begin near the lower body, spread gently outward, and dissolve near the shoulders.
  const x=b.x+side*width*(jitter+.32*phase)+(animate?Math.sin(phase*Math.PI*2+i)*2*size:0);
  const y=Math.max(6-ARENA_HEADROOM,b.y+b.ry*.58-phase*height*1.48);
  const opacity=animate?Math.min(1,phase/.12,(1-phase)/.28):.92;
  drawBuffGlyph(ctx,kind,x,y,size*(.89+.12*(i%3)),fade*opacity,pal);
 }
}
