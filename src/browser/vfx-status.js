// Persistent status cues, drawn from live state and cosmetic palette descriptors.
import {effectPalette} from './vfx-particles.js?v=2026-11-30-shape-language-529';
import {radiusOf} from '../simulation.js?v=engine-360-r11';
import {SHAPE,drawGlyph} from './vfx-shapes.js?v=2026-11-30-shape-language-529';
import {bodyBounds,bodyPoint,feetBounds} from './vfx-anchor.js?v=2026-11-30-shape-language-529';
const TAU=Math.PI*2;
export function drawStatuses(ctx,battle,cosmetics=()=>null,reducedMotion=false,standeeActive=false,animate=!reducedMotion){
 const now=battle.time;
 for(const u of battle.units||[]){
  if(u.hp<=0)continue;
  const {x,y}=u,r=radiusOf(u),fx=u.effects||{};
  const color=(kind,base)=>effectPalette(kind,cosmetics(u.owner,u.id,kind)?.palette,base).primary;
  const b=bodyBounds(u,now,standeeActive,animate);
  const feet=feetBounds(u,now,standeeActive,animate);
  const glyph=(shape,kind,point,size,angle=0,alpha=.9)=>drawGlyph(ctx,shape,point.x,point.y,size,color(kind),angle,alpha);
  const mark=(shape,kind,sign)=>{const p=standeeActive?bodyPoint(b,sign*.93,-.64):{x:x+sign*(r+7),y:y-r-5};glyph(shape,kind,p,standeeActive?7*b.scale:5,0,.96);};
  ctx.save();
  if(u.shieldUntil>now&&u.shield>0||u.bulwarkUntil>now||u.fortifyUntil>now){
   const kind=u.shieldUntil>now&&u.shield>0?'aegis':u.bulwarkUntil>now?'bulwark':'fortify';
   const bounds=standeeActive?b:{x,y,rx:r+7,ry:r+7,angle:0};
   ctx.globalAlpha=.09;ctx.fillStyle=color(kind,'frost');ctx.beginPath();ctx.ellipse(bounds.x,bounds.y,bounds.rx,bounds.ry,bounds.angle,0,TAU);ctx.fill();
   ctx.globalAlpha=.65;ctx.strokeStyle=color(kind,'frost');ctx.lineWidth=1.6;ctx.stroke();
  }
  if(u.anchorUntil>now)drawAnchor(ctx,b,u.anchorUntil-now,animate,effectPalette('anchor',cosmetics(u.owner,u.id,'anchor')?.palette));
  if(u.steadfastUntil>now){const p=effectPalette('steadfast',cosmetics(u.owner,u.id,'steadfast')?.palette);for(const sign of [-1,1]){const q=bodyPoint(b,sign*.83,.54),s=standeeActive?7*b.scale:5;drawGlyph(ctx,SHAPE.plate,q.x,q.y,s+1.5,p.highlight,0,.98);drawGlyph(ctx,SHAPE.plate,q.x,q.y,s,p.secondary,0,.98);}}
  if(u.retaliationReady>now)glyph(SHAPE.returnArrow,'retaliation',bodyPoint(b,-.72,-.26),standeeActive?9*b.scale:6,0,.93);
  if(u.focusUntil>now){ctx.fillStyle=color('focus','ivory');ctx.globalAlpha=.88;for(let i=0;i<3;i++){const a=i*TAU/3+(animate?now*4:0),p=bodyPoint(b,Math.cos(a)*.74,-.23+Math.sin(a)*.39);glyph(SHAPE.glint,'focus',p,standeeActive?4.5*b.scale:3,0,.93);}}
  // Mobility follows the ground plane, not the taller portrait center.
  const haste=u.hasteUntil>now,rally=u.rallyUntil>now,retreat=u.disengageUntil>now;
  if(haste||rally||retreat){const dx=u.intent?.x||0,dy=u.intent?.y||0,len=Math.hypot(dx,dy),kind=retreat?'disengage':haste?'haste':'rally';
   if(len>.1){const vx=dx/len,vy=dy/len,reach=feet.rx*(retreat?1.3:1),width=feet.rx*.48;ctx.strokeStyle=color(kind);ctx.globalAlpha=.80;ctx.lineWidth=standeeActive?3:2;ctx.beginPath();for(const sign of [-1,1]){const px=feet.x-vx*feet.rx*.25-vy*sign*width,py=feet.y-vy*feet.ry*.25+vx*sign*width*.55;ctx.moveTo(px,py);ctx.lineTo(px-vx*reach,py-vy*reach);}ctx.stroke();
    if(!reducedMotion)glyph(rally?SHAPE.doubleChevron:SHAPE.chevron,kind,{x:feet.x-vx*feet.rx*.75,y:feet.y-vy*feet.ry*.5},standeeActive?5.8*feet.scale:4.5,Math.atan2(vy,vx),.94);
   }
   if(rally)glyph(SHAPE.doubleChevron,'rally',{x:feet.x+feet.rx*.7,y:feet.y},standeeActive?6*feet.scale:4.5,-Math.PI/2,.94);
  }
  if((battle.units||[]).some(a=>a!==u&&a.hp>0&&a.owner===u.owner&&a.chassis?.passives?.includes('inspiration')&&Math.hypot(a.x-u.x,a.y-u.y)<=220)){glyph(SHAPE.clock,'inspiration',bodyPoint(b,.77,.22),standeeActive?7*b.scale:5,0,.94);}
  if(fx.expose?.until>now)mark(SHAPE.target,'expose',1);
  if(u.tauntedUntil>now&&battle.units.some(a=>a.id===u.tauntedBy&&a.hp>0))mark(SHAPE.alert,'taunt',-1);
  if(u.ricochetStunUntil>now){ctx.fillStyle=color('stun','ivory');ctx.globalAlpha=.85;for(let i=0;i<3;i++){const a=i*TAU/3+(reducedMotion?0:now*3);glyph(SHAPE.star,'stun',{x:(standeeActive?b.x:x)+Math.cos(a)*(standeeActive?b.rx*.7:r+5),y:(standeeActive?b.headY+5:y-r*1.65)+Math.sin(a)*4},standeeActive?4.4*b.scale:3,0,.95);}}
  if(u.chassis?.mods?.coordinated&&u.livingAllies>0)glyph(SHAPE.linked,'coordinated',bodyPoint(b,.84,-.23),standeeActive?8*b.scale:6,0,.90);
  if(u.chassis?.mods?.resolve&&fx.slowUntil>now){const p=effectPalette('resolve',cosmetics(u.owner,u.id,'resolve')?.palette),q=bodyPoint(b,-.86,.24),s=standeeActive?8*b.scale:6;drawGlyph(ctx,SHAPE.shield,q.x,q.y,s+1.5,p.highlight,0,.98);drawGlyph(ctx,SHAPE.shield,q.x,q.y,s,p.secondary,0,.98);}
  ctx.restore();
 }
}

 // Pale rim surrounding a dark steel core, backed by a dark keyline so the
 // motif remains readable over both light equipment and the slate floor.
