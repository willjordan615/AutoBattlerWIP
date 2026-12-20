// Presentation-only bounded interpolation. Never modify the authoritative
// tick, hit points, collision geometry, events, RNG or projectile lifetime.
const clamp=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
function projectileSpan(previous,battle){
 const span=(battle.time-previous.time)*30;
 return span>1.5?Math.min(3,span):1;
}
function positions(items,projectiles=false){
 const rows=new Map();
 for(const u of items||[])rows.set(u.id,{x:u.x,y:u.y,hp:u.hp,facing:u.facing,vx:u.vx,vy:u.vy,distanceTraveled:u.distanceTraveled,attackPhase:u.attack?.phase,attackElapsed:u.attack?.elapsed,motionBlend:u.motionBlend,gaitPhase:u.gaitPhase,motionInertia:u.motionInertia,visualRecoil:u.visualRecoil,projectiles});
 return rows;
}
export function motionSnapshot(battle){
 return battle?{time:battle.time,tick:battle.tick,units:positions(battle.units),shots:positions(battle.projectiles,true)}:null;
}
function sample(from,to,base,t,shot=false,span=1){
 if(!from||!to||!Number.isFinite(from.x)||!Number.isFinite(to.x))return base;
 if(!shot&&(!(from.hp>0)||!(to.hp>0)))return base;
 // Do not smear sudden displacements or interpolate through a projectile turn.
 if(Math.hypot(to.x-from.x,to.y-from.y)>(shot?48:24)*span)return base;
 if(shot&&(from.vx!==to.vx||from.vy!==to.vy))return base;
 const p={...base,x:lerp(from.x,to.x,t),y:lerp(from.y,to.y,t)};
 if(!shot)for(const key of ['motionBlend','gaitPhase','motionInertia','visualRecoil'])if(Number.isFinite(from[key])&&Number.isFinite(to[key]))p[key]=lerp(from[key],to[key],t);
 if(!shot){const ap=from.attackPhase??from.attack?.phase,bp=to.attackPhase??to.attack?.phase,ae=from.attackElapsed??from.attack?.elapsed,be=to.attackElapsed??to.attack?.elapsed;if(ap===bp&&Number.isFinite(ae)&&Number.isFinite(be)&&be>=ae)p.poseElapsed=lerp(ae,be,t);}
 if(!shot&&Number.isFinite(from.facing)&&Number.isFinite(to.facing))p.facing=angle(from.facing,to.facing,t);
 if(shot&&Number.isFinite(from.distanceTraveled)&&Number.isFinite(to.distanceTraveled))p.distanceTraveled=lerp(from.distanceTraveled,to.distanceTraveled,t);
 return p;
}
export function liveRenderBattle(previous,battle,alpha=1){
 if(!previous||!battle||battle.tick!==previous.tick+1||!Number.isFinite(alpha)||alpha>=1)return battle;
 const t=clamp(alpha);
 const poseTime=lerp(previous.time,battle.time,t);
 // Projectile sweeps scale with the actual interval; keep actor teleport
 // rejection unchanged even when the experimental simulation runs at 10 Hz.
 const shotSpan=projectileSpan(previous,battle);
 return {...battle,units:(battle.units||[]).map(u=>{const p=sample(previous.units.get(u.id),u,u,t);return p===u?{...u,poseTime}:Object.assign(p,{poseTime});}),
  projectiles:(battle.projectiles||[]).map(p=>sample(previous.shots.get(p.id),p,p,t,true,shotSpan))};
}
export function replayRenderBattle(before,after,time){
 if(!before||!after||time<=before.time||after.time<=before.time)return before;
 if(time>=after.time)return after;
 const t=clamp((time-before.time)/(after.time-before.time)),span=Math.max(1,after.tick-before.tick);
 const units=new Map((after.units||[]).map(u=>[u.id,u])),shots=new Map((after.projectiles||[]).map(p=>[p.id,p]));
 // Use the earlier frame's discrete state, so a future hit or defeat cannot appear early.
 return {...before,time,units:(before.units||[]).map(u=>{const p=sample(u,units.get(u.id),u,t,false,span);return p===u?{...u,poseTime:time}:Object.assign(p,{poseTime:time});}),
  projectiles:(before.projectiles||[]).map(p=>sample(p,shots.get(p.id),p,t,true,span))};
}

// Distant token presentation uses only positions and discrete visible state.
// Never run the full paperdoll interpolation or clone entire unit records.
export function tokenMotionSnapshot(battle){
 return {tick:battle.tick,time:battle.time,units:new Map((battle.units||[]).map(u=>[u.id,{x:u.x,y:u.y,hp:u.hp}])),shots:positions(battle.projectiles,true)};
}
export function tokenRenderBattle(previous,battle,alpha=1,discovered=null){
 const interpolate=previous&&battle.tick===previous.tick+1&&Number.isFinite(alpha)&&alpha<1,t=clamp(alpha);
 const shotSpan=interpolate?projectileSpan(previous,battle):1;
 const units=(battle.units||[]).map(u=>{
  const from=interpolate?previous.units.get(u.id):null;
  const can=from&&from.hp>0&&u.hp>0&&Math.hypot(u.x-from.x,u.y-from.y)<=24;
  return {id:u.id,owner:u.owner,hp:u.hp,x:can?lerp(from.x,u.x,t):u.x,y:can?lerp(from.y,u.y,t):u.y,attack:u.attack,cast:u.cast,
   actorOpacity:discovered?u.owner===1&&!discovered.has(u.id)?.45:1:u.actorOpacity??u.menuOpacity??1,
   assistedRoute:u.assistedRoute,terrainGoal:u.terrainGoal,navigation:u.navigation};
 });
 return {...battle,units,projectiles:interpolate?(battle.projectiles||[]).map(p=>sample(previous.shots.get(p.id),p,p,t,true,shotSpan)):battle.projectiles};
}
