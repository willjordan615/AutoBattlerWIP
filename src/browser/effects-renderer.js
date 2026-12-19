import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
// Cosmetic effects consume engine events without affecting the simulation.
import {CHASSIS} from '../simulation.js?v=engine-360-r16';
import {isUtilityAfterimage,drawUtilityAfterimage,drawFadingTrail,drawMovementAccent} from '../mobility-visual.js?v=2026-12-18-movement-efficiency-6114';
import {projectileStyle,resolvePalette,effectPalette,softStroke} from './vfx-particles.js?v=2026-12-18-movement-efficiency-6114';
import {drawWeaponGlow} from './weapon-glow.js?v=2026-12-18-movement-efficiency-6114';
import {drawSupportLink,drawSupportAuras} from './vfx-support-links.js?v=2026-12-18-movement-efficiency-6114';
import {eventBody,projectilePoint,weaponPoint,bodyBounds} from './vfx-anchor.js?v=2026-12-18-movement-efficiency-6114';
import {drawCastCue,drawCastStates,drawHookLines} from './vfx-cast-utilities.js?v=2026-12-18-movement-efficiency-6114';
import {drawModuleCue} from './vfx-module-cues.js?v=2026-12-18-movement-efficiency-6114';
import {drawStatuses,drawDisengageTrails} from './vfx-status.js?v=2026-12-18-movement-efficiency-6114';
// A soft, angular arc distinguishes an actual Chain hit from other transfers.
export function drawChainArc(ctx,a,b,t,pal){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<.1)return;
 const steps=Math.max(3,Math.min(8,Math.ceil(len/15))),amplitude=Math.min(8,len*.12),fade=(1-t)*(1-t);
 ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);
 for(let i=1;i<steps;i++){
  const f=i/steps,j=(i%2?1:-1)*amplitude*(.72+.28*Math.sin(i*2.1+t*10));
  ctx.lineTo(a.x+dx*f-dy/len*j,a.y+dy*f+dx/len*j);
 }
 ctx.lineTo(b.x,b.y);softStroke(ctx,pal.highlight,2.2,fade*.95,pal.primary);
 // One short branch, kept faint so the target-to-target link remains legible.
 ctx.beginPath();ctx.moveTo(a.x+dx*.45,a.y+dy*.45);ctx.lineTo(a.x+dx*.55-dy/len*amplitude,a.y+dy*.55+dx/len*amplitude);ctx.lineTo(a.x+dx*.64-dy/len*amplitude*1.7,a.y+dy*.64+dx/len*amplitude*1.7);
 softStroke(ctx,pal.primary,1.1,fade*.6,pal.secondary);ctx.restore();
}
export function drawMovementEffects({battle,ctx,effects,standeeActive,standees,COLORS,cosmetics=()=>null,animate=true}){
 if(!battle)return;
 const now=battle.time;
 drawCastStates(ctx,battle,standeeActive,animate,cosmetics,true,'ground');
 for(const e of effects){
  if(e.kind==='moduleCue'&&e.cue==='castUtility'&&now-e.born<e.duration)drawCastCue(ctx,e,Math.max(0,(now-e.born)/e.duration),battle,standeeActive,true,cosmetics,'ground');
  if(e.kind==='mobility'&&e.ability==='exchange'&&now-e.born<e.duration){const pal=effectPalette('exchange',cosmetics(e.owner,e.sourceId,'exchange')?.palette);ctx.save();drawFadingTrail(ctx,e.x,e.y,e.toX,e.toY,pal.primary,Math.max(0,1-(now-e.born)/e.duration)*.55,5);ctx.restore();}
  if(e.kind!=='mobility'||now-e.born>=e.duration||e.ability==='hook'||e.ability==='exchange')continue;
  const t=Math.max(0,Math.min(1,(now-e.born)/e.duration));
   const pal=effectPalette(e.ability,cosmetics(e.owner,e.id,e.ability)?.palette,'ivory'),trail=pal.primary;
   if(isUtilityAfterimage(e)){
    // Legacy mobility events have no fighter ID; resolve only an unambiguous same-chassis match.
    const candidates=(battle.units||[]).filter(u=>u.owner===e.owner&&u.type===e.type);
    const matched=candidates.filter(u=>u.visualMobility?.ability===e.ability&&u.visualMobility?.toX===e.toX&&u.visualMobility?.toY===e.toY);
    const id=e.id??(matched.length===1?matched[0].id:candidates.length===1?candidates[0].id:undefined);
    const actor=candidates.find(u=>u.id===id);
    if(!standeeActive||!standees.ghost(ctx,{...e,id,menuOutfitOverride:actor?.menuOutfitOverride||e.menuOutfitOverride,facing:actor?.facing,r:e.radius??CHASSIS[e.type]?.radius??11,color:(COLORS[e.owner]||'#a9a7a0'),trailColor:trail},t,animate))drawUtilityAfterimage(ctx,e,t,COLORS,CHASSIS,trail);
    if(animate)drawMovementAccent(ctx,e,t,trail,pal.highlight);
   }
   else{
    // Follow Through retains its own continuous movement trace.
    ctx.save();drawFadingTrail(ctx,e.x,e.y,e.toX,e.toY,e.ability==='followthrough'?trail:(COLORS[e.owner]||'#a9a7a0'),(1-t)*(1-t)*.7,7);ctx.restore();
   }
 }
 drawDisengageTrails(ctx,battle,cosmetics,standeeActive,animate);
 drawSupportAuras(ctx,battle,animate,cosmetics);
}
import {healingLabel} from './healing-readouts.js?v=2026-12-18-movement-efficiency-6114';
export function drawCombatEffects({battle,ctx,effects,standeeActive,standees,COLORS,appearance=()=>0,cosmetics=()=>null,reducedMotion=false,animate=!reducedMotion}){
 if(!battle)return effects;
 const now=battle.time,units=battle.units||[];
 const at=(x,y,filter)=>eventBody(units,x,y,now,standeeActive,true,filter);
 if(!standeeActive)for(const u of units){
  if(u.hp<=0||!(u.chassis?.mods?.burning||u.chassis?.mods?.chain))continue;
  drawWeaponGlow(ctx,[weaponPoint(u,now,false)],u.chassis.mods,now,animate,.85);
 }
 drawStatuses(ctx,battle,cosmetics,reducedMotion,standeeActive,animate,true);
 drawCastStates(ctx,battle,standeeActive,animate&&!reducedMotion,cosmetics,true,'front');
 drawHookLines(ctx,battle,standeeActive,cosmetics,standees?.weaponPoint);
 effects=effects.filter(e=>now-e.born<e.duration);
 for(const e of effects){
  const t=Math.max(0,Math.min(1,(now-e.born)/e.duration));
  if(e.kind==='defeat')continue;
  if(e.kind==='moduleCue'){
   if(standeeActive&&e.cue==='castUtility'&&e.ability==='phantom'&&e.phase==='release'){
    const u=units.find(v=>v.id===e.sourceId);if(u)standees?.ghost?.(ctx,{...u,x:Math.max(25,Math.min(695,e.toX+(e.x<e.toX?43:-43))),y:e.toY,toX:e.toX,toY:e.toY,r:CHASSIS[u.type]?.radius||11,color:(COLORS[u.owner]||'#a9a7a0'),trailColor:effectPalette('phantom').primary,ability:'phantom'},t,true);
   }
   if(e.cue==='castUtility')drawCastCue(ctx,e,t,battle,standeeActive,true,cosmetics,'front');else drawModuleCue(ctx,e,t,battle,standeeActive,animate,reducedMotion,cosmetics);
  }
  else if(e.kind==='mobility'){
   if(e.ability==='intercept'){
    const source=units.find(u=>u.id===e.id&&u.hp>0),ally=units.find(u=>u.id===e.allyId&&u.hp>0&&u.owner===e.owner);
    if(source&&ally)drawSupportLink(ctx,bodyBounds(source,now,standeeActive,true),bodyBounds(ally,now,standeeActive,true),effectPalette('intercept',cosmetics(source.owner,source.id,'intercept')?.palette),now,source.id,animate&&!reducedMotion,1-t);
   }
   continue;
  }
  else if(e.kind==='attackCommit'){
   // Compact, fading white attack cue; cosmetic only, with no stroke or particles.
   ctx.save();ctx.globalAlpha=(1-t)*.5;ctx.fillStyle='#ffffff';
   ctx.beginPath();
   const area=Math.min(4,Math.max(0,e.area||0)),b=at(e.x,e.y,{id:e.sourceId,owner:e.owner});
   const scale=area&&standeeActive&&e.type!=='ranged'?Math.max(1,b.scale*.75):1;
   const forward=(distance,side=0)=>{
    const angle=e.angle+Math.PI/2;
    return [e.x+Math.cos(e.angle)*distance+Math.cos(angle)*side,
            e.y+Math.sin(e.angle)*distance+Math.sin(angle)*side];
   };
   if(e.type==='bruiser'){
    // Short curved sweep centered on the committed facing direction.
    const half=Math.min(e.arc*Math.PI/360,.48)+area*Math.PI/30;
    const outer=35*scale+area*9,inner=26*scale+area*4;
    ctx.arc(e.x,e.y,outer,e.angle-half,e.angle+half);
    ctx.arc(e.x,e.y,inner,e.angle+half,e.angle-half,true);
    ctx.closePath();
   }else{
    // Small tapered thrust/aim glint extending forward from the fighter.
    const start=(e.type==='rogue'?24:19)*scale;
    const end=(e.type==='rogue'?45:39)*scale+(e.type==='rogue'?area*9:0);
    const width=(e.type==='rogue'?5:3.5)+(e.type==='rogue'?area*3:0);
    const a=forward(start,-width),b=forward(end),c=forward(start,width);
    ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.closePath();
   }
   ctx.fill();ctx.restore();
  }else if(e.kind==='repulsion'){
   ctx.save();ctx.globalAlpha=(1-t)*.55;ctx.strokeStyle=resolvePalette(cosmetics(e.owner,e.sourceId,'repulsion')?.palette,'arcane').primary;ctx.lineWidth=2.5*(1-t)+.5;ctx.beginPath();const b=at(e.x,e.y,{owner:e.owner});ctx.ellipse(b.x,b.y,6+(standeeActive?b.rx*.28*(1-t):0)+49*t,4+(standeeActive?b.ry*.28*(1-t):0)+28*t,0,0,Math.PI*2);softStroke(ctx,resolvePalette(cosmetics(e.owner,e.sourceId,'repulsion')?.palette,'arcane').primary,2.5*(1-t)+.5,(1-t)*.55);ctx.restore();
  }else if(e.kind==='chain'){
   const a=at(e.x,e.y,{enemyOf:e.owner}),b=at(e.toX,e.toY,{enemyOf:e.owner});drawChainArc(ctx,a,b,t,effectPalette('chain',cosmetics(e.owner,e.sourceId,'chain')?.palette));
  }else if(e.kind==='wallImpact'){
   ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle='#f8d991';ctx.lineWidth=1.5;
   ctx.beginPath();
   for(let i=0;i<4;i++){
    const angle=i*Math.PI/2+.35;
    ctx.moveTo(e.x+Math.cos(angle)*2,e.y+Math.sin(angle)*2);
    ctx.lineTo(e.x+Math.cos(angle)*(4+7*t),e.y+Math.sin(angle)*(4+7*t));
   }
   softStroke(ctx,'#f8d991',1.5,1-t);ctx.restore();
  }else if(e.kind==='impact'){
   ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle=(COLORS[e.owner]||'#a9a7a0');
   ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y,3+t*9,0,Math.PI*2);
   softStroke(ctx,(COLORS[e.owner]||'#a9a7a0'),2,1-t);ctx.restore();
  }else if(e.kind==='damage'||e.kind==='heal'){
   const healing=e.kind==='heal';
   ctx.save();ctx.globalAlpha=Math.max(0,1-t);ctx.font='bold 16px system-ui';
   ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#142034';
   const b=at(e.x,e.y,{id:e.targetId,owner:e.owner});const x=b.x+(healing?12:0),y=standeeActive&&b.rx>0?Math.max(8-ARENA_HEADROOM,b.headY-10-t*24):e.y-26-t*26;
   const label=healing?healingLabel(e.value):'-'+(e.dot||e.value<.5?(e.value<.1?e.value.toFixed(2):e.value.toFixed(1)):Math.round(e.value));
   ctx.strokeText(label,x,y);ctx.fillStyle=healing?'#95f2a6':'#fff0d1';
   ctx.fillText(label,x,y);ctx.restore();
  }
 }
 for(const shot of battle.projectiles||[]){
  if(shot.utility==='hook')continue;
  const skin=appearance(shot.source),custom=cosmetics(shot.owner,shot.source?.id,'projectile'),orb=projectileStyle(skin,custom?.projectile)==='orb';
  const pal=resolvePalette(custom?.palette,orb?'arcane':'ivory'),team=(COLORS[shot.owner]||'#a9a7a0')||pal.primary;
  const pos=projectilePoint(shot,standeeActive,skin,true,standees?.projectileSocket);
  drawWeaponGlow(ctx,[pos],shot.source?.chassis?.mods,now,animate,orb?.90:.75);
  ctx.save();ctx.translate(pos.x,pos.y);ctx.rotate(Math.atan2(shot.vy,shot.vx));
  if(orb){
   ctx.globalAlpha=.32;ctx.fillStyle=pal.primary;ctx.beginPath();ctx.ellipse(-5,0,11,5,0,0,Math.PI*2);ctx.fill();
   ctx.globalAlpha=1;ctx.fillStyle=pal.primary;ctx.strokeStyle=team;ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(0,0,4.5,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.fillStyle=pal.highlight;ctx.beginPath();ctx.arc(1,-1,2,0,Math.PI*2);ctx.fill();
  }else{
   ctx.globalAlpha=.45;ctx.strokeStyle=pal.primary;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-4,0);ctx.stroke();
   ctx.globalAlpha=1;ctx.strokeStyle='#272326';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(3,0);ctx.stroke();
   ctx.strokeStyle=pal.highlight;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(3,0);ctx.stroke();
   ctx.fillStyle=team;ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(-12,-3);ctx.lineTo(-11,0);ctx.lineTo(-12,3);ctx.closePath();ctx.fill();
   ctx.fillStyle=pal.highlight;ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(0,-2.8);ctx.lineTo(0,2.8);ctx.closePath();ctx.fill();
  }
  ctx.restore();
 }
 return effects;
}
