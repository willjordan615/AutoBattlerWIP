import {animationFields} from './animation-motion.js?v=2026-12-18-movement-efficiency-6114';
// Ground-only cached light/shadow sprites. One bounded cache, no per-frame
// blur filters or gradient creation on supported Canvas implementations.
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-18-movement-efficiency-6114';
import {poseFor} from '../standee-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {radiusOf,CHASSIS} from '../simulation.js?v=engine-360-r16';
import {defeatPose} from './defeat-visual.js?v=2026-12-18-movement-efficiency-6114';
import {victoryHop} from './victory-replay.js?v=2026-12-18-movement-efficiency-6114';
import {projectileStyle} from './vfx-particles.js?v=2026-12-18-movement-efficiency-6114';
const COLORS={shadow:'28,25,24',ember:'255,151,72',frost:'127,219,255',arcane:'173,133,255',lightning:'147,180,255'};
const cache=createVfxSpriteCache(5);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const radius=u=>CHASSIS[u.type]&&u.chassis?radiusOf(u):11;
function sprite(kind){
 return cache.get(kind,64,(ctx,n)=>{
  const rgb=COLORS[kind],g=ctx.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
  for(const [p,a] of [[0,1],[.25,.8],[.58,.34],[1,0]])g.addColorStop(p,'rgba('+rgb+','+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
 });
}
export function groundWarmTasks(){return Object.keys(COLORS).map(kind=>()=>sprite(kind));}
function pool(ctx,kind,x,y,rx,ry,alpha){
 if(alpha<=0)return;
 const art=sprite(kind);if(!art)return; // No allocation-heavy fallback on older devices.
 ctx.globalAlpha=alpha;ctx.drawImage(art,x-rx,y-ry,rx*2,ry*2);
}
export function groundShadow(u,time,{animate=true,jump=0,fall=0,alpha=1}={}){
 const r=radius(u),heavy=u.type==='bruiser',bob=poseFor({id:u.id,type:u.type,r,facing:u.facing,moving:Math.hypot(u.intent?.x||0,u.intent?.y||0)>.1,attackPhase:u.attack?.phase,attackElapsed:u.attack?.elapsed,...animationFields(u),jump},time,animate).bob;
 const height=Math.max(0,bob),stretch=1+height*.025+Math.abs(fall)*.22;
 return {x:u.x+r*.48+7+height*.45+fall*3,y:u.y+r*.30+5+height*.24,rx:(r+9)*1.75*stretch,ry:(r+6)*.92*stretch,alpha:alpha*(heavy?.76:.66)/(1+height*.055)};
}
export function groundLights(battle,appearance=()=>0,limit=24){
 const lights=[],now=battle.time;
 const add=(kind,x,y,r,alpha)=>{if(lights.length<limit)lights.push({kind,x,y,r,alpha});};
 // Prioritize moving spell lights and active effects over persistent enchantments.
 for(const p of battle.projectiles||[]){
  const mods=p.source?.chassis?.mods||{},kind=mods.burning?'ember':mods.chain?'lightning':projectileStyle(appearance(p.source))==='orb'?'arcane':null;
  if(kind)add(kind,p.x,p.y,38,.58);
 }
 for(const u of battle.units||[]){
  if(u.hp<=0)continue;
  const r=radius(u);
  if(u.effects?.burn?.until>now)add('ember',u.x,u.y,r*2.9+16,.52);
  if((u.shieldUntil>now&&u.shield>0)||u.bulwarkUntil>now||u.fortifyUntil>now)add('frost',u.x,u.y,r*3+14,.42);
 }
 for(const z of battle.zones||[])if(z.until>now)add(z.slow?'frost':'ember',z.x,z.y,clamp(z.radius*1.40,32,125),.27);
 for(const u of battle.units||[]){
  if(u.hp<=0)continue;
  const mods=u.chassis?.mods||{},kind=mods.burning?'ember':mods.chain?'lightning':null;
  if(kind)add(kind,u.x,u.y,radius(u)*2.5+13,.30);
 }
 return lights;
}
export function drawGroundLighting(ctx,battle,{profile,settings,standeeActive,celebration,defeats=[],defeatTime=battle?.time,appearance=()=>0,actorAlpha=1,animateActors=true}={}){
 if(!battle)return;
 const quality=profile?.qualityFps??profile?.fps,animate=!settings?.reducedMotion&&quality>20;
 // Clip to playable stone, excluding obstacles; never tint the back wall.
 ctx.save();ctx.beginPath();ctx.rect(20,20,680,480);
 for(const o of battle.arena?.obstacles||[])ctx.rect(o.x,o.y,o.w,o.h);
 ctx.clip('evenodd');
 for(const u of battle.units||[]){
  if(u.hp<=0)continue;
  const jump=celebration&&u.owner===celebration.winner?victoryHop(u.id,celebration.elapsed):0;
  const p=groundShadow(u,battle.time,{animate:standeeActive&&animateActors,jump});
  pool(ctx,'shadow',p.x,p.y,p.rx,p.ry,p.alpha*actorAlpha*(u.menuOpacity??1));
 }
 for(const e of defeats){
  if(e.kind!=='defeat'||defeatTime-e.born<0||defeatTime-e.born>=e.duration)continue;
  const u=battle.units?.find(u=>u.id===e.id),p=defeatPose(defeatTime-e.born,e.type,false,e.variant);
  const q=groundShadow({...u,...e,x:e.x+(e.direction||1)*p.drop,y:e.y},battle.time,{animate:false,fall:(e.direction||1)*p.tilt,alpha:p.alpha});
  pool(ctx,'shadow',q.x,q.y,q.rx,q.ry,q.alpha);
 }
 // Standard alpha compositing keeps lights subtle and cheaper than a full
 // additive offscreen lighting pass; the pools lie beneath all miniatures.
 const limit=Math.min(profile?.lightLimit??Infinity,quality<=20?10:quality>=60?32:24);
 for(const light of groundLights(battle,appearance,limit))pool(ctx,light.kind,light.x,light.y,light.r,light.r*.72,light.alpha*actorAlpha);
 ctx.restore();
}
