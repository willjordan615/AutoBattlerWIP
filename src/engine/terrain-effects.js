// Shared ground effects. Geometry is independent from ground activation.
import {runtimeTerrainLayers,terrainAt,terrainActive,terrainInterval,terrainContains} from './terrain.js?v=engine-360-r16';
import {groundProtected,wakeSafe,unprotectedTerrainSegments} from './terrain-mobility.js?v=engine-360-r16';
import {hexDamageMultiplier} from './cast-definitions.js?v=engine-360-r16';
import {resolveResistance} from './stats.js?v=engine-360-r16';

export function prepareTerrainStep(state){
 if(!state.arena.terrain?.length)return null;
 const origins=new Map();
 for(const u of state.units){
  if(u.hp<=0)continue;
  origins.set(u.id,{x:u.x,y:u.y});
  u.terrainSpeed=terrainAt(state.arena,u,state.time).reduce((speed,o)=>{
   const m=o.speedMultiplier;
   return speed*(m<1?1-(1-m)*(1-resolveResistance(u)):m);
  },1);
 }
 return origins;
}
const inside=terrainContains;
function damage(state,u,value,ability){
 if(u.stasisUntil>state.time)return;
 const applied=Math.min(u.hp,value*hexDamageMultiplier(state,u));
 if(!(applied>0))return;
 u.hp=Math.max(0,u.hp-applied);
 if(u.combatStats)u.combatStats.damageTaken+=applied;
 state.visualEvents?.push({kind:'dotDamage',ability,targetId:u.id,owner:u.owner,x:u.x,y:u.y,value:applied});
}
// Check the actual swept displacement at the simulation's movement/impact
// checkpoints. Voluntary movement avoids pits, but forced movement can enter.
export function checkLethalTerrain(state,origins){
 if(!origins)return;
 const pits=runtimeTerrainLayers(state.arena)?.regions.filter(o=>o.lethal&&terrainActive(o,state.time))||[];
 for(const u of state.units){
  if(u.hp<=0)continue;
  const before=origins.get(u.id)||u;
  const segments=unprotectedTerrainSegments(state,u,before);
  if(pits.some(o=>segments.some(([a,b])=>inside(a,o)||inside(b,o)||terrainInterval(a,b,o))))damage(state,u,u.hp,'terrain-lethal');
  origins.set(u.id,{x:u.x,y:u.y});
 }
}
export function applyTerrainEffects(state,dt,origins){
 if(!origins)return;
 checkLethalTerrain(state,origins);
 for(const u of state.units){
  if(u.hp<=0)continue;
  const zones=terrainAt(state.arena,u,state.time);
  const d=zones.reduce((v,o)=>v+o.damagePerSecond,0)*dt;
  if(!groundProtected(state,u)&&!wakeSafe(state,u))damage(state,u,d,'terrain-damage');
  if(u.hp<=0)continue;
  const h=Math.min(u.maxHp-u.hp,zones.reduce((v,o)=>v+o.healingPerSecond,0)*dt);
  if(h>0){
   u.hp+=h;
   if(u.combatStats)u.combatStats.healing=(u.combatStats.healing||0)+h;
   state.visualEvents?.push({kind:'heal',ability:'terrain',targetId:u.id,owner:u.owner,x:u.x,y:u.y,value:h});
  }
 }
}
// Smooth near-boundary utility gives local movement a direction to leave a
// harmful region or approach a useful one. Benefits depend on missing HP;
// hazards are more costly to injured fighters. No negative path edge costs.
function influence(p,o){
 if(o.shape==='circle'){const d=Math.hypot(p.x-o.x-o.w/2,p.y-o.y-o.h/2)-o.w/2;return d>0?Math.max(0,.5-d/80):.5+Math.min(.5,-d/50);}
 const dx=Math.max(o.x-p.x,0,p.x-o.x-o.w),dy=Math.max(o.y-p.y,0,p.y-o.y-o.h);
 if(dx||dy)return Math.max(0,.5-Math.hypot(dx,dy)/80);
 return .5+Math.min(.5,Math.min(p.x-o.x,o.x+o.w-p.x,p.y-o.y,o.y+o.h-p.y)/50);
}
export function terrainPositionValue(state,u,p){
 if(!state.arena.terrain?.length)return 0;
 const regions=runtimeTerrainLayers(state.arena).regions;
 let value=0;
 const missing=Math.max(0,1-u.hp/Math.max(1,u.maxHp));
 for(const o of regions){
  if(!terrainActive(o,state.time)&&!terrainActive(o,state.time+.5))continue;
  if(o.blocksMovement)continue;
  const f=influence(p,o);
  if(!f)continue;
  value+=f*(o.healingPerSecond/8*missing*3+o.interest*.15-(wakeSafe(state,u,p)?0:o.damagePerSecond/12*(1+missing*2))-Number(o.lethal)*8);
 }
 return value;
}
