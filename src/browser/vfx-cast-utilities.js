// Client-only spell accents. All outcomes and footprints come from actual events.
import {eventBody,bodyBounds,weaponPoint} from './vfx-anchor.js?v=2026-12-18-movement-efficiency-6114';
import {effectPalette,softStroke,softFill} from './vfx-particles.js?v=2026-12-18-movement-efficiency-6114';
import {CAST_UTILITIES} from '../engine/cast-definitions.js?v=engine-360-r16';
const TAU=2*Math.PI,clamp=t=>Math.max(0,Math.min(1,t));
export function castCueDuration(e){return e.phase==='windup'?Math.max(.1,e.castSeconds||.3):e.phase==='fizzle'?.2:e.ability==='summon'?.75:e.ability==='quake'?.65:.48;}
const palette=(key,cosmetics,owner,id)=>effectPalette(key,cosmetics(owner,id,key)?.palette,'arcane');
function ellipse(ctx,x,y,rx,ry,p,a,w=2){ctx.beginPath();ctx.ellipse(x,y,Math.max(1,rx),Math.max(1,ry),0,0,TAU);softStroke(ctx,p,w,a);}
function line(ctx,a,b,p,alpha,w=2,bend=0){ctx.beginPath();ctx.moveTo(a.x,a.y);if(bend)ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+bend,b.x,b.y);else ctx.lineTo(b.x,b.y);softStroke(ctx,p,w,alpha);}
function rays(ctx,x,y,r,p,a,count=6,angle=0){ctx.beginPath();for(let i=0;i<count;i++){const k=angle+i*TAU/count,c=Math.cos(k),s=Math.sin(k);ctx.moveTo(x+c*r*.55,y+s*r*.55);ctx.lineTo(x+c*r,y+s*r);}softStroke(ctx,p,2,a);}
function diamond(ctx,x,y,r,p,a){ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r*.6,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r*.6,y);ctx.closePath();softStroke(ctx,p,2,a);}
function statusGlyph(ctx,x,y,p,kind){
 ctx.save();ctx.beginPath();ctx.arc(x,y,9,0,TAU);ctx.fillStyle='#1a2226';ctx.globalAlpha=.93;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=p.primary;ctx.lineWidth=1.8;ctx.stroke();ctx.beginPath();
 if(kind==='suppress'){ctx.moveTo(x-4,y+4);ctx.lineTo(x+4,y-4);ctx.moveTo(x-4,y-4);ctx.lineTo(x+4,y+4);}else{ctx.moveTo(x-4,y-2);ctx.lineTo(x,y+4);ctx.lineTo(x+4,y-2);ctx.moveTo(x,y-5);ctx.lineTo(x,y+1);}
 ctx.strokeStyle=p.highlight;ctx.lineWidth=2.3;ctx.lineCap='round';ctx.stroke();ctx.restore();
}
function fracturedGround(ctx,x,y,r,p,a){
 ctx.beginPath();for(let i=0;i<6;i++){const k=i*TAU/6+.3,side=i%2?1:-1;const pt=(f,j)=>[x+Math.cos(k+j)*r*f,y+Math.sin(k+j)*r*f];ctx.moveTo(...pt(.08,0));ctx.lineTo(...pt(.28,side*.15));ctx.lineTo(...pt(.45,-side*.09));ctx.lineTo(...pt(.68,side*.12));ctx.lineTo(...pt(.94,0));ctx.moveTo(...pt(.45,-side*.09));ctx.lineTo(...pt(.66,-side*.30));ctx.lineTo(...pt(.77,-side*.35));}
 ctx.save();ctx.strokeStyle='#362a27';ctx.globalAlpha=a*.72;ctx.lineWidth=4;ctx.lineJoin='round';ctx.stroke();ctx.restore();softStroke(ctx,p.highlight,1.8,a,p.secondary);
}
function portal(ctx,x,y,r,p,a,phase=0){ellipse(ctx,x,y,r,r*.55,p.primary,a,3);ellipse(ctx,x,y,r*.7,r*.39,p.highlight,a*.8,1.5);rays(ctx,x,y,r*1.2,p.highlight,a*.7,5,phase);}
function chain(ctx,a,b,p,alpha,phase=0){line(ctx,a,b,p.secondary,alpha,3);const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d<1)return;const count=Math.max(2,Math.min(10,Math.ceil(d/15)));ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(dy,dx));ctx.beginPath();for(let i=0;i<count;i++){const x=(i+.5)*d/count;ctx.moveTo(x+4,0);ctx.ellipse(x,0,4,2.2+Math.abs(Math.sin(i+phase)),0,0,TAU);}softStroke(ctx,p.highlight,1.8,alpha);ctx.restore();}
export function drawCastCue(ctx,e,progress,battle,standee,animate,cosmetics=()=>null,layer='all'){
 const key=e.ability;if(!Object.hasOwn(CAST_UTILITIES,key))return;
 const t=animate?clamp(progress):.32,fade=animate?1-t:.8,units=battle.units||[],now=battle.time;
 const at=(x,y,id)=>eventBody(units,x,y,now,standee,animate,{id});
 const a=at(e.x,e.y,e.sourceId),b=at(e.toX??e.x,e.toY??e.y,e.targetId),p=palette(key,cosmetics,e.owner,e.sourceId);
 const ground=layer!=='front',front=layer!=='ground';
 ctx.save();
 if(e.phase==='windup'){
  if(!units.some(u=>u.id===e.sourceId&&u.hp>0&&u.cast?.key===key)){ctx.restore();return;}
  if(ground)portal(ctx,e.x,e.y,19+5*t,p,.8,-t*2);
  if(!front){ctx.restore();return;}
  const y=standee?a.headY-36:e.y-45;
  ctx.globalAlpha=.95;ctx.textAlign='center';ctx.font='bold 12px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#171d1e';ctx.strokeText(CAST_UTILITIES[key].name,e.x,y);ctx.fillStyle=p.highlight;ctx.fillText(CAST_UTILITIES[key].name,e.x,y);
 }else if(e.phase==='fizzle'){if(front)rays(ctx,a.x,a.y,12+8*t,p.secondary,fade*.5,4);}
 else if(key==='hook'){if(front&&e.phase==='latch')rays(ctx,b.x,b.y,14+10*t,p.highlight,fade,5);}
 else if(key==='whirlwind'&&ground){
  // The effect is on the floor and matches the defined attack reach.
  ctx.beginPath();const r=25+(CAST_UTILITIES.whirlwind.range-25)*Math.min(1,.3+t*2);ctx.arc(e.x,e.y,r,t*TAU,t*TAU+Math.PI*1.65);softStroke(ctx,p.highlight,5*fade+1,fade,p.primary);
  if(animate){ctx.beginPath();ctx.arc(e.x,e.y,r*.82,t*TAU+Math.PI,t*TAU+Math.PI*2.4);softStroke(ctx,p.primary,2,fade*.8);}
 }else if(key==='phantom'&&front){
  ellipse(ctx,b.x,b.y,15+14*t,9+8*t,p.primary,fade,3);line(ctx,{x:b.x-24,y:b.y+14},{x:b.x+23,y:b.y-16},p.highlight,fade,4,-12);rays(ctx,b.x,b.y,23,p.primary,fade,4);
 }else if(key==='quake'&&ground){
  const x=e.toX??e.x,y=e.toY??e.y,r=54*Math.min(1,.28+t*2);
  ellipse(ctx,x,y,r,r,p.primary,fade,3);fracturedGround(ctx,x,y,r,p,fade);
 }else if(key==='suppress'&&front){line(ctx,a,b,p.primary,fade,2,-10);diamond(ctx,b.x,b.y,18+4*t,p.highlight,fade);line(ctx,{x:b.x-11,y:b.y+10},{x:b.x+11,y:b.y-10},p.highlight,fade,3);}
 else if(key==='exchange'&&ground){portal(ctx,e.x,e.y,20+12*t,p,fade,t*4);portal(ctx,e.toX,e.toY,20+12*t,p,fade,-t*4);line(ctx,a,b,p.highlight,fade*.8,2,-25);line(ctx,b,a,p.primary,fade*.8,2,25);}
 else if(key==='tether'&&front){chain(ctx,a,b,p,fade,t*6);ellipse(ctx,b.x,b.y,13,16,p.highlight,fade);}
 else if(key==='echo'&&front){
  if(e.echoAttack){line(ctx,a,b,p.primary,fade,3,-12);for(let i=0;i<3;i++){const r=9+t*14+i*7;ellipse(ctx,b.x,b.y,r,r*.8,p.highlight,fade*(1-i*.23),2);}}
  else{ellipse(ctx,a.x,a.y,18+9*t,24+8*t,p.primary,fade,2.5);ellipse(ctx,a.x+5,a.y,18+9*t,24+8*t,p.highlight,fade*.65,1.5);}
 }
 else if(key==='hex'&&front){line(ctx,a,b,p.primary,fade,2,-16);diamond(ctx,b.x,b.y,24-11*t,p.highlight,fade);rays(ctx,b.x,b.y,21+8*t,p.primary,fade,4,Math.PI/4);}
 else if(key==='stasis'&&front){ellipse(ctx,a.x,a.y,Math.max(14,a.rx||18)+7*t,Math.max(18,a.ry||18)+8*t,p.highlight,fade,3);rays(ctx,a.x,a.y,24+8*t,p.primary,fade,6);}
 else if(key==='summon'&&ground){if(e.phase==='unbound'){portal(ctx,e.x,e.y,18+12*t,p,fade,t*3);}else if(e.phase!=='release')portal(ctx,e.toX??e.x,e.toY??e.y,12+22*(e.phase==='expire'?t:1-t),p,fade,t*3);else portal(ctx,e.toX??e.x,e.toY??e.y,18+12*t,p,fade,t*3);}
 else if(key==='enlarge'&&ground){line(ctx,a,b,p.primary,fade,2,-20);for(let i=0;i<2;i++){const y=b.y+14-i*13-18*t;line(ctx,{x:b.x-12,y:y+7},{x:b.x,y},p.highlight,fade,3);line(ctx,{x:b.x,y},{x:b.x+12,y:y+7},p.highlight,fade,3);}}
 ctx.restore();
}
// Persistent semantic states use actual lifetimes, including canceled casts.
export function drawCastStates(ctx,battle,standee,animate,cosmetics=()=>null,animateActors=true,layer='all'){
 const now=battle.time,units=battle.units||[],phase=animate?now*5:0,ground=layer!=='front',front=layer!=='ground';
 for(const u of units){if(u.hp<=0||!(u.stasisUntil>now||u.hexUntil>now||u.suppressedUntil>now||u.spellMorphTier>0&&u.spellMorphUntil>now||u.echoUntil>now||u.tether?.until>now))continue;
  const b=bodyBounds(u,now,standee,animateActors),get=k=>palette(k,cosmetics,u.owner,u.id),rx=Math.max(11,b.rx),ry=Math.max(12,b.ry);
  if(front&&u.stasisUntil>now){const p=get('stasis');ctx.save();ctx.beginPath();ctx.ellipse(b.x,b.y,rx+4,ry+4,0,0,TAU);softFill(ctx,p.primary,.17,4);softStroke(ctx,p.highlight,2,.86,p.primary);diamond(ctx,b.x,b.y,ry+5,p.primary,.65);ctx.restore();}
  if(u.hexUntil>now){const p=get('hex');if(front)statusGlyph(ctx,b.x-rx-9,b.y-ry*.48,p,'hex');if(ground)ellipse(ctx,u.x,u.y,rx+3,8,p.primary,.65);}
  if(front&&u.suppressedUntil>now){const p=get('suppress'),y=b.y-ry*.48,x=b.x+rx+9;statusGlyph(ctx,x,y,p,'suppress');}
  if(ground&&u.spellMorphTier>0&&u.spellMorphUntil>now){const p=get('enlarge');ellipse(ctx,u.x,u.y,rx+3,8,p.highlight,.75);rays(ctx,u.x,u.y,rx+7,p.primary,.55,4,phase*.1);}
  if(front&&u.echoUntil>now){const p=get('echo');ellipse(ctx,b.x+5,b.y,rx+2,ry+2,p.primary,.38);ellipse(ctx,b.x-5,b.y,rx+2,ry+2,p.highlight,.30);}
  if(u.tether?.until>now){const v=units.find(v=>v.id===u.tether.targetId&&v.hp>0);if(v){const p=get('tether'),d=bodyBounds(v,now,standee,animateActors);if(front)chain(ctx,b,d,p,.92,phase);if(ground){ellipse(ctx,u.x,u.y,rx+2,8,p.primary,.75,2);ellipse(ctx,v.x,v.y,Math.max(11,d.rx)+2,8,p.primary,.75,2);}}}
 }
}

