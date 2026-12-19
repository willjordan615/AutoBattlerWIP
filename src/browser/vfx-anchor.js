import {animationFields} from './animation-motion.js?v=2026-12-18-movement-efficiency-6114';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
// Shared cosmetic body anchors. Simulation and ground footprints stay unchanged.
import {CHASSIS,radiusOf} from '../simulation.js?v=engine-360-r16';
import {standeeShieldBounds,artScale,standeeWeaponPoint,armoryLocalSocket} from '../standee-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {sampleArmoryClip} from '../character-motion.js?v=2026-12-18-movement-efficiency-6114';
import {STARTER_OUTFITS} from '../armory-outfit.js?v=2026-12-18-movement-efficiency-6114';
const fallbackFit=appearance=>({...STARTER_OUTFITS.ranged,...([1,3,5].includes(appearance)?{}:{weapon:'bow'})});
// Launch projection is derived from the immutable volley origin, not the moving
// source position. Height remains cosmetic and never changes collision/range.
export function projectilePoint(shot,standee,appearance=0,animate=true,resolveSocket=null){
 const source=shot.source,origin=shot.volley?.origin,direction=shot.volley?.direction;
 if(!standee||source?.type!=='ranged'||!source.chassis||!origin||!Number.isFinite(direction))return {x:shot.x,y:shot.y};
 const scale=artScale(radiusOf(source),origin.y,0,'ranged'),socket=resolveSocket?.(source,animate)||armoryLocalSocket('ranged',sampleArmoryClip(animate?'rangedRecovery':'rangedIdle',0),fallbackFit(appearance));
 const flip=Math.cos(direction)<-.1?-1:1;
 const t=Math.min(1,Math.max(0,(shot.distanceTraveled||0)/65)),blend=t*t*(3-2*t);
 // Ease sideways from the grip/crystal onto the elevated flight path.
 const height=socket.y+(Math.max(socket.y,-36)-socket.y)*blend;
 return {x:shot.x+socket.x*scale*flip*(1-blend),y:Math.max(4-ARENA_HEADROOM,shot.y+height*scale)};
}
export function weaponPoint(u,time,standee=false,appearance=0,animate=true,resolve=null){
 const r=CHASSIS[u.type]&&u.chassis?radiusOf(u):11;
 if(!standee||!CHASSIS[u.type]){
  const a=Number.isFinite(u.facing)?u.facing:0;
  return {x:u.x+Math.cos(a)*r,y:u.y+Math.sin(a)*r,scale:1};
 }
 const piece={id:u.id,type:u.type,appearanceOwner:u.appearanceOwner,bodyModOverride:u.bodyModOverride,menuOutfitOverride:u.menuOutfitOverride,x:u.x,y:u.y,r,facing:u.facing,moving:Math.hypot(u.intent?.x||0,u.intent?.y||0)>.1,attackPhase:u.attack?.phase,attackElapsed:u.attack?.elapsed,...animationFields(u)};
 return resolve?resolve(piece,time,animate):standeeWeaponPoint(piece,time,animate,piece.type==='ranged'?fallbackFit(appearance):STARTER_OUTFITS[piece.type]);
}
export function bodyBounds(u,time,standee=false,animate=true){
 const r=CHASSIS[u.type]&&u.chassis?radiusOf(u):11;
 if(!standee)return {x:u.x,y:u.y,rx:r,ry:r,angle:0,scale:1,headY:u.y-r};
 const b=standeeShieldBounds({id:u.id,type:u.type,x:u.x,y:u.y,r,facing:u.facing,moving:Math.hypot(u.intent?.x||0,u.intent?.y||0)>.1,attackPhase:u.attack?.phase,attackElapsed:u.attack?.elapsed,...animationFields(u)},time,animate);
 return {...b,scale:Math.max(1,Math.min(2.4,b.ry/31)),headY:Math.max(5-ARENA_HEADROOM,b.y-b.ry*.83)};
}
export function bodyPoint(b,horizontal=0,vertical=0){
 const dx=horizontal*b.rx,dy=vertical*b.ry,c=Math.cos(b.angle),s=Math.sin(b.angle);
 return {x:b.x+dx*c-dy*s,y:b.y+dx*s+dy*c};
}
// Legacy events sometimes provide only ground coordinates. Resolve nearby units
// conservatively; retain the event origin even if the unit has since moved.
export function eventBody(units,x,y,time,standee,animate,{id,owner,enemyOf}={}){
 if(!standee)return {x,y,rx:0,ry:0,scale:1,headY:y};
 let u=id===undefined?null:units.find(v=>v.id===id);
 if(!u&&id===undefined){let best=Infinity;for(const v of units){
  if(owner!==undefined&&v.owner!==owner||enemyOf!==undefined&&v.owner===enemyOf)continue;
  const d=Math.hypot(v.x-x,v.y-y),r=CHASSIS[v.type]&&v.chassis?radiusOf(v):11;
  if(d<=r+5&&(d<best||d===best&&v.id<u?.id)){best=d;u=v;}
 }}
 if(!u)return {x,y,rx:0,ry:0,scale:1,headY:y};
 const b=bodyBounds(u,time,true,animate),dx=x-u.x,dy=y-u.y;
 return {...b,x:b.x+dx,y:b.y+dy,headY:Math.max(5-ARENA_HEADROOM,b.headY+dy)};
}
