// Client-only VFX. Pooled emitters, cosmetic palette IDs and independent local RNG.
export const PALETTES=Object.freeze({
 ivory:{primary:'#e8b879',secondary:'#bc8458',highlight:'#fff4d8'},
 arcane:{primary:'#ab89ed',secondary:'#695ed1',highlight:'#f7eaff'},
 frost:{primary:'#77d9ed',secondary:'#4b8cbf',highlight:'#effcff'},
 emerald:{primary:'#78cc9a',secondary:'#458e70',highlight:'#edfff0'},
 ember:{primary:'#f7a35e',secondary:'#b95a41',highlight:'#fff2bb'},
 crimson:{primary:'#dd495d',secondary:'#9a2947',highlight:'#ff9ba3'},
 dust:{primary:'#b5a18c',secondary:'#796b60',highlight:'#e4d3bd'}
});
const def=(count,life,speed,size,gravity,glow,palette)=>({count,life,speed,size,gravity,glow,palette});
export const EMITTERS=Object.freeze({
 impact:def(9,.28,58,8,22,.8,'ivory'),contact:def(4,.22,35,6,12,.55,'ivory'),
 wall:def(7,.4,36,8,30,.18,'dust'),arrowTrail:def(2,.19,8,5,0,.35,'ivory'),
 magicTrail:def(3,.34,18,13,-6,1,'arcane'),chain:def(4,.27,28,10,0,.9,'arcane'),
 ember:def(2,.5,11,9,-26,.65,'ember'),hazard:def(2,.65,10,11,-13,.4,'ember'),
 frost:def(2,.55,10,9,-10,.3,'frost'),fade:def(16,.55,42,12,-12,.7,'ivory'),
 guard:def(6,.3,36,8,0,.55,'frost'),
 regen:def(3,.65,5,8,-12,.5,'emerald'),
 siphon:def(8,.48,0,11,0,.65,'crimson'),
 sunder:def(5,.36,27,7,24,.25,'ivory'),
 slow:def(2,.42,8,8,-6,.35,'frost'),
 haste:def(2,.26,8,6,0,.35,'ivory'),
 focus:def(5,.3,20,8,-8,.7,'ivory'),
 rally:def(5,.35,28,7,-8,.5,'ivory'),
 inspiration:def(2,.55,6,7,-12,.45,'frost')
});
export const BUDGETS=Object.freeze({20:80,30:240,60:480});
const MAX=480,hex=/^#[0-9a-f]{6}$/i,cache=new Map();
function rgb(c){if(!cache.has(c)){if(cache.size>=96)cache.clear();cache.set(c,[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255));}return cache.get(c);}
export function resolvePalette(value,fallback='ivory'){
 const base=Object.hasOwn(PALETTES,fallback)?PALETTES[fallback]:PALETTES.ivory;
 if(typeof value==='string')return Object.hasOwn(PALETTES,value)?PALETTES[value]:base;
 if(!value||typeof value!=='object')return base;
 return Object.fromEntries(['primary','secondary','highlight'].map(k=>[k,typeof value[k]==='string'&&hex.test(value[k])?value[k]:base[k]]));
}
export function projectileStyle(appearance,override){return override==='orb'||override==='arrow'?override:appearance===1||appearance===3?'orb':'arrow';}
export function createParticles(){
 const free=Array.from({length:MAX},()=>({})),active=[],seen=new Set(),dead=new Set(),status=new Map();
 let battle=null,clock=0,lastTick=-1,seed=123456789,limit=240;
 const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 function release(i){const p=active[i];active[i]=active[active.length-1];active.pop();free.push(p);}
 function clear(){while(active.length)free.push(active.pop());seen.clear();dead.clear();status.clear();battle=null;clock=0;lastTick=-1;seed=123456789;}
 function setBudget(n){limit=Math.max(0,Math.min(MAX,n|0));while(active.length>limit)release(active.length-1);}
 function advance(now){const dt=Math.max(0,Math.min(.25,now-clock));clock=now;
  for(let i=active.length-1;i>=0;i--){const p=active[i];p.age+=dt;if(p.age>=p.life){release(i);continue;}if(p.transfer){const t=p.age/p.life,travel=Math.max(0,Math.min(1,t));const dest=p.destination;const dx=(dest?.hp>0?dest.x:p.toX)-p.fromX,dy=(dest?.hp>0?dest.y:p.toY)-p.fromY;const length=Math.max(1,Math.hypot(dx,dy)),wave=Math.sin(travel*Math.PI)*Math.sin(travel*9+p.phase)*p.wobble;p.x=p.fromX+dx*travel-dy/length*wave;p.y=p.fromY+dy*travel+dx/length*wave-14*Math.sin(travel*Math.PI);}else{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.gravity*dt;}}
 }
 function emit(name,x,y,cosmetic,options={}){
  const d=EMITTERS[name];if(!d||!Number.isFinite(x)||!Number.isFinite(y)||!limit)return;
  const pal=resolvePalette(cosmetic,d.palette),count=Math.max(1,Math.round(d.count*(limit<=80?.48:limit<=240?.8:1)));
  for(let i=0;i<count&&active.length<limit;i++){
   const p=free.pop(),a=random()*Math.PI*2,s=d.speed*(.35+random()*.85),j=options.radius?Math.sqrt(random())*options.radius:0;
   p.color=name==='regen'?(i%3===1?pal.secondary:pal.primary):i%4===0?pal.highlight:i%4===1?pal.secondary:pal.primary;p.rgb=rgb(p.color);
   p.x=x+Math.cos(a)*j;p.y=y+Math.sin(a)*j;p.vx=Math.cos(a)*s+(options.vx||0);p.vy=Math.sin(a)*s+(options.vy||0);
   p.transfer=false;p.destination=null;p.age=0;p.life=d.life*(.72+random()*.55);p.size=d.size*(.6+random()*.65);p.gravity=d.gravity;p.glow=d.glow;if(name==='siphon'){p.transfer=true;p.destination=options.destination;p.fromX=p.x;p.fromY=p.y;p.toX=options.toX;p.toY=options.toY;p.phase=random()*6.28;p.wobble=5+random()*9;p.life=.35+random()*.23+Math.min(.2,Math.hypot(p.toX-x,p.toY-y)/600);p.age=-i*.018;}active.push(p);
  }
 }
 function sync(state,profile,{appearance=()=>0,cosmetics=()=>null,reducedMotion=false}={}){
  if(state!==battle||state&&state.time<clock){clear();battle=state;clock=state?.time||0;}
  setBudget(reducedMotion?0:(BUDGETS[profile?.fps]||240));if(!state||!limit||lastTick===state.tick)return;
  lastTick=state.tick;advance(state.time);
  const palette=(owner,id,kind)=>cosmetics(owner,id,kind)?.palette;
  for(const e of state.visualEvents||[]){
   const pal=palette(e.owner,e.sourceId??e.id??e.targetId,e.kind);
   if(e.kind==='siphon'&&e.value>0)emit('siphon',e.x,e.y-9,pal,{radius:4,toX:e.toX,toY:e.toY,destination:(state.units||[]).find(u=>u.id===e.sourceId)});
   else if(e.kind==='impact')emit('impact',e.x,e.y,pal);
   else if(e.kind==='damage')emit('contact',e.x,e.y,pal);
   else if(e.kind==='wallImpact')emit('wall',e.x,e.y,pal);
   else if(e.kind==='chain'){emit('chain',e.x,e.y,pal);emit('chain',e.toX,e.toY,pal);}
   else if(e.kind==='reaction'&&['bulwark','aegis','anchor'].includes(e.ability))emit('guard',e.x,e.y,pal);
   else if(e.kind==='reaction'&&e.ability==='focus')emit('focus',e.x,e.y-12,pal);
   else if(e.kind==='attackRelease'&&(state.units||[]).some(u=>u.id===e.sourceId&&u.chassis?.mods?.rally))emit('rally',e.x,e.y,pal);
  }
  for(const u of state.units||[]){
   if(u.hp<=0){if(seen.has(u.id)&&!dead.has(u.id)){dead.add(u.id);emit('fade',u.x,u.y,palette(u.owner,u.id,'fade'));}continue;}
   seen.add(u.id);
   const prev=status.get(u.id)||{},fx=u.effects||{},now=state.time;
   if(fx.sunderUntil>now&&!(prev.sunder>now))emit('sunder',u.x,u.y-9,palette(u.owner,u.id,'sunder'),{radius:5});
   if(prev.retaliation>now&&!u.retaliationReady)emit('focus',u.x,u.y-10,palette(u.owner,u.id,'retaliation'));
   status.set(u.id,{sunder:fx.sunderUntil,retaliation:u.retaliationReady});
   if((state.tick+u.id)%7===0&&fx.slowUntil>now)emit('slow',u.x,u.y,palette(u.owner,u.id,'disruption'),{radius:7});
   if((state.tick+u.id)%5===0&&u.hasteUntil>now&&Math.hypot(u.intent?.x||0,u.intent?.y||0)>.1)emit('haste',u.x,u.y,palette(u.owner,u.id,'haste'),{vx:-(u.intent?.x||0)*25,vy:-(u.intent?.y||0)*25});
   if((state.tick+u.id)%18===0&&u.chassis?.passives?.includes('inspiration')&&(state.units||[]).some(a=>a!==u&&a.owner===u.owner&&a.hp>0&&Math.hypot(a.x-u.x,a.y-u.y)<=220))emit('inspiration',u.x,u.y-9,palette(u.owner,u.id,'inspiration'),{radius:6});
   // Only injured living Regen holders emit; stagger the gentle upward pulses.
   if((state.tick+u.id)%15===0&&u.hp<u.maxHp-1e-6&&u.chassis?.passives?.includes('regen'))
    emit('regen',u.x,u.y-8,palette(u.owner,u.id,'regen'),{radius:7,vy:-17});
   if(state.tick%4===0&&u.effects?.burn?.until>state.time)emit('ember',u.x,u.y-6,palette(u.owner,u.id,'ember'),{radius:5});
  }
  for(const shot of state.projectiles||[]){
   const custom=cosmetics(shot.owner,shot.source?.id,'projectile'),orb=projectileStyle(appearance(shot.source),custom?.projectile)==='orb';
   if(state.tick%(orb?2:3)===0)emit(orb?'magicTrail':'arrowTrail',shot.x,shot.y,custom?.palette,{radius:orb?3:1,vx:-shot.vx*12,vy:-shot.vy*12});
  }
  if(state.tick%5===0)for(const z of state.zones||[])emit(z.slow?'frost':'hazard',z.x,z.y,palette(z.owner,z.source?.id,'zone'),{radius:z.radius*.8});
 }
 return {clear,sync,emit,advance,setBudget,active};
}
export function drawParticles2D(ctx,particles){
 ctx.save();
 for(const p of particles){if(p.age<0)continue;const t=p.age/p.life,a=p.transfer?Math.min(1,t*8,(1-t)*8):(1-t)*(1-t),r=p.size*(.7+.3*t)*.5;
  ctx.fillStyle=p.color;
  if(p.glow>.4){ctx.globalAlpha=a*.2;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=a*.9;ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.8,r*(p.glow>.4?.4:.62)),0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
