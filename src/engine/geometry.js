import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Engine subsystem: geometry. See AGENTS.md for ownership and test routes.
import {ARENAS,radiusOf,PROJECTILE_RADIUS} from './config.js?v=engine-360-r16';

import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {createCompiledTerrain} from './compiled-terrain.js?v=engine-360-r16';

// Explicit per-arena diagnostic opt-in; the production engine remains the oracle.
let compiledTerrains=null,compiledCount=0;
export function attachCompiledTerrain(arena){
 const backend=createCompiledTerrain(arena);
 if(!backend)return null;
 compiledTerrains??=new WeakMap();
 if(!compiledTerrains.has(arena))compiledCount++;
 compiledTerrains.set(arena,backend);
 clearLine=compiledClearLine;movementLine=compiledMovementLine;projectileLine=compiledProjectileLine;
 return {packedBytes:backend.packedBytes,detach(){
  if(compiledTerrains?.get(arena)!==backend)return;
  compiledTerrains.delete(arena);if(!--compiledCount){
   compiledTerrains=null;clearLine=referenceClearLine;movementLine=referenceMovementLine;projectileLine=referenceProjectileLine;
  }
 }};
}

export function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
// Game-token rear sector: 70 degrees centered opposite facing.
export function inRearSector(target,dx,dy){
 if(!Number.isFinite(target.facing)||Math.hypot(dx,dy)<1e-8)return false;
 const delta=Math.atan2(Math.sin(Math.atan2(dy,dx)-target.facing-Math.PI),Math.cos(Math.atan2(dy,dx)-target.facing-Math.PI));
 return Math.abs(delta)<=35*Math.PI/180+1e-9;
}
export function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
export function rectHit(x,y,r,o){return Math.hypot(x-clamp(x,o.x,o.x+o.w),y-clamp(y,o.y,o.y+o.h))<r}
export function bound(u,arena=ARENAS[0]){const r=radiusOf(u)+3;u.x=clamp(u.x,20+r,arenaRight(arena)-r);u.y=clamp(u.y,20+r,arenaBottom(arena)-r);for(const o of terrainLayer(arena,'movement')){if(!rectHit(u.x,u.y,r,o))continue;const cx=clamp(u.x,o.x,o.x+o.w),cy=clamp(u.y,o.y,o.y+o.h);let dx=u.x-cx,dy=u.y-cy,d=Math.hypot(dx,dy);if(d<.0001){const sides=[{v:Math.abs(u.x-o.x),x:o.x-r,y:u.y},{v:Math.abs(u.x-(o.x+o.w)),x:o.x+o.w+r,y:u.y},{v:Math.abs(u.y-o.y),x:u.x,y:o.y-r},{v:Math.abs(u.y-(o.y+o.h)),x:u.x,y:o.y+o.h+r}].sort((a,b)=>a.v-b.v);u.x=sides[0].x;u.y=sides[0].y}else{u.x=cx+dx/d*(r+.01);u.y=cy+dy/d*(r+.01)}u.x=clamp(u.x,20+r,arenaRight(arena)-r);u.y=clamp(u.y,20+r,arenaBottom(arena)-r)}}
export function segmentRect(a,b,o,pad=0){
 if(o.shape==='circle')return segmentCircleHit(a,b,{x:o.x+o.w/2,y:o.y+o.h/2},Math.max(0,o.w/2+pad))!==null;
 const dx=b.x-a.x,dy=b.y-a.y;let lo=0,hi=1,t;
 // Reject clearly disjoint bounding boxes before performing divisions.
 // Retain the old clipping path at the epsilon boundary.
 if(Math.max(a.x,b.x)<o.x-pad-1e-9||Math.min(a.x,b.x)>o.x+o.w+pad+1e-9||
    Math.max(a.y,b.y)<o.y-pad-1e-9||Math.min(a.y,b.y)>o.y+o.h+pad+1e-9)return false;
 // Same four clipping operations, in the same order, without a temporary
 // nested array or iterator for every tested terrain segment.
 let q=a.x-(o.x-pad),p=-dx;
 if(Math.abs(p)<1e-9){if(q<0)return false;}else{t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}
 q=o.x+o.w+pad-a.x;p=dx;
 if(Math.abs(p)<1e-9){if(q<0)return false;}else{t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}
 q=a.y-(o.y-pad);p=-dy;
 if(Math.abs(p)<1e-9){if(q<0)return false;}else{t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}
 q=o.y+o.h+pad-a.y;p=dy;
 if(Math.abs(p)<1e-9){if(q<0)return false;}else{t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}
 return true;
}
// The unselected production path keeps its original implementation. Switch
// only when an explicitly attached immutable arena exists in this worker.
function referenceClearLine(a,b,arena=ARENAS[0],pad=0){return !terrainLayer(arena,'sight').some(o=>segmentRect(a,b,o,pad))}
function referenceMovementLine(a,b,arena=ARENAS[0],pad=0){return !terrainLayer(arena,'voluntary').some(o=>segmentRect(a,b,o,pad));}
function referenceProjectileLine(a,b,arena=ARENAS[0],pad=0){return !terrainLayer(arena,'projectiles').some(o=>segmentRect(a,b,o,pad));}
function compiledLine(a,b,arena,key,pad){
 const result=compiledTerrains?.get(arena)?.line(a,b,key,pad);
 return result??!terrainLayer(arena,key).some(o=>segmentRect(a,b,o,pad));
}
function compiledClearLine(a,b,arena=ARENAS[0],pad=0){return compiledLine(a,b,arena,'sight',pad);}
function compiledMovementLine(a,b,arena=ARENAS[0],pad=0){return compiledLine(a,b,arena,'voluntary',pad);}
function compiledProjectileLine(a,b,arena=ARENAS[0],pad=0){return compiledLine(a,b,arena,'projectiles',pad);}
// Separate voluntary travel, sight, and projectile collision; a low
// barrier may be physically impassable without blocking attacks.
export let clearLine=referenceClearLine,movementLine=referenceMovementLine,projectileLine=referenceProjectileLine;
// Clearance agrees with the actual game projectile collision radius.
export function attackLine(a,b,arena,st,extra=0){
 const pad=st.delivery==='projectile'?PROJECTILE_RADIUS+Math.max(0,st.area||0)*3+extra:0;
 return clearLine(a,b,arena,pad)&&(!arena.terrain?.length||st.delivery!=='projectile'||projectileLine(a,b,arena,pad));
}
export function nearBodyBlocker(state,u,target){
 const d=distance(u,target);if(d<1e-8)return false;
 const dx=(target.x-u.x)/d,dy=(target.y-u.y)/d;
 return state.units.some(a=>{
  if(a===u||a===target||a.hp<=0)return false;
  const r=radiusOf(u)+radiusOf(a)+5,ax=a.x-u.x,ay=a.y-u.y,along=ax*dx+ay*dy;
  return along>0&&along<d&&Math.hypot(ax,ay)<=r+18&&Math.abs(ax*dy-ay*dx)<r;
 });
}
export function terrainRecoveryActive(state,u,target){
 const r=u.terrainRecovery;
 return !!(r&&r.targetId===target.id&&r.until>state.time&&distance(u,r)<20);
}
export function segmentCircleHit(a,b,center,radius){
 const dx=b.x-a.x,dy=b.y-a.y,fx=a.x-center.x,fy=a.y-center.y;
 const aa=dx*dx+dy*dy,cc=fx*fx+fy*fy-radius*radius;
 if(cc<=0)return 0;
 if(aa<1e-12)return null;
 const bb=2*(fx*dx+fy*dy),disc=bb*bb-4*aa*cc;
 if(disc<0)return null;
 const t=(-bb-Math.sqrt(disc))/(2*aa);
 return t>=0&&t<=1?t:null;
}
export function segmentBoxHit(a,b,o,pad=0){
 const dx=b.x-a.x,dy=b.y-a.y;
 let near=0,far=1;
 for(const [start,velocity,lo,hi] of [
  [a.x,dx,o.x-pad,o.x+o.w+pad],[a.y,dy,o.y-pad,o.y+o.h+pad]
 ]){
  if(Math.abs(velocity)<1e-9){if(start<lo||start>hi)return null;continue}
  const t1=(lo-start)/velocity,t2=(hi-start)/velocity;
  near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2));
  if(near>far)return null;
 }
 return near>=0&&near<=1?near:null;
}
