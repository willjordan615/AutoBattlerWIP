// Persistent status cues, drawn from live state and cosmetic palette descriptors.
import {resolvePalette} from './vfx-particles.js?v=2026-11-30-module-cues-527';
import {radiusOf} from '../simulation.js?v=engine-360-r11';
import {bodyBounds,bodyPoint} from './vfx-anchor.js?v=2026-11-30-module-cues-527';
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
  const brackets=(kind,base,wide,low,alpha)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=color(kind,base);ctx.lineWidth=standeeActive?2.5:1.8;ctx.beginPath();
   for(const sign of [-1,1]){const points=[[sign*(wide-.20),low-.32],[sign*wide,low-.20],[sign*wide,low+.20],[sign*(wide-.20),low+.32]];for(let i=0;i<points.length;i++){const p=bodyPoint(b,...points[i]);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);}}ctx.stroke();};
  if(u.anchorUntil>now)brackets('anchor','ivory',.93,.12,.82);
  if(u.steadfastUntil>now)brackets('steadfast','frost',.80,.47,.78);
  if(u.retaliationReady>now){ctx.globalAlpha=.62;ctx.strokeStyle=color('retaliation','ember');ctx.lineWidth=standeeActive?2.6:1.8;ctx.beginPath();ctx.ellipse(b.x,b.y-b.ry*.22,b.rx*.65,b.ry*.38,b.angle,Math.PI,TAU);ctx.stroke();}
  if(u.focusUntil>now){ctx.fillStyle=color('focus','ivory');ctx.globalAlpha=.88;for(let i=0;i<3;i++){const a=i*TAU/3+(animate?now*4:0),p=bodyPoint(b,Math.cos(a)*.74,-.23+Math.sin(a)*.39);ctx.beginPath();ctx.arc(p.x,p.y,standeeActive?3.4:2.1,0,TAU);ctx.fill();}}
  if(u.disengageUntil>now){const dx=u.intent?.x||0,dy=u.intent?.y||0,len=Math.hypot(dx,dy);if(len>.1){ctx.strokeStyle=color('disengage','ivory');ctx.globalAlpha=.48;ctx.lineWidth=standeeActive?3.3:2;ctx.beginPath();for(const s of [-1,1]){const x=b.x-dx/len*b.rx*.35-dy/len*s*b.rx*.38,y=b.y-dy/len*b.rx*.35+dx/len*s*b.rx*.38;ctx.moveTo(x,y);ctx.lineTo(x-dx/len*b.rx*.95,y-dy/len*b.rx*.95);}ctx.stroke();}}
  if((battle.units||[]).some(a=>a!==u&&a.hp>0&&a.owner===u.owner&&a.chassis?.passives?.includes('inspiration')&&Math.hypot(a.x-u.x,a.y-u.y)<=220)){ctx.globalAlpha=.65;ctx.strokeStyle=color('inspiration','frost');ctx.lineWidth=2;for(const sign of [-1,1]){const p=bodyPoint(b,sign*.62,.45),size=standeeActive?5:3;ctx.beginPath();ctx.moveTo(p.x-size,p.y+size*.5);ctx.lineTo(p.x,p.y-size);ctx.lineTo(p.x+size,p.y+size*.5);ctx.stroke();}}
  if(fx.expose?.until>now)mark('expose','arcane',r+6,-r-7);
  if(u.tauntedUntil>now&&battle.units.some(a=>a.id===u.tauntedBy&&a.hp>0))mark('taunt','ember',-r-6,-r-7);
  if(u.ricochetStunUntil>now){ctx.fillStyle=color('stun','ivory');ctx.globalAlpha=.85;for(let i=0;i<3;i++){const a=i*TAU/3+(reducedMotion?0:now*3);ctx.beginPath();ctx.arc((standeeActive?b.x:x)+Math.cos(a)*(standeeActive?b.rx*.7:r+5),(standeeActive?b.headY+5:y-r*1.65)+Math.sin(a)*4,standeeActive?3:2,0,TAU);ctx.fill();}}
  if(u.rallyUntil>now)ring('rally','ivory',r+7,r*.75,.4);
  if(u.chassis?.mods?.coordinated&&u.livingAllies>0)brackets('coordinated','arcane',1.02,-.23,.55);
  if(u.chassis?.mods?.resolve&&fx.slowUntil>now)ring('resolve','frost',r+6,r*.8,.35);
  ctx.restore();
 }
}
