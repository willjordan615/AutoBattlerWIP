// Live ally-benefit cues. All rendering is cosmetic; never mutate combat state.
import {bodyBounds} from './vfx-anchor.js?v=2026-12-19-coordinated-vfx-6119';
import {effectPalette,softStroke,softFill} from './vfx-particles.js?v=2026-12-19-coordinated-vfx-6119';
import {radiusOf} from '../simulation.js?v=engine-360-r16';
import {createSpatialGrid} from '../engine/spatial-grid.js?v=engine-360-r16';
// Cosmetic only: cache nearby bodies for this render snapshot, never reuse the
// engine's mutable action-phase cache. Bound dense squads as well as distant ones.
const COORDINATION_REACH=220,COORDINATION_LINK_LIMIT=3;
export function supportLinks(battle){
 const now=battle.time,units=(battle.units||[]).filter(u=>u.hp>0),links=[],seen=new Set();
 const byId=new Map(units.map(u=>[u.id,u]));let localGrid=null;
 const add=(kind,source,target,both=false)=>{
  if(!source||!target||source===target||source.owner!==target.owner)return;
  const key=kind+':'+(both?[source.id,target.id].sort((a,b)=>a-b).join(':'):source.id+':'+target.id);
  if(seen.has(key))return;seen.add(key);links.push({kind,source,target});
 };
 for(const target of units){
  if(!target.chassis?.mods?.coordinated&&!(target.rallyUntil>now)&&!(target.shieldUntil>now&&target.shield>0))continue;
  if(target.chassis?.mods?.coordinated){
   localGrid??=createSpatialGrid(units,COORDINATION_REACH);
   const nearest=[];
   for(const i of localGrid.candidates(target,COORDINATION_REACH)){
    const ally=units[i];if(ally===target||ally.owner!==target.owner)continue;
    const d=(ally.x-target.x)**2+(ally.y-target.y)**2;
    if(d>COORDINATION_REACH**2)continue;
    let j=nearest.length;
    while(j>0&&(d<nearest[j-1].d||d===nearest[j-1].d&&ally.id<nearest[j-1].ally.id))j--;
    if(j>=COORDINATION_LINK_LIMIT)continue;
    nearest.splice(j,0,{ally,d});if(nearest.length>COORDINATION_LINK_LIMIT)nearest.pop();
   }
   for(const {ally} of nearest)add('coordinated',ally,target,true);
  }
  if(target.rallyUntil>now)add('rally',byId.get(target.rallySource),target);
  if(target.shieldUntil>now&&target.shield>0)add('aegis',byId.get(target.shieldSource),target);
 }
 return links;
}
export function inspirationAuras(battle){
 const units=(battle.units||[]).filter(u=>u.hp>0),now=battle.time,auras=new Map();
 for(const source of units){
  if(!source.chassis?.passives?.includes('inspiration'))continue;
  for(const ally of units){
   if(ally===source||ally.owner!==source.owner||Math.hypot(ally.x-source.x,ally.y-source.y)>220)continue;
   if(![ally.mobilityCd,ally.reactionCd].some(cds=>Object.values(cds||{}).some(until=>until>now)))continue;
   auras.set(source.id,source);auras.set(ally.id,ally);
  }
 }
 return [...auras.values()];
}
export function drawSupportLink(ctx,a,b,pal,time,id=0,animate=true,alpha=1){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<3||alpha<=0)return;
 const bend=Math.min(16,len*.14),mx=(a.x+b.x)/2,my=(a.y+b.y)/2-bend;
 ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(mx,my,b.x,b.y);
 softStroke(ctx,pal.highlight,2.2,alpha*.82,pal.primary);
 if(animate){
  const t=((time*1.9+(Number(id)||0)*.17)%1+1)%1,q=1-t;
  const x=q*q*a.x+2*q*t*mx+t*t*b.x,y=q*q*a.y+2*q*t*my+t*t*b.y;
  ctx.beginPath();ctx.arc(x,y,2.9,0,Math.PI*2);softFill(ctx,pal.highlight,alpha*.85,4);
 }
 ctx.restore();
}
export function drawInspirationAura(ctx,u,time,animate,pal){
 const r=radiusOf(u),rx=r+9,ry=rx*.58,phase=animate?time*1.6+u.id*.4:0;
 ctx.save();ctx.translate(u.x,u.y+2);ctx.scale(1,.58);
 const g=ctx.createRadialGradient?.(0,0,0,0,0,rx);
 if(g?.addColorStop){
  g.addColorStop(0,pal.primary+'00');g.addColorStop(.53,pal.primary+'10');g.addColorStop(.77,pal.primary+'60');g.addColorStop(.89,pal.highlight+'88');g.addColorStop(1,pal.primary+'00');
  ctx.globalAlpha=.78;ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,rx,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
 // Broken luminous arcs are localized at the feet, not a misleading range circle.
 ctx.save();for(let i=0;i<3;i++){
  const angle=phase+i*Math.PI*2/3;ctx.beginPath();ctx.ellipse(u.x,u.y+2,rx*.85,ry*.85,0,angle,angle+.68);
  softStroke(ctx,pal.highlight,1.8,.75,pal.primary);
 }ctx.restore();
}
export function drawSupportLinks(ctx,battle,standee,animate,cosmetics=()=>null,animateActors=true){
 for(const {kind,source,target} of supportLinks(battle)){
  const a=bodyBounds(source,battle.time,standee,animateActors),b=bodyBounds(target,battle.time,standee,animateActors);
  drawSupportLink(ctx,a,b,effectPalette(kind,cosmetics(source.owner,source.id,kind)?.palette),battle.time,source.id+target.id*.3,animate,.85);
 }
}
export function drawSupportAuras(ctx,battle,animate,cosmetics=()=>null){
 for(const u of inspirationAuras(battle))drawInspirationAura(ctx,u,battle.time,animate,effectPalette('inspiration',cosmetics(u.owner,u.id,'inspiration')?.palette));
}
