// Isolated courtyard reward state; the shared terrain engine owns every effect.
import {terrainActive} from '../engine/terrain.js?v=engine-360-r16';
export const MENU_TERRAIN_SIZE=64, MENU_TERRAIN_CYCLE_MS=2000;
const freeze=(v)=>Object.freeze(v);
const presets=freeze([
 freeze({name:'fire',tags:freeze(['damage']),properties:freeze({})}),
 freeze({name:'spikes',tags:freeze(['damage','periodic']),properties:freeze({damagePerSecond:16}),cycle:freeze({period:3.5,active:1.25,offset:.5})}),
 freeze({name:'slow',tags:freeze(['slow']),properties:freeze({})}),
 freeze({name:'healing',tags:freeze(['beneficial']),properties:freeze({})}),
 freeze({name:'fog',tags:freeze(['obscure']),properties:freeze({})})
]);
export const MENU_TERRAIN_TYPES=freeze(presets.map(p=>p.name));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createMenuTerrain(battle){
 // Never mutate ARENAS[0] or another encounter's geometry.
 const original=battle.arena,base=freeze([...(original.terrain||[])]),patches=[];
 battle.arena={...original,terrain:base};
 let pending=0,next=20,last=null;
 function update(kills){
  while(kills>=next&&Number.isSafeInteger(next)){pending++;next*=2;}
 }
 function apply(){
  const terrain=freeze([...base,...patches.map(p=>{
   const {tags,properties,cycle}=presets[p.type];
   return freeze({x:p.x,y:p.y,w:MENU_TERRAIN_SIZE,h:MENU_TERRAIN_SIZE,tags,properties,cycle:cycle||null});
  })]);
  // Keep the arena identity stable for renderer caches; replace frozen region
  // array so shared geometry caches invalidate. Replan existing routes.
  battle.arena.terrain=terrain;
  for(const u of battle.units){
   u.navigation=null;u.navProgress=null;u.terrainGoal=null;u.assistedRoute=null;u.terrainGoalCheck=-Infinity;
  }
 }
 function tap(x,y,now){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(now))return false;
  if(last&&now>=last.at&&now-last.at<=MENU_TERRAIN_CYCLE_MS){
   const p=patches[last.index];p.type=(p.type+1)%presets.length;
   last.at=now;apply();return true;
  }
  if(!pending)return false;
  const half=MENU_TERRAIN_SIZE/2;
  patches.push({x:clamp(x-half,20,700-MENU_TERRAIN_SIZE),y:clamp(y-half,20,500-MENU_TERRAIN_SIZE),type:0});
  pending--;last={index:patches.length-1,at:now};apply();return true;
 }
 return {update,tap,get pending(){return pending;},get next(){return next;},get count(){return patches.length;}};
}
import {drawMenuSpikes} from './menu-spike-art.js?v=2026-12-10-menu-terrain-vfx-5920';
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-10-menu-terrain-vfx-5920';
import {BUDGETS} from './vfx-particles.js?v=2026-12-10-menu-terrain-vfx-5920';
// Soft ground decals are rasterized once. The feathered rounded footprint
// spans the existing rectangular engine region; no symbols or hard outlines.
const STYLES=Object.freeze({
 damage:{rgb:'245,139,70',alpha:.34,emitter:'terrainFire',every:3,scale:1,opacity:.94,vy:-17},
 slow:{rgb:'118,195,221',alpha:.23,emitter:'terrainFrost',every:5,scale:1,opacity:.65,vy:-2},
 beneficial:{rgb:'94,214,141',alpha:.27,emitter:'terrainHeal',every:4,scale:1,opacity:.95,vy:-12},
 obscure:{rgb:'169,183,179',alpha:.18,emitter:'terrainFog',every:3,scale:1,opacity:.62,vy:0}
});
const decals=createVfxSpriteCache(4);
const kind=o=>o.tags.includes('periodic')?'periodic':o.tags[0];
function paintDecal(ctx,n,style){
 // A superellipse keeps the real square's corners faintly visible, while
 // the main impression is a soft circular pool, not a rectangular UI tile.
 const im=ctx.createImageData(n,n);
 const [r,g,b]=style.rgb.split(',').map(Number);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=Math.abs((x+.5)/n*2-1),v=Math.abs((y+.5)/n*2-1),d=(u**6+v**6)**(1/6);
  const a=Math.max(0,Math.min(1,(1-d)/.38)),i=(y*n+x)*4;
  im.data[i]=r;im.data[i+1]=g;im.data[i+2]=b;im.data[i+3]=Math.round(255*a*a);
 }
 ctx.putImageData(im,0,0);
}
export function drawMenuTerrain(ctx,battle,reducedMotion=false){
 let spikes=0;
 for(const o of battle.arena.terrain||[]){
  const key=kind(o),style=STYLES[key];
  if(key==='periodic'){spikes+=drawMenuSpikes(ctx,o,battle.time,reducedMotion);continue;}
  if(!style)continue;
  const {x,y,w,h}=o,art=decals.get(key,64,(g,n)=>paintDecal(g,n,style));
  ctx.save();ctx.globalAlpha=style.alpha;
  if(art)ctx.drawImage(art,x,y,w,h);
  else{const g=ctx.createRadialGradient(x+w/2,y+h/2,0,x+w/2,y+h/2,Math.min(w,h)/2);g.addColorStop(0,'rgba('+style.rgb+',1)');g.addColorStop(1,'rgba('+style.rgb+',0)');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);}
  ctx.restore();
 }
 return spikes;
}
// Shared pooled particles and WebGL compositor; terrain reserves at most
// 40% of the preset budget and never displaces existing combat particles.
export function emitMenuTerrain(particles,battle,profile,reducedMotion=false){
 if(reducedMotion||!battle.arena.terrain?.length)return;
 const limit=BUDGETS[profile?.qualityFps??profile?.fps]||BUDGETS[30],cap=Math.floor(limit*.40);
 let count=particles.active.filter(p=>p.terrainRegion).length;
 const regions=battle.arena.terrain;
 const step=profile?.qualityFps<=20?2:1;
 for(let i=0;i<regions.length&&count<cap&&particles.active.length<limit*.85;i++){
  const o=regions[(i+battle.tick)%regions.length],key=kind(o),style=STYLES[key];
  if(!style||!terrainActive(o,battle.time)||(battle.tick+i)%(style.every*step)!==0)continue;
  const n=particles.active.length,opts={terrainRegion:o,box:{rx:o.w*.41,ry:o.h*.41},scale:style.scale*Math.min(o.w,o.h)/64,opacity:style.opacity,vy:style.vy};
  particles.emit(style.emitter,o.x+o.w/2,o.y+o.h/2,undefined,opts);
  if(key==='damage'&&battle.tick%2===0&&count+particles.active.length-n<cap)particles.emit('terrainEmber',o.x+o.w/2,o.y+o.h/2,undefined,{...opts,vy:-25,opacity:1});
  count+=particles.active.length-n;
 }
}
export function drawMenuTerrainPrompt(ctx,time,reducedMotion=false){
 ctx.save();ctx.globalAlpha=reducedMotion?1:.68+.32*Math.cos(time*Math.PI);
 ctx.textAlign='right';ctx.textBaseline='top';ctx.font='bold 22px system-ui';
 ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#171c20';ctx.fillStyle='#f4dfae';
 ctx.strokeText('Tap Anywhere',680,34);ctx.fillText('Tap Anywhere',680,34);ctx.restore();
}
