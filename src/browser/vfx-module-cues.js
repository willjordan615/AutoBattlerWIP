// Short, bounded Canvas cues for actual resolved module activations. No engine mutation.
import {eventBody,bodyPoint} from './vfx-anchor.js?v=2026-12-11-kagi-fort-5927';
import {effectPalette,softStroke,softFill} from './vfx-particles.js?v=2026-12-11-kagi-fort-5927';
import {CAST_UTILITIES} from '../engine/cast-definitions.js?v=engine-360-r16';
const TAU=Math.PI*2;
export function drawModuleCue(ctx,e,t,battle,standee,animate,reducedMotion,cosmetics=()=>null){
 const units=battle.units||[],at=(x,y,id)=>eventBody(units,x,y,battle.time,standee,animate,{id});
 const b=at(e.x,e.y,e.targetId),s=standee?Math.max(1,b.scale):1,fade=1-t;
 const color=(key,base)=>effectPalette(key,cosmetics(e.owner,e.sourceId??e.targetId,key)?.palette,base);
 const ring=(x,y,rx,ry,angle,stroke,alpha,width=2)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.beginPath();ctx.ellipse(x,y,Math.max(1,rx),Math.max(1,ry),angle,0,TAU);softStroke(ctx,stroke,width,alpha);};
 const star=(x,y,r,pal,angle=0)=>{ctx.globalAlpha=fade*.88;ctx.fillStyle=pal.highlight;ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4+angle,d=r*(i%2?.25:1);const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);}ctx.closePath();softFill(ctx,pal.highlight,fade*.88,Math.max(2,r*.28));};
 const angle=Number.isFinite(e.angle)?e.angle:0;
 ctx.save();
 if(e.cue==='castUtility'){
  const key=e.ability,source=at(e.x,e.y,e.sourceId),target=at(e.toX??e.x,e.toY??e.y,e.targetId),p=color(key,['stasis','enlarge','summon'].includes(key)?'frost':'arcane');
  const wind=e.phase==='windup',fizzle=e.phase==='fizzle';
  ring(source.x,source.y,(wind?18+8*t:14+20*t)*s,(wind?10+6*t:9+12*t)*s,0,p.primary,fade*.9,2.5);
  if(!wind&&!fizzle){star(target.x,target.y,13*s,p);if(e.sourceId!==e.targetId){ctx.beginPath();ctx.moveTo(source.x,source.y);ctx.lineTo(target.x,target.y);softStroke(ctx,p.highlight,2.5,fade*.8);}}
  if(wind){ctx.globalAlpha=.95;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle=p.highlight;ctx.fillText(CAST_UTILITIES[key]?.name||key,source.x,source.y-34);}
 }else if(e.cue==='enhancedHit'){
  const cues=e.cues||[],has=k=>cues.includes(k);
  if(has('precision'))star(b.x,b.y,12*s,color('precision','ivory'),.2);
  if(has('momentum')){const p=color('momentum','ivory'),len=(10+Math.min(15,e.momentum||0)*1.2)*s;ctx.globalAlpha=fade*.8;ctx.strokeStyle=p.primary;ctx.lineWidth=3;ctx.beginPath();for(const off of [-5,5]){const x=b.x-Math.sin(angle)*off*s,y=b.y+Math.cos(angle)*off*s;ctx.moveTo(x-Math.cos(angle)*len,y-Math.sin(angle)*len);ctx.lineTo(x+Math.cos(angle)*len*.45,y+Math.sin(angle)*len*.45);}softStroke(ctx,p.primary,3,fade*.8);}
  if(has('resonance')||has('expose')){const p=color(has('resonance')?'resonance':'expose','arcane');ring(b.x,b.y,(9+12*t)*s,(7+10*t)*s,0,p.primary,fade*.78,2.5);ring(b.x,b.y,(5+8*t)*s,(4+7*t)*s,0,p.highlight,fade*.70,1.5);}
  if(has('retaliation'))star(b.x,b.y,16*s,color('retaliation','ember'),Math.PI/4);
  if(has('rear')){const p=color('rear','ivory');ctx.globalAlpha=fade*.9;ctx.strokeStyle=p.highlight;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(b.x-Math.cos(angle)*13*s-Math.sin(angle)*6*s,b.y-Math.sin(angle)*13*s+Math.cos(angle)*6*s);ctx.lineTo(b.x+Math.cos(angle)*13*s+Math.sin(angle)*6*s,b.y+Math.sin(angle)*13*s-Math.cos(angle)*6*s);softStroke(ctx,p.highlight,3,fade*.9);}
  if(has('area'))ring(b.x,b.y,(9+Math.min(4,e.area||0)*3+9*t)*s,(7+Math.min(4,e.area||0)*2+6*t)*s,0,color('area','ivory').primary,fade*.62,2);
 }else if(e.cue==='shieldAbsorb'||e.cue==='shieldBreak'){
  const p=color(e.cue,'frost'),rx=b.rx||17,ry=b.ry||17,theta=angle-(b.angle||0);
  const q=bodyPoint({...b,rx,ry,angle:b.angle||0},Math.cos(theta)*.93,Math.sin(theta)*.93);
  ring(q.x,q.y,(4+10*t)*s,(4+8*t)*s,0,p.highlight,fade*.9,2);
  if(e.cue==='shieldBreak'){for(let i=0;i<6;i++){const a=i*TAU/6,p=bodyPoint({...b,rx,ry,angle:b.angle||0},Math.cos(a)*(1+t*.18),Math.sin(a)*(1+t*.18));star(p.x,p.y,4*s,color('shieldBreak','frost'),a);}}
 }else if(e.cue==='evade'){
  ring(b.x,b.y,(b.rx||14)*.85,(b.ry||14)*.78,b.angle||0,color('evade','agility').primary,fade*.73,2.2);
 }else if(e.cue==='bounce'){
  star(e.x,e.y,13,color('bounce','ivory'),angle);ring(e.x,e.y,5+8*t,5+8*t,0,color('bounce','ivory').primary,fade*.7,2);
 }else if(e.cue==='aegisTransfer'){
  const a=at(e.x,e.y,e.sourceId),d=at(e.toX,e.toY,e.targetId),p=color('aegis','frost');
  const start=standee?a:{x:e.x,y:e.y},end=standee?d:{x:e.toX,y:e.toY};
  ctx.globalAlpha=fade*.65;ctx.strokeStyle=p.primary;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.quadraticCurveTo((start.x+end.x)/2,(start.y+end.y)/2-18,end.x,end.y);softStroke(ctx,p.primary,2,fade*.65);
  if(!reducedMotion){const x=start.x+(end.x-start.x)*t,y=start.y+(end.y-start.y)*t-36*t*(1-t);star(x,y,6*s,p,0);}
 }
 ctx.restore();
}
