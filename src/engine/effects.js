import {markActionPosition} from './action-position-tracking.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Engine subsystem: effects. See AGENTS.md for ownership and test routes.
import {groundProtected,wakeSafe} from './terrain-mobility.js?v=engine-360-r16';
import {abilityProc,hitProc,supportsModifier} from './cast-definitions.js?v=engine-360-r16';
import {ATTACK_STAGES} from './module-registry.js?v=engine-360-r16';
import {distance,clearLine,bound} from './geometry.js?v=engine-360-r16';
import {resolveResistance,stats,defenseOf,invalidateActionStats} from './stats.js?v=engine-360-r16';
import {radiusOf,KNOCKBACK_PER_STACK,STEADFAST_PER_STACK} from './config.js?v=engine-360-r16';
import {physicalLineClear} from './navigation.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';

// Returns true for all targets struck by the SAME committed attack; other
// attacks respect the independent cooldown. Projectile volleys can arrive
// across multiple simulation ticks without multiplying the proc rate.
export function claimAttackEffect(source,key,attackId,now){
 const cooldown=ATTACK_STAGES[key]?.cooldown||0;
 if(!cooldown)return true;
 const active=source.effectActivations||(source.effectActivations={});
 const previous=active[key];
 if(previous&&attackId!=null&&previous.attackId===attackId)return true;
 if(previous&&now+1e-8<previous.until)return false;
 active[key]={attackId,until:now+cooldown};
 return true;
}

export function hazardousRadius(source){return 18+Math.min(4,source.chassis.mods.hazardous||0)*3;}
export function placeHazardousPatch(state,source,point,attackId,proc=1){
 const stacks=source.chassis.mods.hazardous||0;
 if(!stacks||!proc||!claimAttackEffect(source,'hazardous',attackId,state.time))return false;
 const own=state.zones.filter(z=>z.source.id===source.id&&!z.spellKey);
 if(own.length>=2){const oldest=own.sort((a,b)=>a.until-b.until)[0];state.zones.splice(state.zones.indexOf(oldest),1);}
 state.zones.push({x:point.x,y:point.y,owner:source.owner,source,radius:hazardousRadius(source),dps:Math.min(10,2*stacks)*proc,until:state.time+2.5});
 return true;
}

