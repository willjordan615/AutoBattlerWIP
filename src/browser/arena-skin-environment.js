import {ambientPose,bannerProximity} from './courtyard-ambient.js?v=2026-12-10-terrain-readability-5926';
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-10-terrain-readability-5926';
// Bounded, shared cosmetic sprite cache. No new particle simulation or per-frame gradients.
const cache=createVfxSpriteCache(16);
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(',');
function glowSprite(color){
 return cache.get(color,96,(c,n)=>{
  const g=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2),v=rgb(color);
  for(const [p,a] of [[0,1],[.25,.70],[.58,.24],[1,0]])g.addColorStop(p,'rgba('+v+','+a+')');
  c.fillStyle=g;c.fillRect(0,0,n,n);
 });
}
function glow(c,color,x,y,rx,ry,alpha){
 const im=glowSprite(color);if(!im||alpha<=0)return;
 c.save();c.globalAlpha=Math.min(.85,alpha);c.drawImage(im,x-rx,y-ry,rx*2,ry*2);c.restore();
}
function clipRect(c,r){c.beginPath();c.rect(...r);c.clip();}
function place(im,p){const w=im.width/im.height*p.height;return {im,x:p.x-w/2,y:p.bottom-p.height,w,h:p.height};}
function anchor(box,a){return [box.x+box.w*a[0],box.y+box.h*a[1]];}
function prop(c,b,m,time,i,animate,high,units){
 const p=b.im;if(!m||!animate||!m.amplitude){c.drawImage(p,b.x,b.y,b.w,b.h);return;}
 const strips=high?8:6,step=p.height/strips,phase=i*2.37;
 const strength=m.amplitude+m.reactivity*bannerProximity(b.x+b.w/2,units);
 for(let n=0;n<strips;n++){
  const f=(n+.5)/strips,weight=m.kind==='plant'?(1-f)**2:f*f;
  const dx=strength*weight*(.72*Math.sin(time*1.72+phase-f*1.6)+.28*Math.sin(time*2.87+phase));
  c.drawImage(p,0,n*step,p.width,step,b.x+dx,b.y+n*b.h/strips,b.w,b.h/strips+.18);
 }
}
export function createEnvironmentPainter(){
 // Resolve the small placement list only when selection or asset set changes.
 let key=null,lastImages=null,resolved=[],lights=[];
 return function paint(c,manifest,selection,images,arena,time,{animate=true,high=false,units=[]}={}){
  const k=JSON.stringify(selection);
  if(key!==k||lastImages!==images){key=k;lastImages=images;resolved=manifest.placements.flatMap((p,i)=>{const id=selection[p.slot],im=images.get(id);return im?[{...place(im,p),p,i,behavior:manifest.props[id]}]:[];});lights=resolved.filter(b=>b.behavior.light);}
  const t=animate&&Number.isFinite(time)?Math.max(0,time):0;
  const flicker=b=>animate?Math.max(.73,Math.min(1.27,1+2*(ambientPose(t,b.i,true).flicker-1))):1;
  c.save();
  // Broad light behind fixtures and combatants; spill stays inside the field and off obstacle bases.
  c.save();clipRect(c,[0,-112,720,112]);
  for(const b of lights){const l=b.behavior.light,[x,y]=anchor(b,l.anchor),f=flicker(b);glow(c,l.color,x,y,l.wallRadius[0]*f,l.wallRadius[1]*f,l.wallAlpha*f);}
  c.restore();
  c.save();c.beginPath();c.rect(20,20,680,480);for(const o of arena?.obstacles||[])c.rect(o.x,o.y,o.w,o.h);c.clip('evenodd');
  for(const b of lights){const l=b.behavior.light,[x]=anchor(b,l.anchor),f=flicker(b);glow(c,l.color,x,23,l.floorRadius[0]*f,l.floorRadius[1]*f,l.floorAlpha*f);}
  c.restore();
  c.save();clipRect(c,[0,-112,720,112]);
  for(const b of resolved){
   const v=b.behavior;
   prop(c,b,v.motion,t,b.i,animate,high,units);
   // Emissive core is painted AFTER fixture art so a lantern is visibly lit.
   if(v.light){const l=v.light,[x,y]=anchor(b,l.anchor),f=flicker(b);glow(c,l.color,x,y,l.coreRadius*f,l.coreRadius*f,l.coreAlpha*f);}
   if(v.reflect){const r=v.reflect,[x,y]=anchor(b,r.anchor),phase=t*1.4+b.i,amp=animate?(.5+.5*Math.sin(phase)):.55;
    glow(c,r.color,x+(animate?3*Math.sin(phase):0),y,r.radius*.65,r.radius,r.alpha*amp);}
  }
  const a=manifest.ambient;if(a&&animate){c.save();clipRect(c,a.bounds);const [x,y,w,h]=a.bounds,count=high?a.highCount:a.count;c.fillStyle=a.color;
   for(let i=0;i<count;i++){const p=((t*.085+i*.173)%1+1)%1;c.globalAlpha=a.alpha*Math.sin(Math.PI*p);c.beginPath();c.arc(x+12+(i*97)%(w-24)+Math.sin(t*.67+i*2)*10,y+h-p*h,i%3===0?1.9:1.2,0,Math.PI*2);c.fill();}
   c.restore();}
  c.restore();c.restore();
 };
}
