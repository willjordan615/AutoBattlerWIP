// Persistent status cues, drawn from live state and cosmetic palette descriptors.
import {effectPalette,softStroke,softFill} from './vfx-particles.js?v=2026-11-30-effect-colors-528';
import {radiusOf} from '../simulation.js?v=engine-360-r11';
import {bodyBounds,bodyPoint} from './vfx-anchor.js?v=2026-11-30-effect-colors-528';
import {drawBuffGlyphs} from './vfx-buff-glyphs.js?v=2026-11-30-effect-colors-528';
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
// A diffuse specular band travels across the existing shield ellipse. One
// gradient serves both the surface and rim, keeping cost independent of size.
export function drawShieldShimmer(ctx,b,time,id,animate,pal){
 const phase=animate?time*2.35+(Number(id)||0)*.87:.6;
 const offset=Math.sin(phase)*.80,span=Math.max(b.rx,b.ry),dx=.82,dy=.57;
 const cx=b.x+offset*span*dx,cy=b.y+offset*span*dy,w=span*.70;
 const g=ctx.createLinearGradient?.(cx-dx*w,cy-dy*w,cx+dx*w,cy+dy*w);
 if(!g?.addColorStop)return;
 g.addColorStop(0,pal.primary+'00');g.addColorStop(.22,pal.primary+'12');
 g.addColorStop(.43,pal.primary+'65');g.addColorStop(.50,pal.highlight+'d9');
 g.addColorStop(.60,pal.primary+'65');g.addColorStop(.82,pal.primary+'12');g.addColorStop(1,pal.primary+'00');
 ctx.save();ctx.beginPath();ctx.ellipse(b.x,b.y,b.rx,b.ry,b.angle,0,TAU);
 ctx.globalAlpha=.28;ctx.fillStyle=g;ctx.fill();
 ctx.globalAlpha=.95;ctx.strokeStyle=g;ctx.lineWidth=3.2;ctx.shadowColor=pal.primary;ctx.shadowBlur=4;ctx.stroke();
 ctx.restore();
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
   drawShieldShimmer(ctx,bounds,now,u.id,animate&&!reducedMotion,effectPalette(kind,cosmetics(u.owner,u.id,kind)?.palette,'frost'));
  }
  const brackets=(kind,base,wide,low,alpha)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=color(kind,base);ctx.lineWidth=standeeActive?2.5:1.8;ctx.beginPath();
   for(const sign of [-1,1]){const points=[[sign*(wide-.20),low-.32],[sign*wide,low-.20],[sign*wide,low+.20],[sign*(wide-.20),low+.32]];for(let i=0;i<points.length;i++){const p=bodyPoint(b,...points[i]);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);}}if(base==='stability'){const p=effectPalette(kind,cosmetics(u.owner,u.id,kind)?.palette);outlinedStability(ctx,p,standeeActive?3:2,alpha);}else softStroke(ctx,color(kind,base),standeeActive?2.5:1.8,alpha);};
  // Beneficial buffs share the rising glyph language; independent of optional particles.
  if(u.hp<u.maxHp-1e-6&&u.chassis?.passives?.includes('regen'))
   drawBuffGlyphs(ctx,'regen',b,now,u.id,!reducedMotion,effectPalette('regen',cosmetics(u.owner,u.id,'regen')?.palette));
  if(u.anchorUntil>now)
   drawBuffGlyphs(ctx,'anchor',b,now,u.id,!reducedMotion,effectPalette('anchor',cosmetics(u.owner,u.id,'anchor')?.palette),u.anchorUntil-now);
  if(u.steadfastUntil>now)brackets('steadfast','stability',.90,.47,.92);
  if(u.retaliationReady>now){ctx.globalAlpha=.62;ctx.strokeStyle=color('retaliation','ember');ctx.lineWidth=standeeActive?2.6:1.8;ctx.beginPath();ctx.ellipse(b.x,b.y-b.ry*.22,b.rx*.65,b.ry*.38,b.angle,Math.PI,TAU);softStroke(ctx,color('retaliation','ember'),standeeActive?2.6:1.8,.62);}
  if(u.focusUntil>now)drawBuffGlyphs(ctx,'focus',b,now,u.id,!reducedMotion,effectPalette('focus',cosmetics(u.owner,u.id,'focus')?.palette),u.focusUntil-now);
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
