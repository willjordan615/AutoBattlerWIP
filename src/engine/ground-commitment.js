// Retain a verified destination, never a cached damage or collision result.
import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {physicalLineClear} from './navigation.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {runtimeTerrainLayers,terrainContains} from './terrain.js?v=engine-360-r16';
import {forecastWalk} from './terrain-route.js?v=engine-360-r16';
import {usable} from './objective-policy.js?v=engine-360-r16';

// A live attacker can put the same patch under us again. Don't surrender
// attack access just to trade one patch for another. Count overlapping
// patches through expiry; static ground and different spells stay independent.
export function tradeThroughPatch(state,u,target,st){
 // A ready attack can be lost to retreat. During cooldown use the time
 // to move toward a safe firing position, retaining that choice en route.
 if(u.cd>0||!usable(state,u,target,st))return false;
 let damage=0,renewable=false;
 for(const z of state.zones||[]){
  if(z.slow||z.owner===u.owner||z.until<=state.time||distance(u,z)>=z.radius+radiusOf(u))continue;
  const e=z.source;
  if(z.spellKey||!e?.chassis?.mods?.hazardous)return false;
  damage+=z.dps*(z.until-state.time);
  if(e.hp>0&&e.focus===u.id&&!(e.stasisUntil>state.time)&&usable(state,e,u,stats(e))&&
     Math.max(e.cd||0,(e.effectActivations?.hazardous?.until||0)-state.time)<z.until-state.time)renewable=true;
 }
 if(!renewable||!(damage<u.hp))return false;
 return !(runtimeTerrainLayers(state.arena)?.regions||[]).some(o=>(o.lethal||o.damagePerSecond)&&terrainContains(u,o));
}

function advancing(state,u,plan,p){
 const gap=distance(u,p);
 if(gap<=2)return false;
 const check=plan.progressCheck;
 if(check&&distance(check,p)<2){
  if(state.time-check.time<.2)return true;
  if(gap>=check.gap-.2)return false;
 }
 plan.progressCheck={x:p.x,y:p.y,time:state.time,gap};
 return true;
}

// A pursuing fighter stops at attack range, not at the enemy's center.
// Only infer transit from an existing route or actual forward movement.
function crossingPath(u,plan,target,st){
 const nav=u.navigation;
 if(plan.kind==='engage'){
  if(!target)return null;
  if(nav?.targetId===target.id&&nav.path?.length)return nav.path;
  const dx=target.x-u.x,dy=target.y-u.y,d=distance(u,target);
  if(d<=st.range+2||!u.move||!(dx*u.move.x+dy*u.move.y>0))return null;
  return [{x:target.x-dx*st.range/d,y:target.y-dy*st.range/d}];
 }
 if(plan.kind==='escape'||plan.kind==='recover'){
  const route=u.terrainGoal;
  return route?.point&&plan.point&&distance(route.point,plan.point)<5?route.path:null;
 }
 if(!['travel','hazard-position','recuperate','rejoin','benefit-position','wake-follow'].includes(plan.kind)||!plan.point)return null;
 return nav?.travelGoal&&distance(nav.travelGoal,plan.point)<1&&nav.path?.length?nav.path:[plan.point];
}
export function keepGroundRoute(state,u,plan,target,st,harm){
 const leaving=plan.kind==='hazard-position'||plan.kind==='escape';
 if(!leaving&&harm<1)return false;
 if(!leaving&&usable(state,u,target,st))return false;
 if(leaving&&harm<1){
  // Outside the patch, resume ordinary combat once access returns or
  // the destination no longer has the intended attack.
  if(!target||usable(state,u,target,st)||groundDanger(state,u,target,1)<1||
     distance(plan.point,target)>st.range||!attackLine(plan.point,target,state.arena,st))return false;
 }
 const path=crossingPath(u,plan,target,st);
 if(!path?.length)return false;
 const end=path.at(-1),next=path[0];
 if(groundDanger(state,u,end,1.2)>0||!advancing(state,u,plan,next)||
    !physicalLineClear(u,next,state.arena,radiusOf(u)+3,true))return false;
 const f=forecastWalk(state,u,path);
 return Number.isFinite(f.seconds)&&f.damage<u.hp;
}
