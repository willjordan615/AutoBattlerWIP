// Engine subsystem: followthrough. See AGENTS.md for ownership and test routes.
import {unimpededTerrainSpeed} from './terrain-mobility.js?v=engine-360-r16';
import {resolveCollision} from './collision.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {radiusOf,ANCHOR_TRAVERSAL_STABILITY,MAX_TRAVERSAL_STABILITY} from './config.js?v=engine-360-r16';
import {startAttack,advanceAttack,attackWindup} from './combat.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {bound,distance,movementLine,clearLine,rectHit} from './geometry.js?v=engine-360-r16';
import {movementOpportunity} from './movement-opportunity.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';

export function traversalStability(target,now){
 return Math.min(MAX_TRAVERSAL_STABILITY,(target.anchorUntil>now?ANCHOR_TRAVERSAL_STABILITY:0)+(target.steadfastUntil>now?Math.max(0,target.steadfastStrength||0):0));
}
export function traversalRequirement(baseDistance,target,now){return baseDistance*(1+traversalStability(target,now));}
function traversalDenied(state,source,target,base,budget){
 const required=traversalRequirement(base,target,state.time);
 if(budget+1e-6<base||budget+1e-6>=required)return;
 for(const key of ['anchor','steadfast'])if(target[key+'Until']>state.time){
  measure(state,target,key,'traversalsPrevented');
  measure(state,target,key,'extraTraversalBudget',required-base);
 }
 measure(state,source,'followthrough','stabilityDenied');
}

