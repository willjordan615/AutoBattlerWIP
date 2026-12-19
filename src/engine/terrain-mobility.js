// Game-only terrain traversal policy. A protected burst is not a wall pass,
// a safe landing in lethal terrain, or ordinary attack invulnerability.
import {radiusOf} from './config.js?v=engine-360-r16';
import {distance,rectHit,movementLine} from './geometry.js?v=engine-360-r16';
import {terrainLayer,runtimeTerrainLayers,terrainContains,terrainActive,terrainInterval} from './terrain.js?v=engine-360-r16';
import {physicalLineClear} from './navigation.js?v=engine-360-r16';
export const TERRAIN_MOBILITY=Object.freeze({
 dash:Object.freeze({transit:true,groundProtection:.13}),
 backstep:Object.freeze({transit:true,groundProtection:.13}),
 dodge:Object.freeze({transit:true,groundProtection:.13}),
 followthrough:Object.freeze({ignoreSlow:true})
});
export function terrainUtilityClear(state,u,p,key){
 const arena=state.arena,r=radiusOf(u)+3;
 if(!arena.terrain?.length||!TERRAIN_MOBILITY[key]?.transit)
  return movementLine(u,p,arena,r)&&!terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o));
 if(!physicalLineClear(u,p,arena,r))return false;
 // Always require a nonlethal landing, even for a currently inactive pit.
 return !terrainLayer(arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o));
}
export function recordTerrainTransit(state,u,from,key){
 const policy=TERRAIN_MOBILITY[key];
 if(!policy?.transit)return;
 // Hazardous module patches exist on legacy arenas too.
 u.groundProtectedUntil=state.time+policy.groundProtection;
 if(!state.arena.terrain?.length)return;
 if(u.terrainTransitTick!==state.tick){u.terrainTransitTick=state.tick;u.terrainTransits=[]}
 u.terrainTransits.push({from:{x:from.x,y:from.y},to:{x:u.x,y:u.y}});
}
// Only the exact executed burst segment is exempt. Later forced movement
// or ordinary walking in the same tick still interacts with lethal terrain.
export function unprotectedTerrainSegments(state,u,before){
 const transits=u.terrainTransitTick===state.tick?u.terrainTransits||[]:[];
 let start=before;const segments=[];
 for(const t of transits){segments.push([start,t.from]);start=t.to}
 segments.push([start,{x:u.x,y:u.y}]);
 if(transits.length)u.terrainTransits=[];
 return segments;
}
export function groundProtected(state,u){return (u.groundProtectedUntil||0)>state.time}
export function wakeSafe(state,u,p=u,time=state.time){
 if(u.chassis?.passives?.includes('wake'))return true;
 return (state.zones||[]).some(z=>z.slow&&z.owner===u.owner&&z.until>time&&distance(p,z)<=z.radius);
}
// Exact boundary test after cheap axis rejection. Used for live and
// future queries so radius, ownership and patch expiry agree.
export function patchDamage(z,owner,p,r,time){
 if(z.slow||z.owner===owner||!(z.until>time))return 0;
 const reach=z.radius+r;
 if(Math.abs(p.x-z.x)>reach||Math.abs(p.y-z.y)>reach)return 0;
 return distance(p,z)<reach?z.dps:0;
}
export function groundDanger(state,u,p=u,horizon=.5){
 const safe=wakeSafe(state,u,p),regions=runtimeTerrainLayers(state.arena)?.regions;
 let seen,result=0;
 // Preserve active-first ordering and the original region deduplication.
 if(regions)for(let pass=0;pass<2;pass++)for(const o of regions){
  if(!(o.lethal||o.damagePerSecond)||!terrainContains(p,o))continue;
  const now=terrainActive(o,state.time);
  if(pass===0?!now:now||!terrainActive(o,state.time+horizon))continue;
  const k=[o.x,o.y,o.w,o.h,o.damagePerSecond,o.lethal].join(',');
  if(seen?.has(k))continue;
  (seen??=new Set()).add(k);
  result+=o.lethal?u.hp+1:safe?0:o.damagePerSecond*horizon;
 }
 if(!safe&&state.zones?.length){
  const r=radiusOf(u);
  for(const z of state.zones)result+=patchDamage(z,u.owner,p,r,state.time)*horizon;
 }
 return result;
}
export function terrainTransitBenefit(state,u,p,key){
 if(!TERRAIN_MOBILITY[key]?.transit)return 0;
 const end=groundDanger(state,u,p,.5);
 const start=groundDanger(state,u,u,.5);
 if(end>Math.max(1,start*.5))return 0;
 let crossing=0;
 for(const o of runtimeTerrainLayers(state.arena)?.regions||[]){
  if(!terrainInterval(u,p,o))continue;
  if(o.lethal)crossing+=2.2;
  else if(!u.chassis.passives.includes('wake')&&terrainActive(o,state.time))crossing+=Math.min(1,o.damagePerSecond/24);
 }
 return Math.min(3,crossing+Math.max(0,start-end)/Math.max(5,u.hp)*4);
}
export function unimpededTerrainSpeed(u,speed){
 return speed/Math.max(.001,Math.min(1,u.terrainSpeed??1));
}
