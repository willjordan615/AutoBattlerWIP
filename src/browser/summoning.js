// Short, deterministic presentation effect; never introduces a spawn delay.
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-10-terrain-readability-5926';
import {CHASSIS,radiusOf} from '../simulation.js?v=engine-360-r16';
export const SUMMON_DURATION=.35,REDUCED_SUMMON_DURATION=.12;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const cache=createVfxSpriteCache(4);
export function summonPose(time,{reducedMotion=false,saver=false}={}){
 const duration=reducedMotion?REDUCED_SUMMON_DURATION:SUMMON_DURATION;
 if(!Number.isFinite(time)||time<0||time>=duration)return null;
 const t=clamp(time/duration);
 // Readable immediately: the coin, health bar and team marker remain solid.
 const opacity=.36+.64*smooth(t/.76);
 const glow=reducedMotion?0:.38*(1-smooth(t));
 return {opacity,glow,progress:t,motes:reducedMotion||saver?0:3};
}
function sprite(color){
 if(!/^#[0-9a-f]{6}$/i.test(color||''))return null;
 return cache.get(color,64,(c,n)=>{
  const g=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
  g.addColorStop(0,color+'cc');g.addColorStop(.42,color+'88');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,n,n);
 });
}
export function summonWarmTasks(colors){return colors.map(color=>()=>sprite(color));}
const radius=u=>CHASSIS[u.type]&&u.chassis?radiusOf(u):11;
export function drawSummonGround(ctx,battle,colors,pose){
 if(!pose||!pose.glow)return;
 ctx.save();ctx.beginPath();ctx.rect(20,20,680,480);
 for(const o of battle.arena?.obstacles||[])ctx.rect(o.x,o.y,o.w,o.h);
 ctx.clip('evenodd');
 for(const u of battle.units||[]){
  if(u.hp<=0)continue;
  const art=sprite(colors[u.owner]),r=radius(u),rx=(r+12)*(1+pose.progress*.23),ry=rx*.66;
  if(!art)continue;
  ctx.globalAlpha=pose.glow;ctx.drawImage(art,u.x-rx,u.y-ry,rx*2,ry*2);
 }
 ctx.restore();
}
export function drawSummonMotes(ctx,p,pose){
 if(!pose?.motes)return;
 const t=pose.progress,alpha=.55*Math.sin(Math.PI*t);
 if(alpha<=0)return;
 ctx.save();ctx.fillStyle=p.color;ctx.globalAlpha=alpha;
 for(let i=0;i<pose.motes;i++){
  const phase=(p.id||0)*2.399963+i*2.0944,x=p.x+Math.cos(phase)*(p.r+5+t*5),y=p.y+Math.sin(phase)*p.r*.48-t*(12+i*4);
  ctx.beginPath();ctx.arc(x,y,1.5-i*.18,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}

// Scene handoffs are cosmetic and use wall-clock progress, never simulation ticks.
export const SCENE_SUMMON_MS=480;
export function sceneSummonPose(progress,direction='in',{saver=false}={}){
 const t=clamp(progress),p=direction==='out'?1-t:t;
 return {opacity:smooth(p),glow:.72*Math.sin(Math.PI*t),progress:direction==='out'?t:1-t,motes:saver?2:6};
}