function outlinedStability(ctx,p,width,alpha=1){
 ctx.globalAlpha=alpha;ctx.strokeStyle='#18232e';ctx.lineWidth=width+4.8;ctx.stroke();
 ctx.strokeStyle=p.highlight;ctx.lineWidth=width+2.8;ctx.stroke();
 ctx.strokeStyle=p.secondary;ctx.lineWidth=width;ctx.stroke();
}
export function drawAnchor(ctx,b,remaining,animate,palette){
 const age=Math.max(0,1.5-remaining),drop=animate?Math.max(0,1-age/.18):0;
 const s=Math.max(.72,Math.min(2.6,b.rx/18,b.ry/18));
 const x=b.x+b.rx*.25,y=Math.min(503-10*s,b.y+b.ry*.56)-drop*14*s;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 // Ring, crossbar, shank, curved flukes, and upward arrow tips.
 ctx.beginPath();ctx.arc(x,y-13*s,3.2*s,0,TAU);
 ctx.moveTo(x,y-9.8*s);ctx.lineTo(x,y+9*s);
 ctx.moveTo(x-7*s,y-5*s);ctx.lineTo(x+7*s,y-5*s);
 ctx.moveTo(x-12*s,y+2*s);ctx.quadraticCurveTo(x-10*s,y+10*s,x,y+9*s);ctx.quadraticCurveTo(x+10*s,y+10*s,x+12*s,y+2*s);
 ctx.moveTo(x-7*s,y+4*s);ctx.lineTo(x-12*s,y+2*s);ctx.lineTo(x-13*s,y+7*s);
 ctx.moveTo(x+7*s,y+4*s);ctx.lineTo(x+12*s,y+2*s);ctx.lineTo(x+13*s,y+7*s);
 outlinedStability(ctx,palette,2.9*s,.98);
 // Short linked chain from anchor toward the character body.
 for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(x,y-(20+i*5)*s,2.2*s,3.5*s,i%2?.65:-.65,0,TAU);outlinedStability(ctx,palette,1.5*s,.88);}
 if(age<.28&&animate&&age>=.18){const t=(age-.18)/.10;ctx.beginPath();ctx.ellipse(x,y+10*s,(12+11*t)*s,(3+3*t)*s,0,0,TAU);outlinedStability(ctx,palette,2*s,(1-t)*.9);}
 ctx.restore();
}
