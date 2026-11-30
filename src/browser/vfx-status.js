// Persistent status cues, drawn from live state and cosmetic palette descriptors.
import {resolvePalette} from './vfx-particles.js?v=2026-11-29-quick-reconnect-525';
import {radiusOf} from '../simulation.js?v=engine-360-r11';
import {bodyBounds,bodyPoint} from './vfx-anchor.js?v=2026-11-29-quick-reconnect-525';
const TAU=Math.PI*2;
export function drawStatuses(ctx,battle,cosmetics=()=>null,reducedMotion=false,standeeActive=false,animate=!reducedMotion){
 const now=battle.time;
 for(const u of battle.units||[]){
  if(u.hp<=0)continue;
  const {x,y}=u,r=radiusOf(u),fx=u.effects||{};
  const color=(kind,base)=>resolvePalette(cosmetics(u.owner,u.id,kind)?.palette,base).primary;
  const b=bodyBounds(u,now,standeeActive,animate);
  const ring=(kind,base,rx,ry,alpha)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=color(kind,base);ctx.lineWidth=standeeActive?2.2:1.8;ctx.beginPath();ctx.ellipse(standeeActive?b.x:x,standeeActive?b.y+b.ry*.12:y,standeeActive?b.rx*.9*rx/(r+5):rx,standeeActive?b.ry*.58*ry/(r*.65):ry,standeeActive?b.angle:0,0,TAU);ctx.stroke();};
  const mark=(kind,base,dx,dy)=>{const p=standeeActive?bodyPoint(b,Math.sign(dx)*.85,-.42):{x:x+dx,y:y+dy},s=standeeActive?5.5:4;ctx.globalAlpha=.87;ctx.strokeStyle=color(kind,base);ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(p.x,p.y-s);ctx.lineTo(p.x+s,p.y);ctx.lineTo(p.x,p.y+s);ctx.lineTo(p.x-s,p.y);ctx.closePath();ctx.stroke();};
  ctx.save();
  if(u.shieldUntil>now&&u.shield>0||u.bulwarkUntil>now||u.fortifyUntil>now){
   const kind=u.shieldUntil>now&&u.shield>0?'aegis':u.bulwarkUntil>now?'bulwark':'fortify';
   const bounds=standeeActive?b:{x,y,rx:r+7,ry:r+7,angle:0};
   ctx.globalAlpha=.09;ctx.fillStyle=color(kind,'frost');ctx.beginPath();ctx.ellipse(bounds.x,bounds.y,bounds.rx,bounds.ry,bounds.angle,0,TAU);ctx.fill();
   ctx.globalAlpha=.65;ctx.strokeStyle=color(kind,'frost');ctx.lineWidth=1.6;ctx.stroke();
  }
  if(u.anchorUntil>now||u.steadfastUntil>now)ring(u.anchorUntil>now?'anchor':'steadfast','ivory',r+5,r*.65,.75);
  if(fx.expose?.until>now)mark('expose','arcane',r+6,-r-7);
  if(u.tauntedUntil>now&&battle.units.some(a=>a.id===u.tauntedBy&&a.hp>0))mark('taunt','ember',-r-6,-r-7);
  if(u.ricochetStunUntil>now){ctx.fillStyle=color('stun','ivory');ctx.globalAlpha=.85;for(let i=0;i<3;i++){const a=i*TAU/3+(reducedMotion?0:now*3);ctx.beginPath();ctx.arc((standeeActive?b.x:x)+Math.cos(a)*(standeeActive?b.rx*.7:r+5),(standeeActive?b.headY+5:y-r*1.65)+Math.sin(a)*4,standeeActive?3:2,0,TAU);ctx.fill();}}
  if(u.rallyUntil>now)ring('rally','ivory',r+7,r*.75,.4);
  if(u.chassis?.mods?.coordinated&&u.livingAllies>0)ring('coordinated','arcane',r+3,r*.6,reducedMotion?.3:.24+.12*Math.sin(now*5));
  if(u.chassis?.mods?.resolve&&fx.slowUntil>now)ring('resolve','frost',r+6,r*.8,.35);
  ctx.restore();
 }
}
