import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
// Decoration only: independent of combat RNG, unit effects and particle budgets.
// Low contrast, behind characters, with static alternatives on Saver/reduced motion.
import {paintBanner,clothPoint} from '../courtyard-art.js?v=b2-ground';
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-20-population-rate-6122';
export const BANNERS=Object.freeze([116,360,604]);
export const TORCHES=Object.freeze([238,482]);
const cache=createVfxSpriteCache(2);
function glow(kind){
 return cache.get(kind,96,(c,n)=>{
  const g=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2),rgb=kind==='wall'?'239,173,89':'222,161,83';
  for(const [p,a] of [[0,1],[.28,.64],[.62,.22],[1,0]])g.addColorStop(p,'rgba('+rgb+','+a+')');
  c.fillStyle=g;c.fillRect(0,0,n,n);
 });
}
export function courtyardWarmTasks(){return ['wall','floor'].map(k=>()=>glow(k));}
export function ambientPose(time,index,animate=true){
 const t=animate?Math.max(0,Number.isFinite(time)?time:0):0,phase=index*2.37;
 return {sway:animate?4.8*Math.sin(t*1.45+phase)+1.7*Math.sin(t*2.31+phase):0,
  flicker:animate?1+.095*Math.sin(t*8.3+phase)+.045*Math.sin(t*13.7+phase*.7):1,
  bend:animate?2.3*Math.sin(t*5.1+phase):0};
}
// Distance to the lower edge of each hanging banner, in arena coordinates.
// Smooth falloff to zero prevents popping when a fighter crosses the boundary.
export function bannerProximity(x,units=[]){
 let weight=0;
 for(const u of units){
  if(!(u.hp>0))continue;
  const dx=Math.max(0,Math.abs(u.x-x)-29),dy=Math.max(0,u.y+7);
  const t=Math.max(0,Math.min(1,(110-Math.hypot(dx,dy))/70));
  weight=Math.max(weight,t*t*(3-2*t));
  if(weight>=1)break;
 }
 return weight;
}
function drawGlow(c,kind,x,y,rx,ry,alpha){
 const img=glow(kind);if(!img)return;
 c.globalAlpha=alpha;c.drawImage(img,x-rx,y-ry,rx*2,ry*2);
}
// Three padded 128×176 cells. Share the decoded sheet across courtyard views.
let decorations,started=false;
function loadDecorations(){
 if(started||typeof Image!=='function')return;
 started=true;
 const im=new Image();
 im.onload=()=>{decorations=im;};
 im.src=new URL('../../assets/art/arena-skins/courtyard/heraldry.webp?v=1',import.meta.url).href;
}
function pennant(c,x,index,pose){
 const sx=index===1?128:0;
 const strips=pose.strength>0?8:1;
 for(let i=0;i<strips;i++){
  const v=i/strips,dx=strips===1?0:clothPoint(0,v,pose).x;
  c.drawImage(decorations,sx,176*v,128,176/strips,x-32+dx,-109+88*v,64,88/strips+(strips>1?.18:0));
 }
}
function torch(c,x,y,p){
 c.save();
 // A small wall-mounted decorative sconce, not a gameplay object.
 c.globalAlpha=1;
 if(decorations)c.drawImage(decorations,256,0,128,176,x-21,y-3,32,44);
 else{
 c.fillStyle='#242825';c.fillRect(x-5,y+7,10,20);
 c.fillStyle='#665441';c.fillRect(x-8,y+7,16,5);c.fillRect(x-3,y+12,6,11);
 c.fillStyle='#a98b5d';c.fillRect(x-7,y+6,14,2);
 }
 const h=15*p.flicker,b=p.bend;
 c.fillStyle='#c98b4c';c.beginPath();c.moveTo(x-5,y+6);c.quadraticCurveTo(x-10,y-2,x+b,y-h);c.quadraticCurveTo(x+8,y-3,x+5,y+6);c.closePath();c.fill();
 c.fillStyle='#f2c887';c.beginPath();c.moveTo(x-2,y+5);c.quadraticCurveTo(x-5,y,x+b*.65,y-h*.69);c.quadraticCurveTo(x+4,y,x+2,y+5);c.closePath();c.fill();
 c.restore();
}
export function drawCourtyardAmbient(c,arena,time,{detail=true,animate=true,high=false,units=[]}={}){
 c.save();
 loadDecorations();
 // Keep wall illumination off the arena, then add a restrained floor spill.
 c.save();c.beginPath();c.rect(0,-ARENA_HEADROOM,720,ARENA_HEADROOM);c.clip();
 for(let i=0;i<TORCHES.length;i++){const p=ambientPose(time,i,animate),x=TORCHES[i];drawGlow(c,'wall',x,-45,86*p.flicker,72,.30*p.flicker);}
 c.restore();
 c.save();c.beginPath();c.rect(20,20,680,480);
 for(const o of arena?.obstacles||[])c.rect(o.x,o.y,o.w,o.h);
 c.clip('evenodd');
 for(let i=0;i<TORCHES.length;i++){const p=ambientPose(time,i,animate);drawGlow(c,'floor',TORCHES[i],23,100*p.flicker,58,.19*p.flicker);}
 c.restore();
 c.globalAlpha=1;
 for(let i=0;i<BANNERS.length;i++){
  const x=BANNERS[i],pose={strength:animate?bannerProximity(x,units):0,phase:time*2.1+(i+2)*2.37};
  if(decorations)pennant(c,x,i,pose);
  else paintBanner(c,x,-ARENA_HEADROOM,detail,pose);
 }
 for(let i=0;i<TORCHES.length;i++)torch(c,TORCHES[i],-43,ambientPose(time,i,animate));
 if(animate){
  // Fixed small count, analytic drift; confined to the rear wall and margin.
  c.save();c.beginPath();c.rect(20,-94,680,112);c.clip();
  const count=high?14:8;
  for(let i=0;i<count;i++){
   const phase=((time*.073+i*.173)%1+1)%1,x=35+(i*97)%650+Math.sin(time*.63+i*2)*9,y=13-phase*103;
   c.globalAlpha=.12*Math.sin(Math.PI*phase);c.fillStyle='#d4c6a2';c.beginPath();c.arc(x,y,i%3===0?1.55:1,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
 c.restore();
}