// Destination-based movement. A bounded commitment prefers the opposite side
// at two copies, and never moves through terrain or unrelated units.
function destination(state,u,target,heading,farSide,budget){
 const r=radiusOf(u)+3,gap=radiusOf(u)+radiusOf(target)+5;
 const near=Math.atan2(u.y-target.y,u.x-target.x);
 const angles=farSide?[heading,heading+.45,heading-.45,heading+Math.PI/2,heading-Math.PI/2,near]:[near,near+.65,near-.65,near+1.1,near-1.1];
 let best=null;
 const conditional=u.chassis.utilityExperiment?.followthrough,st=conditional?stats(u):null;
 for(const a of angles){
  const p={x:target.x+Math.cos(a)*gap,y:target.y+Math.sin(a)*gap};
  if(distance(u,p)<2||distance(u,p)>budget+1e-6||p.x<20+r||p.x>700-r||p.y<20+r||p.y>500-r)continue;
  if(!movementLine(u,p,state.arena)||terrainLayer(state.arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o)))continue;
  if(state.units.some(v=>v!==u&&v!==target&&v.hp>0&&distance(p,v)<radiusOf(u)+radiusOf(v)+5))continue;
  if(!conditional)return {angle:a,point:p};
  const travel=distance(u,p)/(budget/.75);
  const bonus=farSide&&u.lastFollowthroughBonusTargetId!==target.id&&!(u.followthroughBonusAt>state.time)&&
   (p.x-target.x)*(u.x-target.x)+(p.y-target.y)*(u.y-target.y)<-gap*distance(u,target)*.5;
  const value=movementOpportunity(state,u,target,st,p,travel,{bonus});
  if(value.benefit<.12||(!bonus&&value.lostTime>.15))continue;
  if(!best||value.benefit>best.value)best={angle:a,point:p,value:value.benefit};
 }
 return best;
}
export function applyFollowthrough(state,hit){
 const u=hit.source,target=hit.target;
 if(hit.followthroughBonus||!u?.chassis?.mods?.followthrough||!target||u.hp<=0||target.hp<=0)return false;
 if(u.followthroughAt>state.time+1e-8||u.followthroughCommit?.until>state.time)return false;
 if(hit.attackId!=null&&u.lastFollowthroughAttackId===hit.attackId)return false;
 const origin=hit.attackOrigin||{x:u.x,y:u.y};
 const heading=hit.attackDirection??Math.atan2(target.y-origin.y,target.x-origin.x);
 const stacks=Math.min(3,Math.max(0,u.chassis.mods.followthrough-1)),speedFactor=1.6+stacks*.45;
 const duration=.75;
 // Prototype the original impulse semantics independently of the legacy
 // destination policy and the conditional-activation experiment.
 if(u.chassis.utilityExperiment?.impulse??!u.chassis.utilityExperiment){
  const dx=Math.cos(heading),dy=Math.sin(heading),budget=unimpededTerrainSpeed(u,stats(u).speed)*speedFactor*duration;
  const gap=radiusOf(u)+radiusOf(target)+5,rx=target.x-u.x,ry=target.y-u.y;
  const along=rx*dx+ry*dy,lateral=Math.abs(rx*dy-ry*dx);
  if(along<=0||lateral>=gap)return false;
  const exit=along+gap,required=traversalRequirement(exit,target,state.time);
  if(lateral<=radiusOf(target))traversalDenied(state,u,target,exit,budget);
  // Phase only the struck token when the available push could clear it.
  // Collision with other tokens and all terrain remains active.
  u.followthroughCommit={impulse:true,x:dx,y:dy,until:state.time+duration,started:state.time,
   attackId:hit.attackId,speedFactor,remaining:budget,targetId:target.id,
   phaseTargetId:budget+1e-6>=required&&lateral<=radiusOf(target)?target.id:null,startX:u.x,startY:u.y,along,exit,
   entered:false,coreCrossed:false,bonusDone:false,entryPoint:null};
  u.followthroughAt=state.time+1;u.lastFollowthroughAttackId=hit.attackId;
  u.navigation=null;u.navProgress=null;
  if(u.chassis.mods.disengage&&u.disengageUntil>state.time){u.disengageUntil=0;u.disengagePlan=null;}
  u.combatStats&&(u.combatStats.followthrough=(u.combatStats.followthrough||0)+1);
  state.visualEvents.push({kind:'reaction',ability:'followthrough',x:u.x,y:u.y,owner:u.owner});
  return true;
 }
 const choice=destination(state,u,target,heading,stacks>0,unimpededTerrainSpeed(u,stats(u).speed)*speedFactor*duration);
 if(!choice)return false;
 const d=distance(u,choice.point);
 const startDistance=distance(u,target);
 const entryX=startDistance>1e-8?(u.x-target.x)/startDistance:0;
 const entryY=startDistance>1e-8?(u.y-target.y)/startDistance:0;
 u.followthroughCommit={x:(choice.point.x-u.x)/d,y:(choice.point.y-u.y)/d,
  until:state.time+duration,started:state.time,attackId:hit.attackId,
  speedFactor,phaseTargetId:stacks>0?target.id:null,targetId:target.id,landingAngle:choice.angle,
  entryX,entryY,startX:u.x,startY:u.y};
 if(u.chassis.mods.disengage&&u.disengageUntil>state.time){
  if(u.chassis.utilityExperiment?.disengage){u.disengageUntil=0;u.disengagePlan=null;}
  else u.disengageUntil=state.time+duration+.5;
 }
 u.followthroughAt=state.time+1;u.lastFollowthroughAttackId=hit.attackId;
 u.navigation=null;u.navProgress=null;
 u.combatStats&&(u.combatStats.followthrough=(u.combatStats.followthrough||0)+1);
 state.visualEvents.push({kind:'reaction',ability:'followthrough',x:u.x,y:u.y,owner:u.owner});
 return true;
}
export function advanceFollowthrough(state,u,dt){
 const c=u.followthroughCommit;
 if(!c||c.until<=state.time-dt||c.arrived)return false;
 const target=state.units.find(v=>v.id===c.targetId&&v.hp>0);
 if(c.impulse){
  const active=Math.min(dt,Math.max(0,c.until-(state.time-dt)));
  const step=Math.min(c.remaining,unimpededTerrainSpeed(u,stats(u).speed)*c.speedFactor*active),r=radiusOf(u)+3;
  const before={x:u.x,y:u.y},next={x:u.x+c.x*step,y:u.y+c.y*step};
  // Recheck the remaining budget before the first overlap: the defender may
  // have moved or been knocked back since the landed attack.
  if(target&&c.phaseTargetId===target.id&&!c.entered){
   const gap=radiusOf(u)+radiusOf(target)+5,rx=target.x-u.x,ry=target.y-u.y;
   const along=rx*c.x+ry*c.y,lateral=Math.abs(rx*c.y-ry*c.x);
   const available=Math.min(c.remaining,unimpededTerrainSpeed(u,stats(u).speed)*c.speedFactor*Math.max(0,c.until-(state.time-dt)));
   const required=traversalRequirement(along+gap,target,state.time);
   if(along<=0||lateral>radiusOf(target)||available+1e-6<required){
    if(along>0&&lateral<=radiusOf(target))traversalDenied(state,u,target,along+gap,available);
    c.phaseTargetId=null;
   }
   else if(distance(u,target)>=gap-1e-6)c.entryPoint=before;
  }
  if(step<=1e-8||!movementLine(u,next,state.arena)||next.x<20+r||next.x>700-r||next.y<20+r||next.y>500-r||terrainLayer(state.arena,'voluntary').some(o=>rectHit(next.x,next.y,r,o))){
   c.until=state.time;return false;
  }
  // Stop at unrelated bodies rather than phase through them. The struck
  // token may be pushed normally when available impulse cannot clear it.
  if(state.units.some(v=>v!==u&&v.id!==c.targetId&&v.hp>0&&distance(next,v)<radiusOf(u)+radiusOf(v)+5&&distance(next,v)<distance(u,v)-1e-6)){
   c.until=state.time;return false;
  }
  u.followthroughStepStart=before;u.x=next.x;u.y=next.y;c.remaining-=step;
  if(c.remaining<=1e-8)c.until=state.time;
  if(state.diagnostics){state.diagnostics.followthroughAttempted=(state.diagnostics.followthroughAttempted||0)+step;state.diagnostics.followthroughMoved=(state.diagnostics.followthroughMoved||0)+distance(before,u);}
  state.visualEvents.push({kind:'mobility',ability:'followthrough',owner:u.owner,x:before.x,y:before.y,toX:u.x,toY:u.y});
  return true;
 }
 if(!target){c.until=state.time-dt;return false;}
 const gap=radiusOf(u)+radiusOf(target)+5,p={x:target.x+Math.cos(c.landingAngle)*gap,y:target.y+Math.sin(c.landingAngle)*gap};
 const d=distance(u,p),active=Math.min(dt,Math.max(0,c.until-(state.time-dt))),step=Math.min(d,unimpededTerrainSpeed(u,stats(u).speed)*c.speedFactor*active);
 if(d<1e-7){c.arrived=true;return false;}
 const before={x:u.x,y:u.y};c.x=(p.x-u.x)/d;c.y=(p.y-u.y)/d;
 u.followthroughStepStart=before;
 const next={x:u.x+c.x*step,y:u.y+c.y*step},r=radiusOf(u)+3;
 if(!movementLine(u,next,state.arena)||next.x<20+r||next.x>700-r||next.y<20+r||next.y>500-r||terrainLayer(state.arena,'voluntary').some(o=>rectHit(next.x,next.y,r,o))){c.until=state.time;return true;}
 u.x=next.x;u.y=next.y;
 if(step>=d-1e-7)c.arrived=true;
 if(state.diagnostics){state.diagnostics.followthroughAttempted=(state.diagnostics.followthroughAttempted||0)+step;state.diagnostics.followthroughMoved=(state.diagnostics.followthroughMoved||0)+distance(before,u);}
 if(distance(before,u)>1e-6)state.visualEvents.push({kind:'mobility',ability:'followthrough',owner:u.owner,x:before.x,y:before.y,toX:u.x,toY:u.y});
 return true;
}
// Called after ordinary collision resolution; no reward for an obstructed move.
export function finishFollowthrough(state,u,attacks){
 const c=u.followthroughCommit;if(!c)return false;
 if(c.impulse){
  const t=state.units.find(v=>v.id===c.targetId&&v.hp>0);
  const gap=t?radiusOf(u)+radiusOf(t)+5:0;
  const traveled=(u.x-c.startX)*c.x+(u.y-c.startY)*c.y;
  const beyond=t?(u.x-t.x)*c.x+(u.y-t.y)*c.y:0;
  const lateral=t?Math.abs((u.x-t.x)*c.y-(u.y-t.y)*c.x):Infinity;
  // A chord or sideways exit is not a completed traversal. The attacker's
  // center must pass through the defender's body, and its whole base must
  // clear the far-side tangent plane, including normal collision spacing.
  let awarded=false;
  if(t&&c.phaseTargetId===t.id&&distance(u,t)<gap-1e-6){
   if(beyond<=0)c.entered=true;
   if(c.entered&&distance(u,t)<=radiusOf(t)+1e-6)c.coreCrossed=true;
  }
  if(t&&c.entered&&distance(u,t)>=gap-1e-6){
   // Normal collision resumes immediately on separation. An early retreat
   // or lateral escape cannot turn into a later traversal reward.
   if(beyond<=0||lateral>=gap||!c.coreCrossed)c.crossingFailed=true;
   c.phaseTargetId=null;
  }
  const cleared=t&&c.entered&&c.coreCrossed&&!c.crossingFailed&&
   traveled+1e-6>=c.exit&&beyond+1e-6>=gap&&distance(u,t)>=gap-1e-6;
  if(cleared)c.crossed=true;
  if(cleared&&!c.bonusDone&&u.hp>0&&distance(u,t)<=stats(u).range&&clearLine(u,t,state.arena)&&!(u.followthroughBonusAt>state.time)){
   const prior=u.attack,cd=u.cd;
   u.attack=null;u.cd=0;
   if(startAttack(state,u,t)){
    u.attack.followthroughBonus=true;advanceAttack(state,u,t,stats(u),attackWindup(u),attacks);
    c.bonusDone=true;
    if(u.combatStats)u.combatStats.followthroughBonus=(u.combatStats.followthroughBonus||0)+1;
    u.followthroughBonusAt=state.time+1;awarded=true;
   }
   u.attack=prior;u.cd=cd;
  }
  if(c.until<=state.time||c.remaining<=1e-8||u.hp<=0){
   const overlap=t&&distance(u,t)<gap-1e-6;
   u.followthroughCommit=null;
   if(overlap){
    // Do not let end-of-commit collision ejection finish an incomplete crossing.
    if(c.entered&&!c.crossed&&c.entryPoint){u.x=c.entryPoint.x;u.y=c.entryPoint.y;bound(u,state.arena);}
    resolveCollision(state);
   }
   // Reassess from the new position: the previous front-line target is
   // not an artificial leash after a successful penetration.
   if(c.crossed){u.focus=null;u.navigation=null;u.navProgress=null;}
  }
  return awarded;
 }
 if(!c.arrived&&c.until>state.time)return false;
 const t=state.units.find(v=>v.id===c.targetId&&v.hp>0);
 const adjacent=t&&Math.abs(distance(u,t)-(radiusOf(u)+radiusOf(t)+5))<=3&&clearLine(u,t,state.arena);
 if(u.chassis.mods.disengage&&u.disengageUntil>state.time)u.disengageUntil=state.time+.5;
 u.followthroughCommit=null;
 // The destination must be on the opposite side of the original relative bearing.
 // Sideways or near-side arrival, even if valid, does not qualify.
 const gap=t?radiusOf(u)+radiusOf(t)+5:0;
 const farSide=t&&(u.x-t.x)*c.entryX+(u.y-t.y)*c.entryY < -gap*.5;
 const traversed=-(u.x-c.startX)*c.entryX-(u.y-c.startY)*c.entryY>=gap*.5;
 if(!adjacent||!c.arrived||!farSide||!traversed||u.hp<=0||
    u.lastFollowthroughBonusTargetId===t.id||u.followthroughBonusAt>state.time+1e-8)return false;
 const prior=u.attack,cd=u.cd;
 u.attack=null;u.cd=0;
 if(startAttack(state,u,t)){u.attack.followthroughBonus=true;advanceAttack(state,u,t,stats(u),attackWindup(u),attacks);}
 u.attack=prior;u.cd=cd;u.followthroughBonusAt=state.time+1;
 u.lastFollowthroughBonusTargetId=t.id;
 if(u.combatStats)u.combatStats.followthroughBonus=(u.combatStats.followthroughBonus||0)+1;
 return true;
}

