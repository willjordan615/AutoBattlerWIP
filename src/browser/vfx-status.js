// Persistent status cues, drawn from live state and cosmetic palette descriptors.
import {effectPalette,softStroke,softFill} from './vfx-particles.js?v=2026-11-30-effect-colors-528';
import {radiusOf} from '../simulation.js?v=engine-360-r11';
import {bodyBounds,bodyPoint} from './vfx-anchor.js?v=2026-11-30-effect-colors-528';
import {drawFadingTrail} from '../mobility-visual.js?v=engine-360-r11';
const TAU=Math.PI*2;
export function drawDisengageTrails(ctx,battle,cosmetics=()=>null,standeeActive=false,animate=true){
 const now=battle.time;
 for(const u of battle.units||[]){
  if(u.hp<=0||!(u.disengageUntil>now))continue;
  const dx=u.intent?.x||0,dy=u.intent?.y||0,len=Math.hypot(dx,dy);
  if(len<=.1)continue;
  const b=bodyBounds(u,now,standeeActive,animate),ux=dx/len,uy=dy/len;
  const r=radiusOf(u),color=effectPalette('disengage',cosmetics(u.owner,u.id,'disengage')?.palette).primary;
  const fade=Math.min(1,(u.disengageUntil-now)/.18);
  ctx.save();
  for(const side of [-1,1]){
   // Near the base, outside the silhouette; the tail points opposite motion.
   const x=u.x-ux*r*.45-uy*side*r*.85,y=u.y-uy*r*.45+ux*side*r*.85;
   const length=Math.max(r*1.9,b.rx*1.25);
   drawFadingTrail(ctx,x-ux*length,y-uy*length,x,y,color,.82*fade*fade,standeeActive?3.3:2);
  }
  ctx.restore();
 }
}
export function drawStatuses(ctx,battle,cosmetics=()=>null,reducedMotion=false,standeeActive=false,animate=!reducedMotion){
 const now=battle.time;
 for(const u of battle.units||[]){
  if(u.hp<=0)continue;
  const {x,y}=u,r=radiusOf(u),fx=u.effects||{};
  const color=(kind,base)=>effectPalette(kind,cosmetics(u.owner,u.id,kind)?.palette,base).primary;
  const b=bodyBounds(u,now,standeeActive,animate);
  const ring=(kind,base,rx,ry,alpha)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=color(kind,base);ctx.lineWidth=standeeActive?2.2:1.8;ctx.beginPath();ctx.ellipse(standeeActive?b.x:x,standeeActive?b.y+b.ry*.12:y,standeeActive?b.rx*.9*rx/(r+5):rx,standeeActive?b.ry*.58*ry/(r*.65):ry,standeeActive?b.angle:0,0,TAU);if(base==='stability')outlinedStability(ctx,effectPalette(kind,cosmetics(u.owner,u.id,kind)?.palette),standeeActive?2.2:1.8,alpha);else softStroke(ctx,color(kind,base),standeeActive?2.2:1.8,alpha);};
  const mark=(kind,base,dx,dy)=>{const p=standeeActive?bodyPoint(b,Math.sign(dx)*.85,-.42):{x:x+dx,y:y+dy},s=standeeActive?5.5:4;ctx.globalAlpha=.87;ctx.strokeStyle=color(kind,base);ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(p.x,p.y-s);ctx.lineTo(p.x+s,p.y);ctx.lineTo(p.x,p.y+s);ctx.lineTo(p.x-s,p.y);ctx.closePath();softStroke(ctx,color(kind,base),1.8,.87);};
  ctx.save();
  if(u.shieldUntil>now&&u.shield>0||u.bulwarkUntil>now||u.fortifyUntil>now){
   const kind=u.shieldUntil>now&&u.shield>0?'aegis':u.bulwarkUntil>now?'bulwark':'fortify';
   const bounds=standeeActive?b:{x,y,rx:r+7,ry:r+7,angle:0};
   ctx.globalAlpha=.09;ctx.fillStyle=color(kind,'frost');ctx.beginPath();ctx.ellipse(bounds.x,bounds.y,bounds.rx,bounds.ry,bounds.angle,0,TAU);ctx.fill();
   ctx.globalAlpha=.65;ctx.strokeStyle=color(kind,'frost');ctx.lineWidth=1.6;ctx.stroke();
  }
  const brackets=(kind,base,wide,low,alpha)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=color(kind,base);ctx.lineWidth=standeeActive?2.5:1.8;ctx.beginPath();
   for(const sign of [-1,1]){const points=[[sign*(wide-.20),low-.32],[sign*wide,low-.20],[sign*wide,low+.20],[sign*(wide-.20),low+.32]];for(let i=0;i<points.length;i++){const p=bodyPoint(b,...points[i]);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);}}if(base==='stability'){const p=effectPalette(kind,cosmetics(u.owner,u.id,kind)?.palette);outlinedStability(ctx,p,standeeActive?3:2,alpha);}else softStroke(ctx,color(kind,base),standeeActive?2.5:1.8,alpha);};
  if(u.anchorUntil>now)drawAnchor(ctx,b,u.anchorUntil-now,animate,effectPalette('anchor',cosmetics(u.owner,u.id,'anchor')?.palette));
  if(u.steadfastUntil>now)brackets('steadfast','stability',.90,.47,.92);
  if(u.retaliationReady>now){ctx.globalAlpha=.62;ctx.strokeStyle=color('retaliation','ember');ctx.lineWidth=standeeActive?2.6:1.8;ctx.beginPath();ctx.ellipse(b.x,b.y-b.ry*.22,b.rx*.65,b.ry*.38,b.angle,Math.PI,TAU);softStroke(ctx,color('retaliation','ember'),standeeActive?2.6:1.8,.62);}
  if(u.focusUntil>now){ctx.fillStyle=color('focus','ivory');ctx.globalAlpha=.88;for(let i=0;i<3;i++){const a=i*TAU/3+(animate?now*4:0),p=bodyPoint(b,Math.cos(a)*.74,-.23+Math.sin(a)*.39);ctx.beginPath();ctx.arc(p.x,p.y,standeeActive?3.4:2.1,0,TAU);softFill(ctx,color('focus','ivory'),.88,3);}}
  if((battle.units||[]).some(a=>a!==u&&a.hp>0&&a.owner===u.owner&&a.chassis?.passives?.includes('inspiration')&&Math.hypot(a.x-u.x,a.y-u.y)<=220)){ctx.globalAlpha=.65;ctx.strokeStyle=color('inspiration','frost');ctx.lineWidth=2;for(const sign of [-1,1]){const p=bodyPoint(b,sign*.62,.45),size=standeeActive?5:3;ctx.beginPath();ctx.moveTo(p.x-size,p.y+size*.5);ctx.lineTo(p.x,p.y-size);ctx.lineTo(p.x+size,p.y+size*.5);softStroke(ctx,color('inspiration','frost'),2,.65);}}
  if(fx.expose?.until>now)mark('expose','arcane',r+6,-r-7);
  if(u.tauntedUntil>now&&battle.units.some(a=>a.id===u.tauntedBy&&a.hp>0))mark('taunt','ember',-r-6,-r-7);
  if(u.ricochetStunUntil>now){ctx.fillStyle=color('stun','ivory');ctx.globalAlpha=.85;for(let i=0;i<3;i++){const a=i*TAU/3+(reducedMotion?0:now*3);ctx.beginPath();ctx.arc((standeeActive?b.x:x)+Math.cos(a)*(standeeActive?b.rx*.7:r+5),(standeeActive?b.headY+5:y-r*1.65)+Math.sin(a)*4,standeeActive?3:2,0,TAU);softFill(ctx,color('stun','ivory'),.85,3);}}
  if(u.rallyUntil>now)ring('rally','agility',r+7,r*.75,.68);
  if(u.chassis?.mods?.coordinated&&u.livingAllies>0)brackets('coordinated','arcane',1.02,-.23,.55);
  if(u.chassis?.mods?.resolve&&fx.slowUntil>now)ring('resolve','stability',r+6,r*.8,.85);
  ctx.restore();
 }
}

 // A spectral steel-blue shape with a pale luminous center, not a black keyline.
function outlinedStability(ctx,p,width,alpha=1){
 softStroke(ctx,p.highlight,width,alpha,p.primary);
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
 const fade=Math.min(1,Math.max(0,remaining/.22));
 outlinedStability(ctx,palette,2.4*s,.90*fade);
 // Short linked chain from anchor toward the character body.
 for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(x,y-(20+i*5)*s,2.2*s,3.5*s,i%2?.65:-.65,0,TAU);outlinedStability(ctx,palette,1.35*s,.78*fade);}
 if(age<.28&&animate&&age>=.18){const t=(age-.18)/.10;ctx.beginPath();ctx.ellipse(x,y+10*s,(12+11*t)*s,(3+3*t)*s,0,0,TAU);outlinedStability(ctx,palette,1.7*s,(1-t)*.75*fade);}
 ctx.restore();
}
