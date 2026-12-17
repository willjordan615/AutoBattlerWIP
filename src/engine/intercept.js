import {markActionPosition} from './action-position-tracking.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Reactive Intercept: physical collision, one triggering contact.
import {radiusOf,UTILITY_MOVE_SCALE,ANCHOR_TRAVERSAL_STABILITY,MAX_TRAVERSAL_STABILITY} from './config.js?v=engine-360-r16';
import {distance,segmentCircleHit,projectileLine} from './geometry.js?v=engine-360-r16';
import {stats,resolveResistance} from './stats.js?v=engine-360-r16';
import {timingMode,legalBalancedLanding} from './utility-timing.js?v=engine-360-r16';
import {groundDanger,unimpededTerrainSpeed} from './terrain-mobility.js?v=engine-360-r16';
import {resetEmergencyRoute} from './utility-revisions.js?v=engine-360-r16';
import {meleeAttackTargets} from './attack-geometry.js?v=engine-360-r16';
import {physicalLineClear} from './navigation.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';

export function reactiveIntercept(state,u){
 return state.interceptRework!==false&&timingMode(state,u,'intercept')==='balanced';
}
export function interceptCooldown(u){
 const levels=Math.min(2,Math.max(1,u.chassis.mods.intercept||0))+Number(!!u.chassis.tactics?.pathfinder);
 return levels===1?4:levels===2?3:2.5;
}
export function interceptRange(u,min=64){
 const copies=Math.min(2,Math.max(1,u.chassis.mods.intercept||0));
 return Math.max(min,unimpededTerrainSpeed(u,stats(u).speed)*.4*UTILITY_MOVE_SCALE*1.35)*(copies===2?1.5:1);
}
function eligible(state,u,ally){
 return u!==ally&&u.hp>0&&!(u.stasisUntil>state.time)&&!(u.suppressedUntil>state.time)&&!u.cast&&u.owner===ally.owner&&u.chassis.mods.intercept>0&&reactiveIntercept(state,u)&&
  (u.mobilityCd?.intercept||0)<=state.time&&u.revisedMobilityAt!==state.time&&
  !(u.evadingUntil>state.time)&&!(u.ricochetStunUntil>state.time)&&!u.interceptHold;
}
function legal(state,u,p){
 const d=distance(u,p);
 return d>1&&d<=interceptRange(u,state.interceptRangeFloor??64)+1e-8&&legalBalancedLanding(state,u,p,'intercept')&&groundDanger(state,u,p,.5)<=Math.max(1,u.hp*.06);
}
function activate(state,u,p,ally,source){
 const from={x:u.x,y:u.y};
 u.x=p.x;u.y=p.y;markActionPosition(state,u);u.facing=Math.atan2(source.y-u.y,source.x-u.x);
 if(u.attack?.phase==='windup'){u.attack=null;u.cd=Math.max(u.cd,.18);measure(state,u,'intercept','cancelledWindups');}
 // The emergency supersedes an earlier same-tick traversal sample.
 delete u.followthroughStepStart;
 resetEmergencyRoute(state,u,'intercept');
 u.supportNavigation=null;u.flankBonusPending=null;
 (u.mobilityCd||={}).intercept=state.time+interceptCooldown(u);
 measure(state,u,'intercept','activations');measure(state,u,'intercept','distance',distance(from,u));
 state.visualEvents.push({kind:'mobility',ability:'intercept',id:u.id,allyId:ally.id,owner:u.owner,type:u.type,x:from.x,y:from.y,toX:u.x,toY:u.y});
}
function choose(candidates){return candidates.sort((a,b)=>a.d-b.d||a.u.id-b.u.id)[0];}

