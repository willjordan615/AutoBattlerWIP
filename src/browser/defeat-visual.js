// Cosmetic tabletop miniature collapse. All state lives in the browser.
export const DEFEAT_DURATION=.60,CHAIN_MEMORY=.75;
export const DEFEAT_VARIANTS=Object.freeze(['topple','sideways','kneel','sit']);
export function defeatVariant(id,tick,round=0){let n=Math.imul((id||0)+1,0x9e3779b1)^Math.imul((tick||0)+1,0x85ebca6b)^Math.imul(round+1,0xc2b2ae35);n=Math.imul(n^(n>>>16),0x7feb352d);return DEFEAT_VARIANTS[(n>>>0)%DEFEAT_VARIANTS.length];}
const clamp=x=>Math.max(0,Math.min(1,x));
export function createDefeatTracker(){
 const seen=new Set(),dead=new Set(),shocked=new Map();
 function reset(){seen.clear();dead.clear();shocked.clear();}
 function sync(battle){
  const now=battle.time,units=battle.units||[],out=[];
  for(const e of battle.visualEvents||[])if(e.kind==='chain'){
   for(const id of [e.fromTargetId,e.toTargetId])if(Number.isInteger(id))shocked.set(id,now);
  }
  for(const u of units){
   if(u.hp>0){seen.add(u.id);continue;}
   if(dead.has(u.id))continue;dead.add(u.id);
   // A fighter may be defeated on the first simulated tick.
   if(!seen.has(u.id)&&battle.tick!==1)continue;
   const direction=Math.cos(u.facing||0)>=0?-1:1;
   out.push({kind:'defeat',id:u.id,type:u.type,appearanceOwner:u.appearanceOwner,bodyModOverride:u.bodyModOverride,menuOutfitOverride:u.menuOutfitOverride,owner:u.owner,x:u.x,y:u.y,facing:u.facing||0,direction,
    radius:null,variant:defeatVariant(u.id,battle.tick,battle.round||0),burn:!!(u.effects?.burn?.until>now),shock:now-(shocked.get(u.id)??-Infinity)<=CHAIN_MEMORY,born:now,duration:DEFEAT_DURATION});
  }
  return out;
 }
 return {reset,sync};
}
export function defeatPose(age,type,reducedMotion=false,variant='topple'){
 const fall=clamp(age/(type==='bruiser'?.25:.20)),ease=fall*fall*(3-2*fall);
 const fade=1-clamp((age-.29)/.31);
 const styles={topple:[1.35,8,0],sideways:[-.95,5,3],kneel:[.12,1,9],sit:[.30,3,13]},[tilt,drop,sink]=styles[variant]||styles.topple;
 return {tilt:reducedMotion?0:ease*tilt,drop:reducedMotion?0:ease*drop,sink:reducedMotion?0:ease*sink,alpha:fade,scatter:reducedMotion?0:ease,sparks:clamp((age-.22)/.38)};
}
// Small fixed-count motes and angular magical crackles, deterministic at any
// replay time. No particle allocations, physics, or random draws.
export function drawDefeatSparks(ctx,event,age,scale=1,reducedMotion=false){
 const t=clamp((age-.20)/.40);
 if(t<=0||t>=1)return;
 const alpha=(1-t)*(1-t),x=event.x,y=event.y-12*scale;
 const count=reducedMotion?5:12;
 ctx.save();
 for(let i=0;i<count;i++){
  const phase=(event.id*.73+i*2.399963),spread=(8+((i*7)%19))*scale*t;
  const px=x+Math.cos(phase)*spread,py=y+Math.sin(phase)*spread*.55-t*(8+i%4*4)*scale;
  ctx.globalAlpha=alpha*(.65+.35*Math.cos(i));
  ctx.fillStyle=event.burn?(i%3?'#f7a35e':'#fff2bb'):event.shock?(i%3?'#a4c2ff':'#f3f6ff'):(i%3?'#e8b879':'#fff4d8');
  ctx.beginPath();ctx.arc(px,py,(1.2+i%3*.65)*scale*(1-t*.45),0,Math.PI*2);ctx.fill();
 }
 if(event.burn){for(let i=0;i<4;i++){const ph=event.id+i*2.1;ctx.globalAlpha=alpha*.85;ctx.fillStyle=i%2?'#f7a35e':'#fff2bb';ctx.beginPath();ctx.arc(x+Math.sin(ph+t*4)*12*scale,y-t*35*scale-i*3,1.8*scale,0,Math.PI*2);ctx.fill();}}
 if(event.shock&&!reducedMotion){
  ctx.globalAlpha=alpha*.9;ctx.strokeStyle='#c5d8ff';ctx.lineWidth=1.5*scale;ctx.lineJoin='round';
  for(let i=0;i<2;i++){const dx=(i?1:-1)*scale*(12+t*10),phase=Math.floor(age*18)+event.id+i;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx*.35,y-8*scale);ctx.lineTo(x+dx*.65,y+(phase%2?3:-3)*scale);ctx.lineTo(x+dx,y-14*scale);ctx.stroke();}
 }
 ctx.restore();
}
