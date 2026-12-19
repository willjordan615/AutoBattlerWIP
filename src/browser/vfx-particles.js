// Client-only VFX. Pooled emitters, cosmetic palette IDs and independent local RNG.
import {createVfxSpriteCache} from './vfx-sprite-cache.js?v=2026-12-18-movement-efficiency-6114';
import {bodyBounds,bodyPoint,eventBody,projectilePoint,weaponPoint} from './vfx-anchor.js?v=2026-12-18-movement-efficiency-6114';
export const PALETTES=Object.freeze({
 ivory:{primary:'#e8b879',secondary:'#bc8458',highlight:'#fff4d8'},
 arcane:{primary:'#ab89ed',secondary:'#695ed1',highlight:'#f7eaff'},
 frost:{primary:'#77d9ed',secondary:'#4b8cbf',highlight:'#effcff'},
 emerald:{primary:'#78cc9a',secondary:'#458e70',highlight:'#edfff0'},
 ember:{primary:'#f7a35e',secondary:'#b95a41',highlight:'#fff2bb'},
 crimson:{primary:'#dd495d',secondary:'#9a2947',highlight:'#ff9ba3'},
 dust:{primary:'#b5a18c',secondary:'#796b60',highlight:'#e4d3bd'},
 stability:{primary:'#829bc2',secondary:'#465b7c',highlight:'#c5e6ff'},
 agility:{primary:'#b9f39a',secondary:'#6cbd78',highlight:'#eaffce'},
 mist:{primary:'#b9c4c2',secondary:'#778784',highlight:'#e0e6e3'},
 lightning:{primary:'#a4c2ff',secondary:'#787cdb',highlight:'#f3f6ff'}
});
// Default semantic families, shared by particles and Canvas status cues.
export const EFFECT_FAMILIES=Object.freeze({
 anchor:'stability',steadfast:'stability',resolve:'stability',
 haste:'agility',rally:'agility',dash:'agility',dodge:'agility',backstep:'agility',flank:'agility',intercept:'agility',evade:'agility',disengage:'agility',followthrough:'agility',
 precision:'ivory',momentum:'ivory',rear:'ivory',area:'ivory',focus:'ivory',bounce:'ivory',sunder:'ivory',retaliation:'ember',
 aegis:'frost',bulwark:'frost',fortify:'frost',shieldAbsorb:'frost',shieldBreak:'frost',inspiration:'frost',disruption:'frost',wake:'frost',
 resonance:'arcane',expose:'arcane',coordinated:'arcane',chain:'lightning',chainWeapon:'lightning',chainProjectile:'lightning',burningWeapon:'ember',burningProjectile:'ember',repulsion:'arcane',
 hook:'ivory',whirlwind:'ivory',phantom:'arcane',quake:'ember',suppress:'stability',exchange:'lightning',tether:'arcane',echo:'lightning',hex:'crimson',stasis:'frost',summon:'emerald',enlarge:'agility',
 regen:'emerald',siphon:'crimson',burning:'ember',hazard:'ember',taunt:'ember',stun:'ivory'
});
export function effectPalette(kind,override,fallback='ivory'){return resolvePalette(override,Object.hasOwn(EFFECT_FAMILIES,kind)?EFFECT_FAMILIES[kind]:fallback);}
const def=(count,life,speed,size,gravity,glow,palette)=>({count,life,speed,size,gravity,glow,palette});
export const EMITTERS=Object.freeze({
 impact:def(9,.28,58,8,22,.8,'ivory'),contact:def(4,.22,35,6,12,.55,'ivory'),
 wall:def(7,.4,36,8,30,.18,'dust'),footDust:def(1,.36,5,8,-3,0,'dust'),moveDust:def(4,.32,19,12,4,0,'dust'),landDust:def(3,.26,14,10,1,0,'dust'),arrowTrail:def(2,.19,8,5,0,.35,'ivory'),
 magicTrail:def(3,.34,18,13,-6,1,'arcane'),chain:def(4,.27,28,10,0,.9,'lightning'),
 burningWeapon:def(1,.44,8,9,-22,.85,'ember'),burningProjectile:def(1,.35,8,8,-20,.85,'ember'),
 chainWeapon:def(1,.27,21,8,0,.95,'lightning'),chainProjectile:def(1,.20,18,7,0,.95,'lightning'),
 ember:def(2,.5,11,9,-26,.65,'ember'),hazard:def(2,.65,10,11,-13,.4,'ember'),
 terrainFire:def(4,.85,8,15,-18,.85,'ember'),terrainEmber:def(2,.70,11,7,-20,.85,'ember'),
 terrainFrost:def(3,1.30,5,23,-2,.25,'frost'),terrainHeal:def(3,1.10,6,12,-10,.65,'emerald'),terrainFog:def(4,1.65,5,28,0,0,'mist'),
 frost:def(2,.55,10,9,-10,.3,'frost'),fade:def(16,.55,42,12,-12,.7,'ivory'),
 guard:def(6,.3,36,8,0,.55,'frost'),anchor:def(2,.42,8,7,-15,.25,'stability'),
 regen:def(3,.65,5,9,-12,.7,'emerald'),
 siphon:def(8,.48,0,11,0,.65,'crimson'),
 sunder:def(5,.36,27,7,24,.25,'ivory'),
 slow:def(2,.42,8,8,-6,.35,'frost'),
 haste:def(2,.26,8,6,0,.35,'agility'),
 focus:def(5,.3,20,8,-8,.7,'ivory'),
 rally:def(5,.35,28,7,-8,.5,'agility'),
 inspiration:def(2,.55,6,7,-12,.45,'frost'),
 shieldBreak:def(8,.36,33,9,14,.7,'frost'),bounce:def(5,.25,40,8,0,.8,'ivory'),
 enhanced:def(4,.24,32,8,0,.7,'ivory'),retaliation:def(5,.28,30,9,-8,.8,'ember'),
 resonance:def(4,.28,26,9,0,.8,'arcane'),evade:def(3,.22,15,8,0,.5,'agility')
});
export const BUDGETS=Object.freeze({20:100,30:300,60:600});
const MAX=600,hex=/^#[0-9a-f]{6}$/i,cache=new Map();
function rgb(c){if(!cache.has(c)){if(cache.size>=96)cache.clear();cache.set(c,[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255));}return cache.get(c);}
export function resolvePalette(value,fallback='ivory'){
 const base=Object.hasOwn(PALETTES,fallback)?PALETTES[fallback]:PALETTES.ivory;
 if(typeof value==='string')return Object.hasOwn(PALETTES,value)?PALETTES[value]:base;
 if(!value||typeof value!=='object')return base;
 return Object.fromEntries(['primary','secondary','highlight'].map(k=>[k,typeof value[k]==='string'&&hex.test(value[k])?value[k]:base[k]]));
}
export function projectileStyle(appearance,override){return override==='orb'||override==='arrow'?override:appearance===1||appearance===3||appearance===5?'orb':'arrow';}
export function createParticles(){
 const free=Array.from({length:MAX},()=>({})),active=[],seen=new Set(),dead=new Set(),status=new Map(),footsteps=new Map();
 let battle=null,clock=0,lastTick=-1,seed=123456789,limit=BUDGETS[30];
 const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 function release(i){const p=active[i];active[i]=active[active.length-1];active.pop();free.push(p);}
 function clear(){while(active.length)free.push(active.pop());seen.clear();dead.clear();status.clear();footsteps.clear();battle=null;clock=0;lastTick=-1;seed=123456789;}
 function setBudget(n){limit=Math.max(0,Math.min(MAX,n|0));while(active.length>limit)release(active.length-1);}
 function advance(now){const dt=Math.max(0,Math.min(.25,now-clock));clock=now;
  for(let i=active.length-1;i>=0;i--){const p=active[i];const previousAge=p.age;p.age+=dt;if(p.age>=p.life){release(i);continue;}if(p.transfer){const t=p.age/p.life,travel=Math.max(0,Math.min(1,t));const dest=p.destination;const point=dest?.hp>0?(p.bodyTransfer?bodyBounds(dest,now,true,p.animate):dest):{x:p.toX,y:p.toY};const dx=point.x-p.fromX,dy=point.y-p.fromY;const length=Math.max(1,Math.hypot(dx,dy)),wave=Math.sin(travel*Math.PI)*Math.sin(travel*9+p.phase)*p.wobble;p.x=p.fromX+dx*travel-dy/length*wave;p.y=p.fromY+dy*travel+dx/length*wave-14*Math.sin(travel*Math.PI);}else{const visibleDt=previousAge<0?Math.max(0,p.age):dt;p.x+=p.vx*visibleDt;p.y+=p.vy*visibleDt;p.vy+=p.gravity*visibleDt;}}
 }
 function emit(name,x,y,cosmetic,options={}){
  const d=EMITTERS[name];if(!d||!Number.isFinite(x)||!Number.isFinite(y)||!limit)return;
  const pal=effectPalette(name,cosmetic,d.palette),count=Math.max(1,Math.round(d.count*(limit<=BUDGETS[20]?.48:limit<=BUDGETS[30]?.8:1)));
  for(let i=0;i<count&&active.length<limit;i++){
   const p=free.pop(),a=random()*Math.PI*2,s=d.speed*(.35+random()*.85),j=options.radius?Math.sqrt(random())*options.radius:0;
   p.color=name==='regen'?(i%3===1?pal.secondary:pal.primary):i%4===0?pal.highlight:i%4===1?pal.secondary:pal.primary;p.rgb=rgb(p.color);
   const spread=options.spread,box=options.box,scale=options.scale||1;
   p.x=x+(box?(random()*2-1)*box.rx:Math.cos(a)*(spread?Math.sqrt(random())*spread.rx:j));p.y=y+(box?(random()*2-1)*box.ry:Math.sin(a)*(spread?Math.sqrt(random())*spread.ry:j));p.vx=Math.cos(a)*s*scale+(options.vx||0);p.vy=Math.sin(a)*s*scale+(options.vy||0);
   p.terrainRegion=options.terrainRegion??null;p.opacity=options.opacity??1;p.transfer=false;p.bodyTransfer=false;p.animate=false;p.destination=null;p.age=-Math.max(0,options.delay||0);p.life=d.life*(.72+random()*.55);p.size=d.size*(.6+random()*.65)*scale;p.gravity=d.gravity;p.glow=d.glow;if(name==='siphon'){p.transfer=true;p.bodyTransfer=!!options.bodyTransfer;p.animate=!!options.animate;p.destination=options.destination;p.fromX=p.x;p.fromY=p.y;p.toX=options.toX;p.toY=options.toY;p.phase=random()*6.28;p.wobble=(5+random()*9)*scale;p.life=.35+random()*.23+Math.min(.2,Math.hypot(p.toX-x,p.toY-y)/600);p.age=-i*.018;}active.push(p);
  }
 }
 function sync(state,profile,{appearance=()=>0,cosmetics=()=>null,reducedMotion=false,standeeActive=false,animate=!reducedMotion&&(profile?.qualityFps??profile?.fps)>20,resolveWeapon=null,resolveProjectile=null,battleIdentity=state}={}){
  if(battleIdentity!==battle||state&&state.time<clock){clear();battle=battleIdentity;clock=state?.time||0;}
  setBudget(reducedMotion?0:(BUDGETS[profile?.qualityFps??profile?.fps]||BUDGETS[30]));if(!state||!limit||lastTick===state.tick)return;
  lastTick=state.tick;advance(state.time);
  const palette=(owner,id,kind)=>cosmetics(owner,id,kind)?.palette;
  const units=state.units||[],body=(u)=>bodyBounds(u,state.time,standeeActive,animate);
  const at=(x,y,filter)=>eventBody(units,x,y,state.time,standeeActive,animate,filter);
  const around=(b,amount=.45)=>({scale:b.scale,spread:standeeActive?{rx:b.rx*amount,ry:b.ry*amount}:undefined});
  const unitEmit=(name,u,pal,vertical,spread,legacyOffset,extra={})=>{const b=body(u),pos=standeeActive?bodyPoint(b,0,vertical):{x:u.x,y:u.y+legacyOffset};emit(name,pos.x,pos.y,pal,{...extra,...around(b,spread)});};
  for(const e of state.visualEvents||[]){
   const pal=palette(e.owner,e.sourceId??e.id??e.targetId,e.kind);
   if(e.kind==='moduleCue'){
    const b=at(e.x,e.y,{id:e.targetId}),opts=around(b,.32);
    if(e.cue==='shieldBreak')emit('shieldBreak',b.x,b.y,pal,{...opts,spread:standeeActive?{rx:b.rx*.8,ry:b.ry*.8}:undefined});
    else if(e.cue==='bounce')emit('bounce',e.x,e.y,pal,{vx:Math.cos(e.angle)*24,vy:Math.sin(e.angle)*24});
    else if(e.cue==='evade')emit('evade',b.x,b.y,pal,opts);
    else if(e.cue==='enhancedHit'){const cues=e.cues||[];if(cues.includes('retaliation'))emit('retaliation',b.x,b.y,pal,opts);else if(cues.includes('resonance')||cues.includes('expose'))emit('resonance',b.x,b.y,pal,opts);else emit('enhanced',b.x,b.y,pal,{...opts,vx:cues.includes('momentum')?Math.cos(e.angle)*Math.min(45,e.momentum*8):0,vy:cues.includes('momentum')?Math.sin(e.angle)*Math.min(45,e.momentum*8):0});}
   }else if(e.kind==='siphon'&&e.value>0){const a=at(e.x,e.y,{id:e.targetId,enemyOf:e.owner}),b=at(e.toX,e.toY,{id:e.sourceId});emit('siphon',a.x,a.y-(standeeActive?0:9),pal,{radius:4,...around(a,.30),toX:b.x,toY:b.y,destination:units.find(u=>u.id===e.sourceId),bodyTransfer:standeeActive,animate});}
   else if(e.kind==='mobility'&&animate&&['dash','backstep','flank','intercept'].includes(e.ability)&&active.length<limit*.70){
    const dx=e.toX-e.x,dy=e.toY-e.y,d=Math.hypot(dx,dy);
    if(d>1){
     const ux=dx/d,uy=dy/d;
     emit('moveDust',e.x,e.y+3,null,{radius:3,opacity:.74,vx:-ux*16,vy:-uy*12});
     // Timed ground contact, not a second activation; stagger behind the hop.
     emit('landDust',e.toX,e.toY+3,null,{radius:4,opacity:.70,vx:ux*6,vy:uy*4,delay:e.ability==='flank'?.23:e.ability==='backstep'?.18:.08});
    }
   }
   else if(e.kind==='impact')emit('impact',e.x,e.y,pal);
   else if(e.kind==='damage'){const b=at(e.x,e.y,{id:e.targetId,owner:e.owner});emit('contact',b.x,b.y,pal,around(b,.28));}
   else if(e.kind==='wallImpact')emit('wall',e.x,e.y,pal);
   else if(e.kind==='chain'){const a=at(e.x,e.y,{enemyOf:e.owner}),b=at(e.toX,e.toY,{enemyOf:e.owner});emit('chain',a.x,a.y,pal,around(a,.3));emit('chain',b.x,b.y,pal,around(b,.3));
    const dx=b.x-a.x,dy=b.y-a.y;for(let i=1;i<=3;i++){const t=i/4;emit('chainProjectile',a.x+dx*t,a.y+dy*t,pal,{radius:3});}}
   else if(e.kind==='reaction'&&['bulwark','aegis','anchor'].includes(e.ability)){const b=at(e.x,e.y,{owner:e.owner});emit(e.ability==='anchor'?'anchor':'guard',b.x,b.y,palette(e.owner,e.sourceId??e.id,e.ability)??pal,{...around(b,.5),vy:e.ability==='anchor'?-16:0});}
   else if(e.kind==='reaction'&&e.ability==='focus'){const b=at(e.x,e.y,{owner:e.owner});emit('focus',b.x,b.y-(standeeActive?0:12),pal,around(b,.35));}
   else if(e.kind==='attackRelease'&&units.some(u=>u.id===e.sourceId&&u.chassis?.mods?.rally)){const b=at(e.x,e.y,{id:e.sourceId});emit('rally',b.x,b.y,pal,around(b,.55));}
  }
  for(const u of state.units||[]){
   if(u.hp<=0){if(seen.has(u.id)&&!dead.has(u.id)){dead.add(u.id);}continue;}
   seen.add(u.id);
   const prev=status.get(u.id)||{},fx=u.effects||{},now=state.time;
   if(fx.sunderUntil>now&&!(prev.sunder>now))unitEmit('sunder',u,palette(u.owner,u.id,'sunder'),0,.45,-9,{radius:5});
   status.set(u.id,{sunder:fx.sunderUntil});
   if((state.tick+u.id)%7===0&&fx.slowUntil>now)unitEmit('slow',u,palette(u.owner,u.id,'disruption'),.2,.62,0,{radius:7});
   if((state.tick+u.id)%5===0&&u.hasteUntil>now&&Math.hypot(u.intent?.x||0,u.intent?.y||0)>.1)unitEmit('haste',u,palette(u.owner,u.id,'haste'),.1,.55,0,{vx:-(u.intent?.x||0)*25,vy:-(u.intent?.y||0)*25});
   if((state.tick+u.id)%18===0&&u.chassis?.passives?.includes('inspiration')&&(state.units||[]).some(a=>a!==u&&a.owner===u.owner&&a.hp>0&&Math.hypot(a.x-u.x,a.y-u.y)<=220))unitEmit('inspiration',u,palette(u.owner,u.id,'inspiration'),0,.6,-9,{radius:6});
   // Equipped elemental effects are subtle cosmetic enchantments, not activation cues.
   const mods=u.chassis?.mods||{};
   if((mods.burning||mods.chain)&&(state.tick+u.id)%6===0){
    const point=weaponPoint(u,now,standeeActive,appearance(u),animate,resolveWeapon);
    if(mods.burning)emit('burningWeapon',point.x,point.y,palette(u.owner,u.id,'burning'),{radius:3,scale:point.scale,vy:-9});
    if(mods.chain)emit('chainWeapon',point.x,point.y,palette(u.owner,u.id,'chain'),{radius:4,scale:point.scale});
   }
   // Only injured living Regen holders emit; stagger the gentle upward pulses.
   if((state.tick+u.id)%15===0&&u.hp<u.maxHp-1e-6&&u.chassis?.passives?.includes('regen'))
    unitEmit('regen',u,palette(u.owner,u.id,'regen'),.28,.65,-8,{radius:7,vy:-17});
   if(state.tick%4===0&&u.effects?.burn?.until>state.time)unitEmit('ember',u,palette(u.owner,u.id,'ember'),.22,.65,-6,{radius:5});
  }
  for(const shot of state.projectiles||[]){
   if(shot.utility==='hook')continue;
   const skin=appearance(shot.source),custom=cosmetics(shot.owner,shot.source?.id,'projectile'),orb=projectileStyle(skin,custom?.projectile)==='orb';
   if(state.tick%(orb?2:3)===0){const pos=projectilePoint(shot,standeeActive,skin,animate,resolveProjectile);emit(orb?'magicTrail':'arrowTrail',pos.x,pos.y,custom?.palette,{radius:orb?3:1,vx:-shot.vx*12,vy:-shot.vy*12});
     const mods=shot.source?.chassis?.mods||{},opts={radius:orb?3:2,vx:-shot.vx*22,vy:-shot.vy*22};
     if(mods.burning)emit('burningProjectile',pos.x,pos.y,palette(shot.owner,shot.source.id,'burning'),opts);
     if(mods.chain)emit('chainProjectile',pos.x,pos.y,palette(shot.owner,shot.source.id,'chain'),opts);
    }
  }
  if(state.tick%5===0)for(const z of state.zones||[])emit(z.slow?'frost':'hazard',z.x,z.y,palette(z.owner,z.source?.id,'zone'),{radius:z.radius*(z.slow?.9:.98),scale:z.slow?1.18:1.55});
  // Cosmetic dust comes last, leaving headroom for readable combat cues.
  for(const u of units){
   if(u.hp<=0){footsteps.delete(u.id);continue;}
   const prev=footsteps.get(u.id),now=state.time;
   if(!prev){footsteps.set(u.id,{x:u.x,y:u.y,distance:0,last:-Infinity});continue;}
   const dx=u.x-prev.x,dy=u.y-prev.y,d=Math.hypot(dx,dy);prev.x=u.x;prev.y=u.y;
   if(d<.08){prev.distance=0;continue;}
   prev.distance=Math.min(18,prev.distance+d);
   const saver=(profile?.qualityFps??profile?.fps)<=20,spacing=saver?18:12;
   if(prev.distance<spacing||now-prev.last<(saver?.27:.16)||active.length>=limit*.75)continue;
   prev.last=now;prev.distance=0;
   const scale=u.type==='bruiser'?1.15:.9;
   emit('footDust',u.x-dx/d*5*scale,u.y-dy/d*4*scale+3,null,{scale,opacity:.45,radius:2,vx:-dx/d*5,vy:-dy/d*3-2});
  }
 }
 function clearTerrain(){for(let i=active.length-1;i>=0;i--)if(active[i].terrainRegion)release(i);}
 return {clear,clearTerrain,sync,emit,advance,setBudget,active};
}
// Soft Canvas paths for decorative effects only; leave physical cues and
// projectile silhouettes crisp. Round joins and a low-opacity blurred halo
// replace opaque outlines. Save/restore prevents glow leaking into the UI.
export function softStroke(ctx,color,width,alpha,halo=color){
 if(!(alpha>0))return;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 ctx.strokeStyle=halo;ctx.lineWidth=width*2.3;ctx.globalAlpha=alpha*.15;
 ctx.shadowColor=halo;ctx.shadowBlur=Math.max(2,width*1.5);ctx.stroke();
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha*.60;
 ctx.shadowColor=color;ctx.shadowBlur=Math.max(1.5,width*.8);ctx.stroke();
 ctx.restore();
}
export function softFill(ctx,color,alpha,blur=3){
 if(!(alpha>0))return;
 ctx.save();ctx.fillStyle=color;ctx.globalAlpha=alpha*.65;ctx.shadowColor=color;ctx.shadowBlur=blur;ctx.fill();ctx.restore();
}
const particleSprites=createVfxSpriteCache(96);
function paintParticle(ctx,x,y,r,p,alpha){
 const g=ctx.createRadialGradient?.(x,y,0,x,y,r);
 if(g?.addColorStop){
  const stop=(at,a)=>g.addColorStop(at,p.color+Math.round(255*a).toString(16).padStart(2,'0'));
  const glow=p.glow||0;
  stop(0,.75+.20*glow);stop(.25,.47+.16*glow);stop(.5,.14+.08*glow);stop(.75,.025+.025*glow);stop(1,0);
  ctx.fillStyle=g;ctx.globalAlpha=alpha;
 }else{ctx.fillStyle=p.color;ctx.globalAlpha=alpha*.35;}
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function particleSprite(p){return particleSprites.get(p.color+':'+(p.glow||0),48,(g,n)=>paintParticle(g,n/2,n/2,n/2,p,1));}
export function* particleWarmTasks(){
 const seen=new Set();
 for(const [name,d] of Object.entries(EMITTERS)){
  const pal=effectPalette(name,undefined,d.palette);
  for(const color of Object.values(pal)){
   const key=color+':'+d.glow;if(seen.has(key))continue;seen.add(key);
   yield ()=>particleSprite({color,glow:d.glow});
  }
 }
}
export function drawParticles2D(ctx,particles){
 ctx.save();
 for(const p of particles){
  if(p.age<0)continue;
  const t=Math.max(0,Math.min(1,p.age/p.life)),a=(p.transfer?Math.min(1,t*8,(1-t)*8):(1-t)*(1-t))*(p.opacity??1),r=Math.max(.8,p.size*(.7+.3*t)*.5*1.35);
  if(a<=0)continue;
  const sprite=particleSprite(p);
  if(sprite&&typeof ctx.drawImage==='function'){
   ctx.globalAlpha=a;ctx.drawImage(sprite,p.x-r,p.y-r,r*2,r*2);
  }else paintParticle(ctx,p.x,p.y,r,p,a);
 }
 ctx.restore();
}