// One destination per committed attack. Depth is projected along the attack's
// original direction; tie-breaking is stable and independent of processing order.
export function followthroughDepth(hit){
 const origin=hit.attackOrigin||{x:hit.source.x,y:hit.source.y};
 const direction=hit.attackDirection??Math.atan2(hit.target.y-origin.y,hit.target.x-origin.x);
 return (hit.target.x-origin.x)*Math.cos(direction)+(hit.target.y-origin.y)*Math.sin(direction);
}
export function resolveFollowthroughImpacts(state,attacks){
 const pending=state.followthroughPending||(state.followthroughPending=new Map());
 const immediate=new Map();
 for(const hit of attacks){
  if(hit.abilityKey||hit.followthroughBonus||hit.secondary||hit.indirect||hit.damage<=0||!hit.source?.chassis?.mods?.followthrough)continue;
  const key=hit.attackId??-1-hit.source.id;
  const store=hit.projectile?pending:immediate;
  const existing=store.get(key);
  const depth=followthroughDepth(hit);
  if(!existing||depth>existing.depth+1e-8||
     (Math.abs(depth-existing.depth)<1e-8&&hit.target.id<existing.hit.target.id))
   store.set(key,{hit,depth});
 }
 for(const {hit} of immediate.values())applyFollowthrough(state,hit);
 // Projectiles may hit targets over several frames, so wait until a volley
 // finishes before deciding which successful hit is deepest.
 const active=new Set((state.projectiles||[]).map(p=>p.volley.attackId));
 for(const [key,entry] of pending){
  if(active.has(key))continue;
  applyFollowthrough(state,entry.hit);
  pending.delete(key);
 }
}
