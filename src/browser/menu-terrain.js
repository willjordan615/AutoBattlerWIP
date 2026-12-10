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
import {drawMenuSpikes} from './menu-spike-art.js?v=2026-12-10-menu-spikes-5919';
const colors={damage:['#a74b34','#ffd6a1'],periodic:['#8e557d','#f8cef1'],slow:['#69563a','#f1d1a0'],beneficial:['#38684b','#cbf5b4'],obscure:['#768a81','#e5eee5']};
// Existing lab terrain palette, without diagnostic text. No new art assets or
// terrain rules, and no per-frame gradients, textures or particle emitters.
export function drawMenuTerrain(ctx,battle,reducedMotion=false){
 let spikes=0;
 for(const o of battle.arena.terrain||[]){
  const key=o.tags.includes('periodic')?'periodic':o.tags[0],style=colors[key];
  if(!style)continue;
  if(key==='periodic'){spikes+=drawMenuSpikes(ctx,o,battle.time,reducedMotion);continue;}
  const {x,y,w,h}=o,active=terrainActive(o,battle.time);
  ctx.save();ctx.globalAlpha=active?.58:.23;ctx.fillStyle=style[0];ctx.fillRect(x,y,w,h);
  ctx.globalAlpha=active?.78:.34;ctx.strokeStyle=style[1];ctx.lineWidth=1.2;
  ctx.setLineDash(active?[]:[4,4]);ctx.strokeRect(x+.7,y+.7,w-1.4,h-1.4);ctx.setLineDash([]);
  ctx.fillStyle=style[1];
  for(let j=1;j<=3;j++)for(let i=1;i<=3;i++){
   const px=x+w*i/4,py=y+h*j/4;
   ctx.beginPath();
   if(key==='damage'){ctx.moveTo(px-3,py+4);ctx.quadraticCurveTo(px-6,py,px,py-6);ctx.quadraticCurveTo(px+6,py,px+3,py+4);ctx.closePath();ctx.fill();}
   else if(key==='beneficial'){ctx.fillRect(px-4,py-1,8,2);ctx.fillRect(px-1,py-4,2,8);}
   else if(key==='slow'){ctx.moveTo(px-4,py-2);ctx.lineTo(px,py+2);ctx.lineTo(px+4,py-2);ctx.stroke();}
   else {ctx.ellipse(px,py,6,2.5,0,0,Math.PI*2);ctx.fill();}
  }
  ctx.restore();
 }
 return spikes;
}
export function drawMenuTerrainPrompt(ctx,time,reducedMotion=false){
 ctx.save();ctx.globalAlpha=reducedMotion?1:.68+.32*Math.cos(time*Math.PI);
 ctx.textAlign='right';ctx.textBaseline='top';ctx.font='bold 22px system-ui';
 ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#171c20';ctx.fillStyle='#f4dfae';
 ctx.strokeText('Tap Anywhere',680,34);ctx.fillText('Tap Anywhere',680,34);ctx.restore();
}
