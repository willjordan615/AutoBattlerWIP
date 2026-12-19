import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
import {ATTACK_TIMING,attackTimeScale} from './config.js?v=engine-360-r16';
import {movementLine,clearLine,distance,clamp,attackLine,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {actorClearance,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {localTargetEnemies} from './target-neighborhood.js?v=engine-360-r16';
import {actionEnemyCandidates,actionRankBounds,actionAllOther} from './action-movement-index.js?v=engine-360-r16';
import {outsideEnvelope} from './encirclement.js?v=engine-360-r16';
import {encirclementContext,encirclementRisk} from './positioning.js?v=engine-360-r16';
import {stats as statsForExposure} from './stats.js?v=engine-360-r16';
import {engagementAccess,exposedAt} from './targeting.js?v=engine-360-r16';

// Baseline fighters may wait for a demonstrably approaching opponent. Drafted
// tactics additionally express their own hold, regroup and withdrawal priorities.
const BASELINE_MANEUVER=Object.freeze({hold:true,approachOnly:true});
export const maneuverProfile=(state,u)=>u.chassis.tacticsProfile||(state.baselineTactics===false?null:BASELINE_MANEUVER);
// Local decision layer; no movement or attack capability is granted.
// It never grants movement, damage, invulnerability or cooldown bonuses.
export function deliberateManeuver(state,u,target,st,enemies,encirclement=()=>encirclementContext(state,u,enemies)){
 const profile=maneuverProfile(state,u);
 if(!profile||(u.attack&&!(profile.tempo&&u.attack.phase==='recovery'))||u.disengageUntil>state.time||u.followthroughCommit?.until>state.time||
  u.tauntedUntil>state.time||u.ricochetStunUntil>state.time||terrainRecoveryActive(state,u,target))return null;
 const arena=state.arena,r=st.radius+3,d=distance(u,target);
 const ready=u.cd<=.10,access=engagementAccess(state,u,target,st);
 const es=statsForExposure(target);
 // The ordinary approach-only profile cannot hold at these distances or
 // while already attacking. No alternate-target scan or forecast required.
 if(profile.approachOnly&&(access||d>st.range+Math.max(25,es.speed*.55)))return null;
 const otherAccess=localTargetEnemies(state,u,enemies,st.range).some(e=>e!==target&&engagementAccess(state,u,e,st));
 if(profile.approachOnly&&otherAccess)return null;
 const finishing=access&&target.hp<=Math.max(1,st.damage-es.defense);
 const horizon=.55;
 // A live broad-phase bound includes the larger .9s forecast envelope,
 // every possible .55s maneuver endpoint, and each opponent's reach. Only
 // use it in the finite tracked rank domain (where zero pressure is zero).
 const scope=state.maneuverNeighborhood!==false&&Number.isFinite(u.hp)&&Number.isFinite(st.defense)&&Number.isFinite(st.speed)&&
  actionRankBounds(state,u,enemies)?actionEnemyCandidates(state,u,enemies,u,Math.abs(st.speed)*horizon+2,0,'risk'):null;
 const makeFoe=e=>{
  const enemyStats=statsForExposure(e),intent=e.intent||{x:0,y:0};
  const p={x:clamp(e.x+intent.x*enemyStats.speed*horizon,20+enemyStats.radius,arenaRight(state.arena)-enemyStats.radius),
   y:clamp(e.y+intent.y*enemyStats.speed*horizon,20+enemyStats.radius,arenaBottom(state.arena)-enemyStats.radius)};
  const readiness=e.attack?.phase==='windup'?1:clamp(1-Math.max(0,e.cd||0)/Math.max(.2,enemyStats.rate),.2,1);
  const severity=clamp(Math.max(1,enemyStats.damage-st.defense)/Math.max(1,u.hp)*4,.15,2);
  return {e,st:enemyStats,p:movementLine(e,p,arena,enemyStats.radius)?p:e,readiness,severity};
 };
 const foes=(scope??enemies).filter(e=>e.hp>0).map(makeFoe);
 const pressureAt=p=>foes.reduce((sum,f)=>{
  const reach=f.st.range+24,finite=Number.isFinite(reach)&&Number.isFinite(f.readiness)&&Number.isFinite(f.severity);
  if(finite&&outsideEnvelope(p,f.e,reach+1)&&outsideEnvelope(p,f.p,reach+1))return sum;
  const gap=distance(p,f.e),future=distance(p,f.p);
  const exposure=(q,d)=>finite&&d>=reach?0:attackLine(q,p,arena,f.st)?clamp((reach-d)/45,0,1):0;
  return sum+Math.max(exposure(f.e,gap),exposure(f.p,future)*.8)*f.readiness*f.severity;
 },0);
 const context=typeof encirclement==='function'?encirclement():encirclement;
 const pressure=pressureAt(u),risk=encirclementRisk(context,u);
 const targetForecast=foes.find(f=>f.e===target)??(scope&&target.hp>0&&enemies.includes(target)?makeFoe(target):undefined);
 const forecastGap=targetForecast?distance(u,targetForecast.p):d;
 const approaching=!access&&d<=st.range+Math.max(25,es.speed*horizon)&&
  forecastGap<=st.range&&d-forecastGap>=5&&targetForecast&&attackLine(u,targetForecast.p,arena,st);
 // Wait only for a real approaching target, not a hypothetical future fight.
 // If an enemy can already be attacked or exposes us, do not wait for another.
 if(profile.hold&&approaching&&!otherAccess&&!exposedAt(state,u,u,enemies)&&risk<.20&&pressure<.35)
  return {mode:'hold',direction:{x:0,y:0}};
 if(profile.approachOnly)return null;
 if(profile.hold&&access&&d>=st.range*(profile.sentinel?.40:.66)&&pressure<(profile.sentinel?.45:.30)&&risk<.12&&
  (!ready||finishing)&&distance(u,targetForecast?.p||target)<=st.range+8)
  return {mode:'hold',direction:{x:0,y:0}};
 // Short withdrawals are an option only during a cooldown window, unless
 // there is substantial danger. A readily available finishing attack wins.
 if(!profile.retreat||finishing||ready&&otherAccess||u.cd<.32&&pressure<1.5)return null;
 if(pressure<.55&&risk<.32)return null;
 const allies=actionAllOther(state,u,enemies)?[]:state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 const allyGap=p=>allies.length?Math.min(...allies.map(a=>clearLine(a,p,arena)?distance(a,p):300)):0;
 const currentAlly=allyGap(u),base=Math.atan2(target.y-u.y,target.x-u.x);
 let best=null;
 // Use a fixed small set of endpoints and actual terrain clearance; never
 // consume RNG, walk through walls or create a new utility movement.
 const window=Math.min(.55,Math.max(.32,u.cd||0));
 const recovery=u.attack?.phase==='recovery'?Math.min(window,Math.max(0,ATTACK_TIMING[u.type].recovery*attackTimeScale(u)-u.attack.elapsed)):0;
 const length=st.speed*(window-recovery*(1-ATTACK_TIMING[u.type].recoveryMove));
 for(let i=0;i<12;i++){
  const a=base+i*Math.PI/6,dir={x:Math.cos(a),y:Math.sin(a)};
  const p={x:u.x+dir.x*length,y:u.y+dir.y*length};
  if(p.x<20+r||p.x>arenaRight(state.arena)-r||p.y<20+r||p.y>arenaBottom(state.arena)-r||!physicalLineClear(u,p,arena,r,true))continue;
  const threat=pressureAt(p),nextRisk=encirclementRisk(context,p);
  const relief=pressure-threat+1.2*(risk-nextRisk);
  if(relief<(profile.tempo?.38:.25)||nextRisk>risk+.08)continue;
  const gap=distance(p,targetForecast?.p||target);
  const reentry=Math.max(0,gap-st.range)/Math.max(1,st.speed);
  // A temporary loss of attack access is acceptable; abandoning the fight
  // indefinitely is not. Regrouping cannot justify arbitrary flight.
  if(reentry>Math.max(.75,Math.max(0,u.cd)+.25)&&gap>d+12)continue;
  // Tempo variant: do not give up a usable position merely to make a
  // tiny change in exposure. Account for return time and opponent motion.
  if(profile.tempo){
   if(!attackLine(p,targetForecast?.p||target,arena,st))continue;
   const returning=Math.max(0,Math.max(distance(p,target),gap)-st.range)/Math.max(1,st.speed);
   if(window+returning>Math.max(.30,u.cd)+.08&&risk-nextRisk<.30)continue;
   if(access&&u.cd<.25&&gap>st.range)continue;
  }
  const regroup=profile.regroup?clamp((currentAlly-allyGap(p))/70,-.5,.5):0;
  const value=relief+regroup-.45*reentry-.035*actorClearance(state,u,p,.3);
  if(value>.18&&(!best||value>best.value))best={mode:'retreat',direction:dir,value};
 }
 return best;
}