// Called before committing the actual swept contact. A wall or an earlier
// body still has priority. The caller retains ordinary projectile penetration.
export function interceptProjectileContact(state,shot,from,to,ally,contactTime){
 if(shot.interceptedBy!=null||ally.evadingUntil>state.time||shot.volley.hitIds.has(ally.id))return null;
 const candidates=[];
 const along=(ally.x-from.x)*shot.vx+(ally.y-from.y)*shot.vy;
 for(const u of state.units){
  if(!eligible(state,u,ally)||shot.hitIds.has(u.id)||shot.volley.hitIds.has(u.id))continue;
  measure(state,u,'intercept','eligibleProjectileChecks');
  const gap=radiusOf(u)+radiusOf(ally)+4;
  const side=radiusOf(u)+shot.radius;
  const segmentLength=distance(from,to),projection=(u.x-from.x)*shot.vx+(u.y-from.y)*shot.vy;
  const limit=Math.max(0,Math.min(along-gap,segmentLength+side*.5));
  const clamp=t=>Math.max(0,Math.min(limit,t));
  const longitudinal=[...new Set([clamp(projection),clamp(along-gap),clamp(along-gap-8),clamp(along-gap-16),clamp(segmentLength*.5),0])];
  const nearSide=Math.sign((u.y-from.y)*shot.vx-(u.x-from.x)*shot.vy)||1;
  for(const t of longitudinal)for(const lateral of [0,nearSide*side*.45,nearSide*side*.75,-nearSide*side*.45,-nearSide*side*.75]){
   const p={x:from.x+shot.vx*t-shot.vy*lateral,y:from.y+shot.vy*t+shot.vx*lateral};
   if(!legal(state,u,p))continue;
   const hit=segmentCircleHit(from,to,p,radiusOf(u)+shot.radius);
   if(hit===null||hit>=contactTime-1e-8)continue;
   const q={x:from.x+(to.x-from.x)*hit,y:from.y+(to.y-from.y)*hit};
   if(!projectileLine(from,q,state.arena,shot.radius))continue;
   candidates.push({u,p,hit,d:distance(u,p)});
  }
 }
 const best=choose(candidates);if(!best)return null;
 activate(state,best.u,best.p,ally,shot.source);shot.interceptedBy=best.u.id;
 return {unit:best.u,time:best.hit};
}


// Look only a short interval ahead. Execute the burst only if the fighter
// can enter the *current* swept segment, so no shield reservation or phantom
// damage redirection is needed. Walls and nearer bodies remain authoritative.
export function forecastInterceptContact(state,shot,from,to,travel){
 if(state.interceptRework===false||shot.interceptedBy!=null||shot.groundPoint)return null;
 if(!state.units.some(u=>u.hp>0&&u.owner!==shot.owner&&u.chassis.mods.intercept>0&&reactiveIntercept(state,u)&&(u.mobilityCd?.intercept||0)<=state.time))return null;
 const reach=Math.min(shot.remaining,Math.max(travel,shot.speed*.18));
 if(reach<=travel+1e-8)return null;
 const end={x:from.x+shot.vx*reach,y:from.y+shot.vy*reach};
 let next=null;
 for(const ally of state.units){
  if(ally.hp<=0||ally.stasisUntil>state.time||ally.owner===shot.owner||shot.hitIds.has(ally.id))continue;
  const t=segmentCircleHit(from,end,ally,radiusOf(ally)+shot.radius);
  if(t===null)continue;
  if(!next||t<next.t)next={ally,t};
 }
 if(!next||next.t*reach<=travel||!projectileLine(from,{x:from.x+(end.x-from.x)*next.t,y:from.y+(end.y-from.y)*next.t},state.arena,shot.radius))return null;
 // Contact time expressed in units of the actual current segment; >1 here.
 return interceptProjectileContact(state,shot,from,to,next.ally,next.t*reach/travel);
}


