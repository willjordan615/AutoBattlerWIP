// Client-only VFX. Pooled emitters, cosmetic palette IDs and independent local RNG.
export const PALETTES=Object.freeze({
 ivory:{primary:'#e8b879',secondary:'#bc8458',highlight:'#fff4d8'},
 arcane:{primary:'#ab89ed',secondary:'#695ed1',highlight:'#f7eaff'},
 frost:{primary:'#77d9ed',secondary:'#4b8cbf',highlight:'#effcff'},
 emerald:{primary:'#78cc9a',secondary:'#458e70',highlight:'#edfff0'},
 ember:{primary:'#f7a35e',secondary:'#b95a41',highlight:'#fff2bb'},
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
 regen:def(3,.65,5,8,-12,.5,'emerald')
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
 const free=Array.from({length:MAX},()=>({})),active=[],seen=new Set(),dead=new Set();
 let battle=null,clock=0,lastTick=-1,seed=123456789,limit=240;
 const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 function release(i){const p=active[i];active[i]=active[active.length-1];active.pop();free.push(p);}
 function clear(){while(active.length)free.push(active.pop());seen.clear();dead.clear();battle=null;clock=0;lastTick=-1;seed=123456789;}
 function setBudget(n){limit=Math.max(0,Math.min(MAX,n|0));while(active.length>limit)release(active.length-1);}
 function advance(now){const dt=Math.max(0,Math.min(.25,now-clock));clock=now;
  for(let i=active.length-1;i>=0;i--){const p=active[i];p.age+=dt;if(p.age>=p.life){release(i);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.gravity*dt;}
 }
 function emit(name,x,y,cosmetic,options={}){
  const d=EMITTERS[name];if(!d||!Number.isFinite(x)||!Number.isFinite(y)||!limit)return;
  const pal=resolvePalette(cosmetic,d.palette),count=Math.max(1,Math.round(d.count*(limit<=80?.48:limit<=240?.8:1)));
  for(let i=0;i<count&&active.length<limit;i++){
   const p=free.pop(),a=random()*Math.PI*2,s=d.speed*(.35+random()*.85),j=options.radius?Math.sqrt(random())*options.radius:0;
   p.color=name==='regen'?(i%3===1?pal.secondary:pal.primary):i%4===0?pal.highlight:i%4===1?pal.secondary:pal.primary;p.rgb=rgb(p.color);
   p.x=x+Math.cos(a)*j;p.y=y+Math.sin(a)*j;p.vx=Math.cos(a)*s+(options.vx||0);p.vy=Math.sin(a)*s+(options.vy||0);
   p.age=0;p.life=d.life*(.72+random()*.55);p.size=d.size*(.6+random()*.65);p.gravity=d.gravity;p.glow=d.glow;active.push(p);
  }
 }
 function sync(state,profile,{appearance=()=>0,cosmetics=()=>null,reducedMotion=false}={}){
  if(state!==battle||state&&state.time<clock){clear();battle=state;clock=state?.time||0;}
  setBudget(reducedMotion?0:(BUDGETS[profile?.fps]||240));if(!state||!limit||lastTick===state.tick)return;
  lastTick=state.tick;advance(state.time);
  const palette=(owner,id,kind)=>cosmetics(owner,id,kind)?.palette;
  for(const e of state.visualEvents||[]){
   const pal=palette(e.owner,e.sourceId??e.id??e.targetId,e.kind);
   if(e.kind==='impact')emit('impact',e.x,e.y,pal);
   else if(e.kind==='damage')emit('contact',e.x,e.y,pal);
   else if(e.kind==='wallImpact')emit('wall',e.x,e.y,pal);
   else if(e.kind==='chain'){emit('chain',e.x,e.y,pal);emit('chain',e.toX,e.toY,pal);}
   else if(e.kind==='reaction'&&['bulwark','aegis','fortify','steadfast','anchor'].includes(e.ability))emit('guard',e.x,e.y,pal);
  }
  for(const u of state.units||[]){
   if(u.hp<=0){if(seen.has(u.id)&&!dead.has(u.id)){dead.add(u.id);emit('fade',u.x,u.y,palette(u.owner,u.id,'fade'));}continue;}
   seen.add(u.id);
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
 for(const p of particles){const t=p.age/p.life,a=(1-t)*(1-t),r=p.size*(.7+.3*t)*.5;
  ctx.fillStyle=p.color;
  if(p.glow>.4){ctx.globalAlpha=a*.2;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=a*.9;ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.8,r*(p.glow>.4?.4:.62)),0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