// Attack effects act on actual impacts, never on visual commitment events.
function traveledRecently(u,now){
 const path=u.motion||[];let total=0;
 for(let i=1;i<path.length;i++)if(path[i].time>=now-2)total+=distance(path[i-1],path[i]);
 return Math.min(100,total);
}
// Credit directly measurable damage without pretending the engine can isolate the
// counterfactual value of positioning, CC, attack range, target choice or mobility.
// Knockback uses the same radial distance for ordinary and Ricochet-combined impacts.
export function applyKnockback(state,{source,target,knockback}){
 if(!knockback||target.hp<=0)return 0;
 const nominal=knockback*KNOCKBACK_PER_STACK,stability=target.steadfastUntil>state.time?1+(target.steadfastStrength||0):1;
 const push=nominal/stability;
 if(stability>1)measure(state,target,'steadfast','nominalKnockbackAvoided',nominal-push);
 const x=target.x,y=target.y,d=Math.max(1,distance(source,target));
 target.x+=(x-source.x)/d*push;target.y+=(y-source.y)/d*push;bound(target,state.arena);
 const moved=Math.hypot(target.x-x,target.y-y);
 measure(state,source,'knockback','actualDisplacement',moved);
 return moved;
}
// Melee Ricochet uses the committed attack footprint, not the actor's later facing.
export function applyRicochetSlide(state,hit){
 const {source,target}=hit;
 const stacks=Math.min(4,source.chassis.mods.ricochet||0)*(hitProc(hit,'ricochet')>0?1:0);
 if(!stacks||source.type==='ranged'||hit.projectile||hit.secondary||hit.indirect||hit.damage<=0||target.hp<=0)return false;
 const origin=hit.attackOrigin||source;
 const heading=hit.attackDirection??Math.atan2(target.y-origin.y,target.x-origin.x);
 const fx=Math.cos(heading),fy=Math.sin(heading),lx=-fy,ly=fx;
 const side=(target.x-origin.x)*lx+(target.y-origin.y)*ly;
 const sign=side< -1e-8?-1:1;
 const stability=target.steadfastUntil>state.time?1+(target.steadfastStrength||0):1;
 const lateral=16*stacks*(1-resolveResistance(target))/stability;
 const radial=(hit.knockback||0)*KNOCKBACK_PER_STACK/stability;
 const dx=lx*sign*lateral+fx*radial,dy=ly*sign*lateral+fy*radial;
 const before={x:target.x,y:target.y},r=radiusOf(target)+3;
 const length=Math.hypot(dx,dy);
 const steps=Math.max(1,Math.ceil(length/2));
 let blocked=false;
 for(let i=1;i<=steps;i++){
  const point={x:before.x+dx*i/steps,y:before.y+dy*i/steps};
  if(point.x<20+r||point.x>arenaRight(state.arena)-r||point.y<20+r||point.y>arenaBottom(state.arena)-r||!physicalLineClear(target,point,state.arena,r)){blocked=true;break;}
  if(state.units.some(other=>other!==target&&other.hp>0&&
   distance(point,other)<radiusOf(target)+radiusOf(other)+5&&
   distance(point,other)<distance(target,other)-1e-8)){blocked=true;break;}
  target.x=point.x;target.y=point.y;
 }
 const moved=distance(before,target);
 measure(state,source,'ricochet','meleeSlides');
 measure(state,source,'ricochet','slideDistance',moved);
 measure(state,source,'ricochet','nominalSlideDistance',length);
 if(blocked){
  measure(state,source,'ricochet','slideCollisions');
  if((target.ricochetImmuneUntil||0)<=state.time){
   target.ricochetStunUntil=state.time+1;
   target.ricochetImmuneUntil=state.time+5;
   target.attack=null;target.followthroughCommit=null;target.navigation=null;target.navProgress=null;
   target.moveDecision={x:0,y:0};target.intent={x:0,y:0};target.holdingPosition=false;
   measure(state,source,'ricochet','collisionStuns');
   measure(state,source,'ricochet','nominalStunSeconds',1);
   state.visualEvents.push({kind:'reaction',ability:'ricochet',owner:target.owner,x:target.x,y:target.y});
  }else measure(state,source,'ricochet','immuneCollisions');
 }
 if(radial&&stability>1)measure(state,target,'steadfast','nominalKnockbackAvoided',hit.knockback*KNOCKBACK_PER_STACK-radial);
 if(resolveResistance(target))measure(state,target,'resolve','nominalSlideDistanceAvoided',16*stacks*resolveResistance(target)/stability);
 if(moved>1e-8){
  target.navigation=null;target.navProgress=null;
  state.visualEvents.push({kind:'mobility',ability:'ricochet',owner:target.owner,type:target.type,x:before.x,y:before.y,toX:target.x,toY:target.y});
 }
 return true;
}
export function resolveAttackModules(state,attacks){
 const output=[];
 for(const hit of attacks){
  if(hit.secondary||hit.indirect){output.push(hit);continue}
  const source=hit.source,target=hit.target,proc=abilityProc(hit.abilityKey),mods=hit.abilityKey?Object.fromEntries(Object.entries(source.chassis.mods).filter(([k])=>supportsModifier(hit.abilityKey,k,source.type))):source.chassis.mods;
  const effects=target.effects||(target.effects={}),contributions={};
  const add=(key,damage)=>{if(damage>0)contributions[key]=(contributions[key]||0)+damage};
  const initialRaw=hit.rawDamage??hit.damage,baseDefense=stats(target).defense;
  let raw=initialRaw;
  // Track marginal post-defense improvements in a fixed, reproducible order.
  const gain=(key,extra)=>{
   if(!extra)return;
   const before=Math.max(1,raw-baseDefense);
   raw+=extra;
   add(key,Math.max(0,Math.max(1,raw-baseDefense)-before));
  };
  if(mods.resonance&&target.lastAllyHit?.owner===source.owner&&target.lastAllyHit.sourceId!==source.id&&state.time-target.lastAllyHit.time<=1.5)gain('resonance',Math.min(4,mods.resonance)*1.5);
  if(mods.precision&&target.hp/target.maxHp>.75)gain('precision',mods.precision*2);
  if(mods.momentum)gain('momentum',mods.momentum*2*traveledRecently(source,state.time)/100);
  if(!hit.abilityKey&&source.retaliationReady>state.time){gain('retaliation',3);source.retaliationReady=0}
  if(effects.expose&&effects.expose.until>state.time&&
     effects.expose.owner===source.owner&&effects.expose.sourceId!==source.id){
   gain('expose',2*effects.expose.stacks);effects.expose=null;
  }
  const sunderStrength=effects.sunderUntil>state.time?Math.min(3,effects.sunder||0):0;
  const defense=Math.max(0,baseDefense-sunderStrength);
  add('sunder',Math.max(0,Math.max(1,raw-defense)-Math.max(1,raw-baseDefense)));
  hit.rawDamage=raw;hit.damage=Math.max(1,raw-defense);
  if(state.moduleTelemetry){for(const key of ['resolve','fortify','anchor']){if(key==='resolve'?!target.chassis.mods.resolve:!(target[key+'Until']>state.time))continue;const without=Math.max(0,defenseOf(target,key)-sunderStrength);measure(state,target,key,'nominalDamagePrevented',Math.max(0,Math.max(1,raw-without)-hit.damage));}}
  const chained=mods.chain?state.units.filter(u=>u!==target&&u.hp>0&&!(u.stasisUntil>state.time)&&u.owner!==source.owner&&
   distance(u,target)<=95&&clearLine(target,u,state.arena)).sort((a,b)=>distance(a,target)-distance(b,target)||a.id-b.id)[0]:null;
  const split=mods.chain?Math.min(.60,.15*mods.chain)*proc:0;
  hit.chainRedirected=0;
  const rearMultiplier=hit.rearHit?1.15:1;
  hit.damage*=rearMultiplier;
  hit.moduleDamage=Object.fromEntries(Object.entries(contributions).map(([key,value])=>[key,value*rearMultiplier]));
  if(hit.interceptBlocked){
   measure(state,target,'intercept','blocks');measure(state,target,'intercept','damagePrevented',hit.damage);
   hit.damage=0;hit.moduleDamage={};
   state.visualEvents.push({kind:'moduleCue',cue:'interceptBlock',x:target.x,y:target.y,targetId:target.id,owner:target.owner});
  }
  output.push(hit);
  if(chained){
   const damage=Math.max(0,raw-stats(chained).defense)*split;
   output.push({source,target:chained,rawDamage:raw*split,
    damage,secondary:true,moduleDamage:{chain:damage}});
   state.visualEvents.push({kind:'chain',x:target.x,y:target.y,toX:chained.x,toY:chained.y,owner:source.owner,fromTargetId:target.id,toTargetId:chained.id});
  }
  if(mods.sunder){effects.sunder=Math.min(3,mods.sunder)*proc;effects.sunderUntil=state.time+2}
  if(mods.expose)effects.expose={owner:source.owner,sourceId:source.id,stacks:Math.min(4,mods.expose)*proc,until:state.time+1.5};
  if(mods.disruption){
   effects.slowStrength=Math.min(.45,.08*mods.disruption)*proc;
   effects.slowUntil=state.time+.6;
  }
  if(mods.burning&&claimAttackEffect(source,'burning',hit.attackId,state.time))
   effects.burn={source,dps:Math.min(12,2*mods.burning)*proc,until:state.time+2};
  if(mods.hazardous){const placed=placeHazardousPatch(state,source,target,hit.attackId,proc);if(hit.groundCast)measure(state,source,'hazardous',placed?'groundCastContactPatches':'groundCastCooldownDenied');}
  target.lastAllyHit={owner:source.owner,sourceId:source.id,time:state.time};
  if(mods.fortify){measure(state,source,'fortify','landedHits');source.fortifyUntil=state.time+1;source.fortifyStrength=Math.min(4,mods.fortify)*proc;}
  if(mods.steadfast){measure(state,source,'steadfast','landedHits');source.steadfastUntil=state.time+1;source.steadfastStrength=Math.min(1,mods.steadfast*STEADFAST_PER_STACK)*proc;}
  source.lastAttacked=target.id;source.lastAttackAt=state.time;
 }
 if(state.zones.length>60)state.zones.splice(0,state.zones.length-60);
 return output;
}
export function environmentalAttacks(state,dt){
 const hits=[];
 for(const u of state.units){
  if(u.hp<=0)continue;
  const burn=u.effects?.burn;
  if(burn&&burn.until>state.time&&burn.source){
   hits.push({source:burn.source,target:u,rawDamage:burn.dps*dt,
    damage:burn.dps*dt,indirect:true,moduleDamage:{burning:burn.dps*dt}});
  }
 }
 state.zones=state.zones.filter(z=>z.until>state.time);
 for(const z of state.zones)for(const u of state.units){
  if(u.hp>0&&!(u.stasisUntil>state.time)&&u.owner!==z.owner&&distance(u,z)<z.radius+radiusOf(u)){
   if(z.slow){measure(state,z.source,'wake','enemyPatchSeconds',dt);u.effects||={};if(!(u.effects.slowUntil>state.time&&u.effects.slowStrength>.18)){u.effects.slowStrength=.18;u.effects.slowUntil=state.time+.15;}continue;}
   if(groundProtected(state,u)||wakeSafe(state,u))continue;
   if(z.spellSlow){u.effects||={};if(!(u.effects.slowUntil>state.time&&u.effects.slowStrength>z.spellSlow)){u.effects.slowStrength=z.spellSlow;u.effects.slowUntil=state.time+.15;}}
   hits.push({source:z.source,target:u,rawDamage:z.dps*dt,damage:z.dps*dt,indirect:true,moduleDamage:{[z.spellKey||'hazardous']:z.dps*dt}});
  }
 }
 return hits;
}

export function applyAttackRally(state,u,proc=1){
 if(u.chassis.mods.rally)for(const ally of state.units){if(ally!==u&&ally.hp>0&&ally.owner===u.owner&&distance(u,ally)<=110){ally.rallyUntil=state.time+1.2;ally.rallyStrength=Math.min(.3,.08*u.chassis.mods.rally)*proc;ally.rallySource=u.id;invalidateActionStats(ally);markActionPosition(state,ally);measure(state,u,'rally','allyApplications');if(state.opportunityCalibration==='refined'&&ally.objectivePlan?.kind==='benefit-position'&&ally.objectivePlan.allyId===u.id&&ally.objectivePlan.benefit==='rally')measure(state,ally,'opportunity','benefitRallyApplications');}}
}
