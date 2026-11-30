// Client-only chip-health presentation; the solid fill always reflects real HP.
export const HEALTH_HOLD=.12,HEALTH_FADE=.40,HEALTH_RECOIL=.20;
const clamp=v=>Math.min(1,Math.max(0,v));
const fraction=u=>clamp(u.maxHp>0?u.hp/u.maxHp:0);
function trailing(entry,now){
 const t=clamp((now-entry.started-HEALTH_HOLD)/HEALTH_FADE);
 return Math.max(entry.current,entry.current+(entry.from-entry.current)*(1-t));
}
export function healthImpact(age,strength=1){
 if(age<0||age>=HEALTH_RECOIL)return {lift:0,shake:0};
 const t=age/HEALTH_RECOIL,decay=(1-t)*(1-t);
 return {lift:4*strength*Math.sin(Math.PI*Math.min(1,.23+t*.77))*(1-t),shake:1.8*strength*Math.cos(t*Math.PI*5)*decay};
}
export const healthBarShake=pose=>Number.isFinite(pose?.shake)?pose.shake:0;
export function createHealthTrails(){
 const entries=new Map(),values=new Map(),poses=new Map();
 const publish=(id,entry,now)=>{const trail=trailing(entry,now);values.set(id,trail);poses.set(id,{trail,...healthImpact(now-(entry.kickAt??-Infinity),entry.kickStrength??0)});};
 function reset(battle){entries.clear();values.clear();poses.clear();for(const u of battle?.units||[]){const hp=fraction(u),entry={current:hp,from:hp,started:battle.time};entries.set(u.id,entry);publish(u.id,entry,battle.time);}}
 function sync(battle){
  const now=battle.time;
  for(const u of battle.units||[]){
   const hp=fraction(u),previous=entries.get(u.id);
   if(!previous){const entry={current:hp,from:hp,started:now};entries.set(u.id,entry);publish(u.id,entry,now);continue;}
   const old=trailing(previous,now);
   if(hp<previous.current-1e-7){
    // Keep the earlier fade deadline for repeated small ticks; continuous
    // status damage must not pin an old HP value for the whole round.
    const active=old>previous.current+1e-7;
    const started=active?previous.started:now;
    const t=clamp((now-started-HEALTH_HOLD)/HEALTH_FADE);
    const from=t<1?Math.min(1,hp+(Math.max(previous.current,old)-hp)/(1-t)):previous.current;
    // Small periodic effects still show chip damage, but avoid constant shaking.
    const kick=previous.current-hp>=.025&&now-(previous.kickAt??-Infinity)>=.10;
    entries.set(u.id,{current:hp,from,started,kickAt:kick?now:previous.kickAt,kickStrength:kick?Math.min(1,.55+(previous.current-hp)*2):previous.kickStrength});
   }else if(hp>previous.current+1e-7){
    entries.set(u.id,{current:hp,from:hp,started:now});
   }
   publish(u.id,entries.get(u.id),now);
  }
 }
 return {reset,sync,values,poses};
}
export function drawHealthFill(ctx,x,y,width,height,current,trail,color){
 const hp=clamp(current),value=typeof trail==='number'?trail:trail?.trail,chip=Math.max(hp,clamp(Number.isFinite(value)?value:hp));
 const lift=typeof trail==='object'?(trail?.lift||0):0;
 if(chip>hp+1e-5){ctx.fillStyle='#e9ce96';ctx.fillRect(x+width*hp,y-lift,width*(chip-hp),height+lift*.35);}
 ctx.fillStyle=color;ctx.fillRect(x,y,width*hp,height);
}