// A quake retains its fractured ground footprint for the actual zone lifetime.
export function drawCastGround(ctx,battle,animate){
 const now=battle?.time??0;
 for(const z of battle?.zones||[]){if(z.spellKey!=='quake'||z.until<=now)continue;
  const p=effectPalette('quake'),r=z.radius,a=Math.min(1,(z.until-now)*3),pulse=animate?.78+.12*Math.sin(now*7):.85;
  ctx.save();ellipse(ctx,z.x,z.y,r,r,p.primary,a*.6,1.8);fracturedGround(ctx,z.x,z.y,r,p,a*pulse);ctx.restore();
 }
}

// The travelling hook and attached line follow real simulation coordinates.
export function drawHookLines(ctx,battle,standee,cosmetics=()=>null,resolveWeapon=null){
 const units=battle.units||[],now=battle.time;
 const sourcePoint=u=>{const a=weaponPoint(u,now,standee,0,true,resolveWeapon);if(!standee)return a;const b=bodyBounds(u,now,true,true);return {...a,y:Math.min(b.y+b.ry*.15,Math.max(b.y-b.ry*.35,a.y))};};
 const head=(a,b,p)=>{ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));ctx.beginPath();ctx.moveTo(-7,-6);ctx.lineTo(3,-6);ctx.quadraticCurveTo(11,0,3,6);ctx.lineTo(-5,6);softStroke(ctx,p.highlight,3,1,p.primary);ctx.restore();};
 for(const shot of battle.projectiles||[]){if(shot.utility!=='hook')continue;const u=units.find(v=>v.id===shot.source.id)||shot.source,a=sourcePoint(u);
  const yOffset=standee?a.y-u.y:0,blend=Math.min(1,(shot.distanceTraveled||0)/24),b={x:shot.x+(a.x-u.x)*(1-blend),y:shot.y+yOffset};const p=palette('hook',cosmetics,shot.owner,u.id);
  const points=[a,...(shot.hookCorners||[]).map(q=>({x:q.x,y:q.y+yOffset})),b];for(let i=1;i<points.length;i++)chain(ctx,points[i-1],points[i],p,1,now*8);head(points.at(-2),b,p);
 }
 for(const t of units){if(!t.hookPull||t.hp<=0)continue;const u=units.find(v=>v.id===t.hookPull.sourceId&&v.hp>0);if(!u)continue;const a=sourcePoint(u),b=bodyBounds(t,now,standee,true),p=palette('hook',cosmetics,u.owner,u.id);chain(ctx,a,b,p,1,now*8);head(a,b,p);}
}
