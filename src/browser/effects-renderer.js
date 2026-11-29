// Cosmetic effects consume engine events without affecting the simulation.
import {CHASSIS} from '../simulation.js?v=engine-360-r11';
import {isUtilityAfterimage,drawUtilityAfterimage} from '../mobility-visual.js?v=engine-360-r11';
export function drawCombatEffects({battle,ctx,effects,standeeActive,standees,COLORS}){
 if(!battle)return effects;
 const now=battle.time;
 effects=effects.filter(e=>now-e.born<e.duration);
 for(const e of effects){
  const t=Math.max(0,Math.min(1,(now-e.born)/e.duration));
  if(e.kind==='mobility'){
   if(isUtilityAfterimage(e)){
    // Legacy mobility events have no fighter ID; resolve only an unambiguous same-chassis match.
    const candidates=(battle.units||[]).filter(u=>u.owner===e.owner&&u.type===e.type);
    const id=e.id??(candidates.length===1?candidates[0].id:undefined);
    if(!standeeActive||!standees.ghost(ctx,{...e,id,r:e.radius??CHASSIS[e.type]?.radius??11,color:COLORS[e.owner]},t))drawUtilityAfterimage(ctx,e,t,COLORS,CHASSIS);
   }
   else{
    // Follow Through retains its own continuous movement trace.
    ctx.save();ctx.globalAlpha=(1-t)*.7;ctx.strokeStyle=COLORS[e.owner];
    ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(e.x,e.y);
    ctx.lineTo(e.toX,e.toY);ctx.stroke();ctx.restore();
   }
  }else if(e.kind==='attackCommit'){
   // Compact, fading white attack cue; cosmetic only, with no stroke or particles.
   ctx.save();ctx.globalAlpha=(1-t)*.5;ctx.fillStyle='#ffffff';
   ctx.beginPath();
   const forward=(distance,side=0)=>{
    const angle=e.angle+Math.PI/2;
    return [e.x+Math.cos(e.angle)*distance+Math.cos(angle)*side,
            e.y+Math.sin(e.angle)*distance+Math.sin(angle)*side];
   };
   if(e.type==='bruiser'){
    // Short curved sweep centered on the committed facing direction.
    const half=Math.min(e.arc*Math.PI/360,.48);
    ctx.arc(e.x,e.y,35,e.angle-half,e.angle+half);
    ctx.arc(e.x,e.y,26,e.angle+half,e.angle-half,true);
    ctx.closePath();
   }else{
    // Small tapered thrust/aim glint extending forward from the fighter.
    const start=e.type==='rogue'?24:19;
    const end=e.type==='rogue'?45:39;
    const width=e.type==='rogue'?5:3.5;
    const a=forward(start,-width),b=forward(end),c=forward(start,width);
    ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.closePath();
   }
   ctx.fill();ctx.restore();
  }else if(e.kind==='chain'){
   ctx.save();ctx.globalAlpha=(1-t)*.55;ctx.strokeStyle='#ffffff';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.toX,e.toY);ctx.stroke();ctx.restore();
  }else if(e.kind==='wallImpact'){
   ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle='#f8d991';ctx.lineWidth=1.5;
   ctx.beginPath();
   for(let i=0;i<4;i++){
    const angle=i*Math.PI/2+.35;
    ctx.moveTo(e.x+Math.cos(angle)*2,e.y+Math.sin(angle)*2);
    ctx.lineTo(e.x+Math.cos(angle)*(4+7*t),e.y+Math.sin(angle)*(4+7*t));
   }
   ctx.stroke();ctx.restore();
  }else if(e.kind==='impact'){
   ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle=COLORS[e.owner];
   ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y,3+t*9,0,Math.PI*2);
   ctx.stroke();ctx.restore();
  }else{
   ctx.save();ctx.globalAlpha=Math.max(0,1-t);ctx.font='bold 16px system-ui';
   ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#142034';
   const x=e.x,y=e.y-26-t*26;
   const label='-'+(e.dot||e.value<.5?(e.value<.1?e.value.toFixed(2):e.value.toFixed(1)):Math.round(e.value));
   ctx.strokeText(label,x,y);ctx.fillStyle='#fff0d1';
   ctx.fillText(label,x,y);ctx.restore();
  }
 }
 for(const shot of battle.projectiles||[]){
  ctx.save();ctx.strokeStyle=COLORS[shot.owner];ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(shot.x-shot.vx*11,shot.y-shot.vy*11);
  ctx.lineTo(shot.x,shot.y);ctx.stroke();
  ctx.fillStyle='#fff4ca';ctx.beginPath();
  ctx.arc(shot.x,shot.y,3.5,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 return effects;
}
