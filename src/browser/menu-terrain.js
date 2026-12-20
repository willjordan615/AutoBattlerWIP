// Isolated courtyard reward state; the shared terrain engine owns every effect.
import {terrainActive} from '../engine/terrain.js?v=engine-360-r16';
export const MENU_TERRAIN_SIZE=128, MENU_TERRAIN_CYCLE_MS=2000;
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
   return freeze({x:p.x,y:p.y,w:MENU_TERRAIN_SIZE,h:MENU_TERRAIN_SIZE,shape:'circle',tags,properties,cycle:cycle||null});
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
 function selection(now){
  return last&&Number.isFinite(now)&&now>=last.at&&now-last.at<=MENU_TERRAIN_CYCLE_MS?presets[patches[last.index].type].name:null;
 }
 return {update,tap,selection,get pending(){return pending;},get next(){return next;},get count(){return patches.length;}};
}
import {drawMenuSpikes} from './menu-spike-art.js?v=2026-12-20-population-rate-6122';
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-20-population-rate-6122';
import {BUDGETS} from './vfx-particles.js?v=2026-12-20-population-rate-6122';
// Soft circular decals match the actual ground-effect radius.
const STYLES=Object.freeze({
 periodic:{rgb:'146,110,102',alpha:.045},
 damage:{rgb:'245,139,70',alpha:.12,emitter:'terrainFire',every:3,scale:1,opacity:.94,vy:-17},
 slow:{rgb:'118,195,221',alpha:.09,emitter:'terrainFrost',every:5,scale:1,opacity:.65,vy:-2},
 beneficial:{rgb:'94,214,141',alpha:.10,emitter:'terrainHeal',every:4,scale:1,opacity:.95,vy:-12},
 obscure:{rgb:'169,183,179',alpha:.07,emitter:'terrainFog',every:3,scale:1,opacity:.62,vy:0}
});
const decals=createVfxSpriteCache(5);
const kind=o=>o.tags.includes('periodic')?'periodic':o.tags[0];
// Permanent semantic marks, cached with the feathered ground decal.
function paintTerrainMarks(ctx,key,x,y,w,h){
 ctx.save();ctx.translate(x,y);ctx.scale(w/128,h/128);
 if(key==='periodic'){
  for(let row=0;row<5;row++)for(let col=0;col<5;col++){
   const dx=(col-2)*.19,dy=(row-2)*.19;if(Math.hypot(dx,dy)>.48)continue;
   ctx.beginPath();ctx.ellipse(64+128*dx,64+128*dy,4.8,3.2,0,0,Math.PI*2);
   ctx.fillStyle='rgba(24,21,23,.83)';ctx.fill();ctx.strokeStyle='rgba(190,171,146,.70)';ctx.lineWidth=1.5;ctx.stroke();
  }
  ctx.restore();return;
 }
 const palette={damage:['#e88042','#ffe1a0'],slow:['#6db6d6','#d8f6ff'],beneficial:['#58b77d','#c5ffbd'],obscure:['#9eaaa9','#e8f0ec']}[key];
 if(!palette){ctx.restore();return;}
 ctx.lineCap='round';ctx.lineJoin='round';
 for(const [px,py] of [[64,64],[40,40],[88,40],[40,88],[88,88]]){
  ctx.save();ctx.translate(px,py);ctx.globalAlpha=key==='obscure'?.59:.77;
  ctx.strokeStyle=palette[1];ctx.fillStyle=palette[0];ctx.lineWidth=1.5;
  if(key==='damage'){
   ctx.beginPath();ctx.moveTo(0,-13);ctx.bezierCurveTo(2,-5,11,-2,9,5);ctx.bezierCurveTo(7,12,-7,12,-9,4);ctx.bezierCurveTo(-11,-1,-6,-6,-4,-8);ctx.quadraticCurveTo(-4,-2,0,-1);ctx.quadraticCurveTo(3,-7,0,-13);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(6,5,0,8);ctx.quadraticCurveTo(-5,5,0,0);ctx.fillStyle=palette[1];ctx.fill();
  }else if(key==='slow'){
   ctx.beginPath();for(let i=0;i<6;i++){
    const a=i*Math.PI/3,c=Math.cos(a),s=Math.sin(a);ctx.moveTo(0,0);ctx.lineTo(c*11,s*11);
    for(const sign of [-1,1]){ctx.moveTo(c*7,s*7);ctx.lineTo(c*4+sign*s*4,s*4-sign*c*4);}
   }ctx.lineWidth=3.2;ctx.strokeStyle=palette[0];ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle=palette[1];ctx.stroke();
  }else if(key==='beneficial'){
   ctx.beginPath();ctx.moveTo(-4,-11);ctx.lineTo(4,-11);ctx.lineTo(4,-4);ctx.lineTo(11,-4);ctx.lineTo(11,4);ctx.lineTo(4,4);ctx.lineTo(4,11);ctx.lineTo(-4,11);ctx.lineTo(-4,4);ctx.lineTo(-11,4);ctx.lineTo(-11,-4);ctx.lineTo(-4,-4);ctx.closePath();ctx.fill();ctx.stroke();
  }else{
   for(let i=-1;i<=1;i++){const yy=i*6;ctx.beginPath();ctx.moveTo(-13,yy);ctx.bezierCurveTo(-7,yy-5,-2,yy+5,4,yy);ctx.quadraticCurveTo(8,yy-2,13,yy);ctx.lineWidth=4;ctx.strokeStyle=palette[0];ctx.stroke();ctx.lineWidth=1.4;ctx.strokeStyle=palette[1];ctx.stroke();}
  }
  ctx.restore();
 }
 ctx.restore();
}
function paintDecal(ctx,n,style,key){
 // Exact circular mask with a gentle feather at the outer radius.
 const im=ctx.createImageData(n,n);
 const [r,g,b]=style.rgb.split(',').map(Number);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=Math.abs((x+.5)/n*2-1),v=Math.abs((y+.5)/n*2-1),d=Math.hypot(u,v);
  const a=Math.max(0,Math.min(1,(1-d)/.23)),i=(y*n+x)*4;
  im.data[i]=r;im.data[i+1]=g;im.data[i+2]=b;im.data[i+3]=Math.round(255*a*a*style.alpha);
 }
 ctx.putImageData(im,0,0);paintTerrainMarks(ctx,key,0,0,n,n);
}
export function drawMenuTerrain(ctx,battle,reducedMotion=false){
 let spikes=0;
 for(const o of battle.arena.terrain||[]){
  const key=kind(o),style=STYLES[key];
  if(!style)continue;
  const {x,y,w,h}=o,art=decals.get(key,128,(g,n)=>paintDecal(g,n,style,key));
  ctx.save();ctx.globalAlpha=1;
  if(art)ctx.drawImage(art,x,y,w,h);
  else{ctx.globalAlpha=style.alpha;const g=ctx.createRadialGradient(x+w/2,y+h/2,0,x+w/2,y+h/2,Math.min(w,h)/2);g.addColorStop(0,'rgba('+style.rgb+',1)');g.addColorStop(1,'rgba('+style.rgb+',0)');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);ctx.globalAlpha=1;paintTerrainMarks(ctx,key,x,y,w,h);}
  ctx.restore();
  if(key==='periodic')spikes+=drawMenuSpikes(ctx,o,battle.time,reducedMotion);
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
  if(!style?.emitter||!terrainActive(o,battle.time)||(battle.tick+i)%(style.every*step)!==0)continue;
  const n=particles.active.length,opts={terrainRegion:o,radius:Math.min(o.w,o.h)*.43,scale:style.scale*Math.min(1.4,Math.sqrt(Math.min(o.w,o.h)/64)),opacity:style.opacity,vy:style.vy};
  particles.emit(style.emitter,o.x+o.w/2,o.y+o.h/2,undefined,opts);
  if(key==='damage'&&battle.tick%2===0&&count+particles.active.length-n<cap)particles.emit('terrainEmber',o.x+o.w/2,o.y+o.h/2,undefined,{...opts,vy:-25,opacity:1});
  count+=particles.active.length-n;
 }
}
export function drawMenuTerrainPrompt(ctx,time,reducedMotion=false,right=680){
 ctx.save();ctx.globalAlpha=reducedMotion?1:.68+.32*Math.cos(time*Math.PI);
 ctx.textAlign='right';ctx.textBaseline='top';ctx.font='bold 22px system-ui';
 ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#171c20';ctx.fillStyle='#f4dfae';
 ctx.strokeText('Tap Anywhere',right,34);ctx.fillText('Tap Anywhere',right,34);ctx.restore();
}

export function drawMenuTerrainSelection(ctx,name,center=360){
 if(!MENU_TERRAIN_TYPES.includes(name))return;
 const label=name[0].toUpperCase()+name.slice(1),s=ctx.canvas.width/720;
 ctx.save();ctx.setTransform(s,0,0,s,0,0);ctx.globalAlpha=1;
 ctx.textAlign='center';ctx.textBaseline='top';ctx.font='bold 34px system-ui';
 ctx.lineJoin='round';ctx.lineWidth=6;ctx.strokeStyle='#171c20';ctx.fillStyle='#f4dfae';
 ctx.strokeText(label,center,12);ctx.fillText(label,center,12);ctx.restore();
}
