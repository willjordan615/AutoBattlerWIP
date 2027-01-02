import {indexedShapes} from './indexed-lines.js?v=engine-360-r16';
import {arenaRight,arenaBottom,arenaWidth,arenaHeight} from './world-bounds.js?v=engine-360-r16';
// Engine subsystem: projectiles. See AGENTS.md for ownership and test routes.
import {interceptProjectileContact,forecastInterceptContact} from './intercept.js?v=engine-360-r16';
import {volleyHeadings} from './attack-geometry.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {PROJECTILE_SPEED,PROJECTILE_RADIUS,CHASSIS,radiusOf,morphologyTier} from './config.js?v=engine-360-r16';
import {abilityProc,supportsModifier} from './cast-definitions.js?v=engine-360-r16';
import {placeHazardousPatch} from './effects.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {distance,clearLine,segmentBoxHit,segmentCircleHit,inRearSector} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';

// World-space projectile simulation. Every projectile is resolved in the
// deterministic combat tick; rendering reads state.projectiles without inferring hits.

export function spawnProjectileVolley(state,u,t,st,aimAngle=null,attackId=null,followthroughBonus=false,flankBonus=false,groundPoint=null,abilityKey=null){
 const angle=aimAngle??Math.atan2(t.y-u.y,t.x-u.x);
 const volley={hitIds:new Set(),attackId:attackId??state.nextAttackId++,origin:{x:u.x,y:u.y},direction:angle,followthroughBonus,...(abilityKey?{abilityKey}:{}),...(flankBonus?{flankBonus:true}:{})};
 state.projectiles ||= [];
 const headings=volleyHeadings(angle,groundPoint?1:st.projectiles);
 for(let i=0;i<headings.length;i++){
  const heading=headings[i];
  u.combatStats&&(u.combatStats.shots++);if(u.chassis.mods.velocity)measure(state,u,'velocity','projectilesLaunched');
  state.projectiles.push({
   id:state.nextProjectileId++,owner:u.owner,source:u,aimedAtId:t.id,lane:i,landedCount:0,
   x:u.x,y:u.y,vx:Math.cos(heading),vy:Math.sin(heading),
   speed:PROJECTILE_SPEED*(1+.25*(u.chassis.mods.velocity||0)),bounces:groundPoint?0:Math.min(2,u.chassis.mods.ricochet||0),remaining:groundPoint?Math.min(st.range,distance(u,groundPoint)):st.range,originalRange:st.range,segmentDistance:0,distanceTraveled:0,radius:PROJECTILE_RADIUS+Math.max(0,st.area)*3,damage:st.damage,
   knockback:abilityKey?st.knockback*abilityProc(abilityKey):st.knockback,taunt:abilityKey?st.taunt*abilityProc(abilityKey):st.taunt,penetration:Math.max(0,st.piercing),
   hitIds:new Set(),volley,...(groundPoint?{groundPoint:{x:groundPoint.x,y:groundPoint.y}}:{})
  });
 }
}
// Advance across the entire swept segment. Walls/arena bounds and hostile units
// compete by earliest time of impact; each target can be hit once per volley.
// At most one extra location activation of each compatible module per volley.
function applyRicochetLocationEffects(state,shot,attacks){
 const source=shot.source,mods=source.chassis.mods,volley=shot.volley;
 if(mods.hazardous&&supportsModifier(volley.abilityKey,'hazardous')&&!volley.ricochetHazard&&placeHazardousPatch(state,source,shot,volley.attackId,abilityProc(volley.abilityKey))){
  volley.ricochetHazard=true;
  measure(state,source,'ricochet','hazardActivations');
 }
 if(mods.chain&&supportsModifier(volley.abilityKey,'chain')&&!volley.ricochetChain){
  const target=state.units.filter(u=>u.hp>0&&!(u.stasisUntil>state.time)&&u.owner!==source.owner&&state.exploration?.canAttack?.(source,u)!==false&&!volley.hitIds.has(u.id)&&distance(u,shot)<=95&&clearLine(shot,u,state.arena)).sort((a,b)=>distance(a,shot)-distance(b,shot)||a.id-b.id)[0];
  if(target){
   volley.ricochetChain=true;volley.hitIds.add(target.id);
   const fraction=Math.min(.6,.15*mods.chain)*abilityProc(volley.abilityKey),redirected=shot.damage*fraction;
   const damage=Math.max(0,shot.damage-stats(target).defense)*fraction;
   attacks.push({source,target,rawDamage:redirected,damage,secondary:true,attackId:volley.attackId,moduleDamage:{chain:damage}});
   state.visualEvents.push({kind:'chain',x:shot.x,y:shot.y,toX:target.x,toY:target.y,owner:source.owner});
   measure(state,source,'ricochet','chainActivations');
   measure(state,source,'ricochet','chainAuxiliaryRaw',redirected);
  }
 }
}
// Only the offline study installs a first-segment lookup. Dynamic contacts,
// subsequent segments and all gameplay decisions use the live state.
const wallJobs=new WeakMap();
export function withWallJob(state,lookup,step){
 const previous=wallJobs.get(state);
 wallJobs.set(state,lookup);
 try{return step();}
 finally{if(previous)wallJobs.set(state,previous);else wallJobs.delete(state);}
}
export function advanceProjectiles(state,dt,attacks=[],resolveUtility=()=>false){
 if(!state.projectiles?.length||dt<=0)return attacks;
 const remaining=[],blockedVolleys=new Map();
 for(const shot of state.projectiles){
  let frameTravel=shot.speed*dt;
  let travel=Math.min(frameTravel,shot.remaining);
  let active=true,iterations=0;
  while(active&&travel>1e-7&&iterations++<state.units.length+terrainLayer(state.arena,'projectiles').length+3){
   const from={x:shot.x,y:shot.y};
   const to={x:from.x+shot.vx*travel,y:from.y+shot.vy*travel};
   let collision=null;
   const consider=(time,kind,unit=null,wall=null,pad=0)=>{
    if(time===null||time<0||time>1)return;
    if(!collision||time<collision.time-1e-8||
      (Math.abs(time-collision.time)<=1e-8&&kind==='wall')){
     collision={time,kind,unit,wall,pad};
    }
   };
   const planned=iterations===1?wallJobs.get(state)?.(state.arena,shot,from,to):null;
   const walls=planned??indexedShapes(state.arena,from,to,shot.radius,'projectiles',true)??terrainLayer(state.arena,'projectiles');
   for(const o of walls)consider(segmentBoxHit(from,to,o,shot.radius),'wall',null,o,shot.radius);
   // The enclosed arena's playable boundary also absorbs outgoing shots.
   const limits=[{x:20,y:0,w:0,h:arenaHeight(state.arena)},{x:arenaRight(state.arena),y:0,w:0,h:arenaHeight(state.arena)},
                 {x:0,y:20,w:arenaWidth(state.arena),h:0},{x:0,y:arenaBottom(state.arena),w:arenaWidth(state.arena),h:0}];
   for(const o of limits)consider(segmentBoxHit(from,to,o,0),'wall',null,o,0);
   for(const enemy of state.units){
    if(enemy.hp<=0||enemy.stasisUntil>state.time||enemy.owner===shot.owner||state.exploration?.canAttack?.(shot.source,enemy)===false||shot.hitIds.has(enemy.id)||shot.utility==='hook'&&shot.volley.hitIds.has(enemy.id))continue;
    consider(segmentCircleHit(from,to,enemy,radiusOf(enemy)+shot.radius),'unit',enemy);
   }
   if(collision?.kind==='unit'||!collision){
    const block=collision?interceptProjectileContact(state,shot,from,to,collision.unit,collision.time):forecastInterceptContact(state,shot,from,to,travel);
    if(block)collision={time:block.time,kind:'unit',unit:block.unit,wall:null,pad:0};
   }
   const fraction=collision?collision.time:1;
   const moved=travel*fraction;
   shot.x=from.x+shot.vx*moved;shot.y=from.y+shot.vy*moved;
   shot.remaining-=moved;shot.distanceTraveled=(shot.distanceTraveled||0)+moved;shot.segmentDistance=(shot.segmentDistance||0)+moved;frameTravel-=moved;travel-=moved;
   if(!collision){break}
   if(collision.kind==='wall'){
    if(shot.groundPoint)measure(state,shot.source,'hazardous','groundCastBlocked');
    shot.source.combatStats&&(shot.source.combatStats.wallHits++);
    state.visualEvents.push({kind:'wallImpact',x:shot.x,y:shot.y,owner:shot.owner});
    if(shot.bounces>0&&collision.wall){
     const o=collision.wall,p=collision.pad;
     const sides=[{d:Math.abs(shot.x-(o.x-p)),axis:'x'},{d:Math.abs(shot.x-(o.x+o.w+p)),axis:'x'},{d:Math.abs(shot.y-(o.y-p)),axis:'y'},{d:Math.abs(shot.y-(o.y+o.h+p)),axis:'y'}].sort((a,b)=>a.d-b.d);
     if(sides[0].axis==='x')shot.vx*=-1;else shot.vy*=-1;
     shot.bounces--;
     const renewed=shot.originalRange??stats(shot.source).range;
     measure(state,shot.source,'ricochet','bounces');
     measure(state,shot.source,'ricochet','renewedTravelAllowance',Math.max(0,renewed-shot.remaining));
     shot.remaining=renewed;shot.segmentDistance=0;shot.bounced=true;
     state.visualEvents.push({kind:'moduleCue',cue:'bounce',x:shot.x,y:shot.y,owner:shot.owner,sourceId:shot.source.id,angle:Math.atan2(shot.vy,shot.vx)});
     if(shot.utility==='hook')shot.hookCorners=[...(shot.hookCorners||[]),{x:shot.x,y:shot.y}];
     else applyRicochetLocationEffects(state,shot,attacks);
     const epsilon=Math.min(.001,shot.remaining);
     shot.x+=shot.vx*epsilon;shot.y+=shot.vy*epsilon;shot.remaining-=epsilon;shot.segmentDistance+=epsilon;
     frameTravel=Math.max(0,frameTravel-epsilon);travel=Math.min(frameTravel,shot.remaining);
     continue;
    }
    // Ignore side lanes, deliberate bounces, boundary expiry and successful volleys.
    if(!shot.utility&&shot.lane===0&&collision.pad>0&&!shot.bounced&&!shot.volley.hitIds.size)shot.volley.terrainBlocked=true;
    active=false;break;
   }
   const victim=collision.unit;
   if(shot.utility==='hook'){if(resolveUtility(state,shot,victim))shot.volley.presentationContact=true;active=false;break;}
   if(shot.groundPoint)measure(state,shot.source,'hazardous','groundCastContacts');
   shot.hitIds.add(victim.id);
   if(!shot.volley.hitIds.has(victim.id)){
    shot.volley.hitIds.add(victim.id);
    const deliveredBy=[];
    if(shot.source.chassis.mods.range>0&&
       shot.segmentDistance>CHASSIS[shot.source.type].range*(1+.06*morphologyTier(shot.source)))deliveredBy.push('range');
    if(shot.source.chassis.mods.area>0&&
       distance(shot,victim)>radiusOf(victim)+PROJECTILE_RADIUS+1e-6)deliveredBy.push('area');
    if(shot.lane>0)deliveredBy.push('projectiles');
    if(shot.landedCount>0&&shot.source.chassis.mods.piercing>0)deliveredBy.push('piercing');
    shot.landedCount++;if(shot.bounced)measure(state,shot.source,'ricochet','postBounceContacts');if(shot.source.chassis.mods.velocity){measure(state,shot.source,'velocity','projectileContacts');measure(state,shot.source,'velocity','nominalTravelSecondsSaved',shot.distanceTraveled/PROJECTILE_SPEED-shot.distanceTraveled/shot.speed);}
    if(shot.source.combatStats&&victim.id!==shot.aimedAtId)shot.source.combatStats.interceptions++;
    attacks.push({source:shot.source,target:victim,projectile:true,interceptBlocked:shot.interceptedBy===victim.id,attackId:shot.volley.attackId,...(shot.volley.abilityKey?{abilityKey:shot.volley.abilityKey}:{}),followthroughBonus:!!shot.volley.followthroughBonus,...(shot.volley.flankBonus?{flankBonus:true}:{}),
     attackOrigin:shot.volley.origin,attackDirection:shot.volley.direction,postBounce:!!shot.bounced,...(shot.groundPoint?{groundCast:true}:{}),
     rearHit:inRearSector(victim,-shot.vx,-shot.vy),
      rawDamage:shot.damage,damage:Math.max(1,shot.damage-stats(victim).defense),
     knockback:shot.knockback,taunt:shot.taunt,deliveredBy});
   }
   state.visualEvents.push({kind:'impact',x:shot.x,y:shot.y,owner:shot.owner});
   if(shot.penetration<=0){active=false;break}
   shot.penetration--;
   // Continue the residual segment, with the same collider excluded.
  }
  // Resolve the ground endpoint exactly once, including a piercing contact
  // that consumes the final fraction of this tick. A wall or terminating
  // token contact still wins over ground arrival.
  if(active&&shot.remaining<=1e-7&&shot.groundPoint&&distance(shot,shot.groundPoint)<.01){
   measure(state,shot.source,'hazardous','groundCastArrived');
   if(placeHazardousPatch(state,shot.source,shot.groundPoint,shot.volley.attackId)){
    shot.volley.presentationContact=true;state.visualEvents.push({kind:'impact',x:shot.x,y:shot.y,owner:shot.owner});measure(state,shot.source,'hazardous','groundPatches');
   }else measure(state,shot.source,'hazardous','groundCastCooldownDenied');
  }
  if(shot.volley.terrainBlocked)blockedVolleys.set(shot.volley,shot);
  if(active&&shot.remaining>1e-7)remaining.push(shot);
 }
 if(blockedVolleys.size){
  const stillActive=new Set(remaining.map(s=>s.volley));
  for(const [volley,shot] of blockedVolleys){
   if(stillActive.has(volley)||volley.hitIds.size||shot.source.hp<=0)continue;
   const u=shot.source,prior=u.terrainRecovery;
   const streak=prior?.targetId===shot.aimedAtId&&state.time-prior.lastAt<4?prior.streak+1:1;
   u.terrainRecovery={targetId:shot.aimedAtId,streak,lastAt:state.time,x:u.x,y:u.y,until:streak>=2?state.time+1.35:0};
   if(streak>=2){u.navigation=null;u.navProgress=null;u.navNextPlanTime=0;}
  }
 }
 state.projectiles=remaining;
 return attacks;
}
