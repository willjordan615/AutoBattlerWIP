// Client-only chip-health presentation; the solid fill always reflects real HP.
export const HEALTH_HOLD=.12,HEALTH_FADE=.40;
const clamp=v=>Math.min(1,Math.max(0,v));
const fraction=u=>clamp(u.maxHp>0?u.hp/u.maxHp:0);
function trailing(entry,now){
 const t=clamp((now-entry.started-HEALTH_HOLD)/HEALTH_FADE);
 return Math.max(entry.current,entry.current+(entry.from-entry.current)*(1-t));
}
export function createHealthTrails(){
 const entries=new Map(),values=new Map();
 function reset(battle){entries.clear();values.clear();for(const u of battle?.units||[]){const hp=fraction(u);entries.set(u.id,{current:hp,from:hp,started:battle.time});values.set(u.id,hp);}}
 function sync(battle){
  const now=battle.time;
  for(const u of battle.units||[]){
   const hp=fraction(u),previous=entries.get(u.id);
   if(!previous){entries.set(u.id,{current:hp,from:hp,started:now});values.set(u.id,hp);continue;}
   const old=trailing(previous,now);
   if(hp<previous.current-1e-7){
    // Keep the earlier fade deadline for repeated small ticks; continuous
    // status damage must not pin an old HP value for the whole round.
    const active=old>previous.current+1e-7;
    const started=active?previous.started:now;
    const t=clamp((now-started-HEALTH_HOLD)/HEALTH_FADE);
    const from=t<1?Math.min(1,hp+(Math.max(previous.current,old)-hp)/(1-t)):previous.current;
    entries.set(u.id,{current:hp,from,started});
   }else if(hp>previous.current+1e-7){
    entries.set(u.id,{current:hp,from:hp,started:now});
   }
   values.set(u.id,trailing(entries.get(u.id),now));
  }
 }
 return {reset,sync,values};
}
export function drawHealthFill(ctx,x,y,width,height,current,trail,color){
 const hp=clamp(current),chip=Math.max(hp,clamp(Number.isFinite(trail)?trail:hp));
 if(chip>hp+1e-5){ctx.fillStyle='#e9ce96';ctx.fillRect(x+width*hp,y,width*(chip-hp),height);}
 ctx.fillStyle=color;ctx.fillRect(x,y,width*hp,height);
}