// A candidate may spend the *same* budget on one opposing collider.
// No speculative position mutations: failed proposals leave every actor intact.
export function interceptLandingPlan(state,u,p){
 const travel=distance(u,p),budget=interceptRange(u,state.interceptRangeFloor??64);
 if(travel<=1||travel>budget+1e-8)return null;
 const blockers=state.units.filter(a=>a!==u&&a.hp>0&&distance(a,p)<radiusOf(a)+radiusOf(u)+5);
 if(!blockers.length&&legal(state,u,p))return {travel,cost:travel,push:0,actors:state.units};
 if(state.interceptPush===false)return null;
 if(blockers.length!==1||blockers[0].owner===u.owner)return null;
 const enemy=blockers[0],gap=radiusOf(enemy)+radiusOf(u)+5.01;
 const d=distance(p,enemy);
 if(d<1e-6)return null;
 // Push away from the landing point, never drag a token through the interceptor.
 const dx=(enemy.x-p.x)/d,dy=(enemy.y-p.y)/d;
 const push=gap-d;
 if(push<=0)return null;
 const stability=1+Math.min(MAX_TRAVERSAL_STABILITY,(enemy.anchorUntil>state.time?ANCHOR_TRAVERSAL_STABILITY:0)+(enemy.steadfastUntil>state.time?Math.max(0,enemy.steadfastStrength||0):0));
 const cost=travel+2*push*stability/Math.max(.01,1-resolveResistance(enemy));
 if(cost>budget+1e-8)return null;
 const q={x:enemy.x+dx*push,y:enemy.y+dy*push},r=radiusOf(enemy)+3;
 if(q.x<20+r||q.x>arenaRight(state.arena)-r||q.y<20+r||q.y>arenaBottom(state.arena)-r||!physicalLineClear(enemy,q,state.arena,r))return null;
 for(const a of state.units){
  if(a===enemy||a.hp<=0)continue;
  const clearance=radiusOf(enemy)+radiusOf(a)+5;
  if(distance(q,a)<clearance-1e-6)return null;
  if(distance(enemy,a)>=clearance&&segmentCircleHit(enemy,q,a,clearance-1e-6)!==null)return null;
 }
 const proxy={...enemy,...q};
 const actors=state.units.map(a=>a===enemy?proxy:a);
 if(!legal({...state,units:actors},u,p))return null;
 return {travel,cost,push,enemy,proxy,q,actors};
}
function commitInterceptPush(state,u,plan){
 if(!plan?.enemy)return;
 const e=plan.enemy,from={x:e.x,y:e.y};
 e.x=plan.q.x;e.y=plan.q.y;markActionPosition(state,e);
 e.navigation=null;e.navProgress=null;e.supportNavigation=null;
 measure(state,u,'intercept','pushActivations');
 measure(state,u,'intercept','pushDistance',plan.push);
 state.visualEvents.push({kind:'mobility',ability:'knockback',id:e.id,owner:e.owner,type:e.type,x:from.x,y:from.y,toX:e.x,toY:e.y});
}

// Re-evaluate the real melee footprint after placing a protector. A wider
// piercing footprint may still include the original threatened ally.
export function interceptMeleeRelease(state,source,angle,st,victims){
 const candidates=[];
 for(const ally of victims){
  if(ally.evadingUntil>state.time)continue;
  const bearing=Math.atan2(source.y-ally.y,source.x-ally.x);
  for(const u of state.units){
   if(!eligible(state,u,ally)||victims.includes(u))continue;
   measure(state,u,'intercept','eligibleMeleeChecks');
   const gap=radiusOf(u)+radiusOf(ally)+5.01;
   for(const spacing of [gap,gap+8,gap+16])for(const offset of [0,.35,-.35,.65,-.65,1,-1]){
    const p={x:ally.x+Math.cos(bearing+offset)*spacing,y:ally.y+Math.sin(bearing+offset)*spacing};
    if(distance(source,p)>=distance(source,ally))continue;
    const plan=interceptLandingPlan(state,u,p);if(!plan)continue;
    const proxy={...u,...p},newSource=plan.enemy===source?plan.proxy:source;
    const after=meleeAttackTargets(state,newSource,angle,st,plan.actors.map(a=>a===u?proxy:a));
    if(!after.includes(proxy)||(!st.piercing&&after.includes(ally)))continue;
    candidates.push({u,p,ally,plan,d:plan.cost});
   }
  }
 }
 const best=choose(candidates);
 if(!best)return {victims,blocker:null};
 commitInterceptPush(state,best.u,best.plan);
 activate(state,best.u,best.p,best.ally,source);
 measure(state,best.u,'intercept','movementBudgetSpent',best.plan.cost);
 return {victims:meleeAttackTargets(state,source,angle,st),blocker:best.u};
}
