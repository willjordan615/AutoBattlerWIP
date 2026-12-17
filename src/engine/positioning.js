import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Engine subsystem: positioning. See AGENTS.md for ownership and test routes.
import {stats,coordinationStacks} from './stats.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {terrainDisplacementValue} from './terrain-tactics.js?v=engine-360-r16';
import {terrainPositionValue} from './terrain-effects.js?v=engine-360-r16';
import {distance,movementLine,clearLine,clamp,rectHit,attackLine,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {healthFraction,encounterPressure} from './targeting.js?v=engine-360-r16';
import {METRICS,STEP,radiusOf} from './config.js?v=engine-360-r16';
import {createOrderedProximity,createEnvelopeQuery} from './spatial-perception.js?v=engine-360-r16';
import {recentMovement} from './collision.js?v=engine-360-r16';

// Forecast only for living opponents on distinct teams. Reuse the same
// lightweight inputs across the candidate positions in one movement decision.
export function encirclementContext(state,u,enemies){
 if(!(u.chassis.weights.safety>0))return null;
 const live=enemies.filter(e=>e.hp>0&&e.owner!==u.owner);
 if(new Set(live.map(e=>e.owner)).size<2)return null;
 const threats=live.map(e=>{
  const es=stats(e),intent=e.intent||{x:0,y:0};
  const future={x:clamp(e.x+intent.x*es.speed*.9,20+es.radius,arenaRight(state.arena)-es.radius),
   y:clamp(e.y+intent.y*es.speed*.9,20+es.radius,arenaBottom(state.arena)-es.radius)};
  const endpoint=movementLine(e,future,state.arena,es.radius)?future:e;
  return {e,reach:es.range+es.radius+12,future:endpoint,stationary:live.length>=48&&endpoint.x===e.x&&endpoint.y===e.y};
 });
 return {arena:state.arena,threats,allies:state.units.filter(a=>a.hp>0&&a.owner===u.owner&&a.id!==u.id)};
}
// One-unit conservative margin is supplied by callers. Nonfinite values
// must reach the original arithmetic, rather than being silently culled.
function outsideEnvelope(a,b,reach){
 const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
 return Number.isFinite(dx)&&Number.isFinite(dy)&&(dx>reach||dy>reach);
}
// For dense finite rows, visit the strongest upper bounds first. The
// objective is a maximum, not a sum; the same cross-team products are used.
// Preserve the original ordered scan for small or exceptional inputs.
export function maxEncirclementPair(incoming,sortScratch){
 if(incoming.length>=16&&incoming.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Math.abs(a.x)<=1.000000000000001&&Math.abs(a.y)<=1.000000000000001&&Number.isFinite(a.pressure)&&a.pressure>=0&&a.pressure<=1)){
  const ordered=sortScratch??[];
  ordered.length=incoming.length;
  for(let i=0;i<incoming.length;i++)ordered[i]=incoming[i];
  ordered.sort((a,b)=>b.pressure-a.pressure);
  let risk=0;
  for(let i=0;i<ordered.length&&ordered[i].pressure>risk;i++){
   const a=ordered[i];
   for(let j=i+1;j<ordered.length&&ordered[j].pressure>risk;j++){
    const b=ordered[j];if(a.owner===b.owner)continue;
    const separation=clamp((.25-a.x*b.x-a.y*b.y)/1.25,0,1);
    risk=Math.max(risk,separation*b.pressure);
    if(risk===1)return risk;
   }
  }
  return risk;
 }
 let risk=0;
 const finiteIncoming=incoming.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.pressure));
 for(let i=0;i<incoming.length;i++)for(let j=i+1;j<incoming.length;j++){
  const a=incoming[i],b=incoming[j];
  if(a.owner===b.owner)continue;
  // Separation is at most one, so this pair cannot improve the maximum.
  if(Math.min(a.pressure,b.pressure)<=risk)continue;
  const separation=clamp((.25-a.x*b.x-a.y*b.y)/1.25,0,1);
  risk=Math.max(risk,separation*Math.min(a.pressure,b.pressure));
  // A saturated maximum cannot be improved by any other valid pair.
  if(risk===1&&finiteIncoming){i=incoming.length;break;}
 }
 return risk;
}

// Extra safety cost from simultaneous pressure on different sides. Count
// only the strongest cross-team pair; duplicate fighters do not multiply it.
// Scratch storage belongs to the short-lived context, never the simulation.
// Separate contexts cannot overwrite each other's candidate rows.
const encirclementScratch=new WeakMap();
export function encirclementRisk(context,point){
 if(!context)return 0;
 let scratch;
 if(context.threats.length>=48){
  scratch=encirclementScratch.get(context);
  if(!scratch){scratch={rows:[],pool:[],sorted:[]};encirclementScratch.set(context,scratch);}
 }
 const incoming=scratch?.rows??[];
 incoming.length=0;
 for(const {e,reach,future,stationary} of (context.threatQuery?.(point)??context.threats)){
  // A conservative axis bound excludes threats outside both finite envelopes.
  const bound=reach+95+1;
  if(outsideEnvelope(point,e,bound)&&outsideEnvelope(point,future,bound))continue;
  const now=distance(point,e),soon=stationary&&e.x===future.x&&e.y===future.y?now:distance(point,future);
  let pressure=0,source=e;
  if(now<reach+20&&clearLine(point,e,context.arena))
   pressure=clamp((reach+20-now)/45,0,1);
  if(soon<now-3&&soon<reach+95&&clearLine(point,future,context.arena)){
   const predicted=clamp(1-Math.max(0,soon-reach)/95,0,1);
   if(predicted>pressure){pressure=predicted;source=future;}
  }
  if(pressure<=0)continue;
  const d=source===e?now:soon;
  if(d<1e-6)continue;
  if(scratch){
   const i=incoming.length,row=scratch.pool[i]??(scratch.pool[i]={owner:0,x:0,y:0,pressure:0});
   row.owner=e.owner;row.x=(source.x-point.x)/d;row.y=(source.y-point.y)/d;row.pressure=pressure;
   incoming.push(row);
  }else incoming.push({owner:e.owner,x:(source.x-point.x)/d,y:(source.y-point.y)/d,pressure});
 }
 const risk=maxEncirclementPair(incoming,scratch?.sorted);
 if(scratch)scratch.sorted.length=0;
 if(!risk)return 0;
 // Close, visible allies partially mitigate exposure, never erase it.
 let support=0;
 for(const ally of context.allies){
  if(outsideEnvelope(point,ally,111))continue;
  const d=distance(point,ally);
  if(d<110&&clearLine(point,ally,context.arena))support+=clamp(1-d/110,0,1)*.2;
 }
 return risk*(1-Math.min(.35,support));
}

// Utility movement is deterministic, shares the existing targeting weights, and
// consumes its own cooldown. Terrain still blocks every movement technique.
// Shared movement policy: the same ten editable weights score every position.
// Chassis differ through stats and initial weights, never privileged AI branches.
// Only reuse within a synchronous candidate sweep; subsequent actors may change live state.
export function positionScoreContext(state,u,enemies){
 const allies=state.units.filter(a=>a.hp>0&&a.owner===u.owner&&a!==u);
 const focused=new Set(enemies.map(e=>e.focus));
 const proximity=allies.length>=8&&allies.filter(a=>!focused.has(a.id)).length>=8?createOrderedProximity(enemies,{minimum:48,minSpan:720}):null;
 const threatenedAllies=allies.filter(a=>focused.has(a.id)||(proximity?
  proximity.indices(a,66).some(i=>distance(enemies[i],a)<65):
  enemies.some(e=>!outsideEnvelope(e,a,66)&&distance(e,a)<65)));
 const enemyForecast=enemies.map(e=>{
  const es=stats(e),intent=e.intent||{x:0,y:0};
  const envelope=Math.max(90,es.range+es.radius+35,es.range+80,es.range)+1;
  const future={x:e.x+intent.x*es.speed*.45,y:e.y+intent.y*es.speed*.45};
  return {e,es,envelope,future,stationary:enemies.length>=48&&future.x===e.x&&future.y===e.y,aimed:e.focus===u.id?1.25:1,forecastVisible:undefined};
 });
 const coordinators=allies.filter(a=>coordinationStacks(a)>0).sort((a,b)=>coordinationStacks(b)-coordinationStacks(a)||a.id-b.id);
 // Yielding uses a stationary forecast for this synchronous score sweep.
 const mySafety=u.chassis.weights.safety||0,yieldingAllies=[];
 for(const ally of allies){
  const yielding=Math.max(0,mySafety-(ally.chassis.weights.safety||0));
  if(!yielding)continue;
  const ast=stats(ally),intent=ally.intent||{x:0,y:0};
  yieldingAllies.push({ally,yielding,radius:ast.radius,now:distance(u,ally),nextAlly:{x:ally.x+intent.x*ast.speed*.35,y:ally.y+intent.y*ast.speed*.35}});
 }
 return {allies,threatenedAllies,enemyForecast,yieldingAllies,coordinator:coordinators[0]};
}
// Candidate sweeps stay within a conservative square around the actor.
// Remove only rows that cannot contribute at any point in that square.
// The extra margin covers boundary rounding; unknown/nonfinite rows survive.
export function boundMovementScoreContexts(u,st,radius,position,encirclement){
 if(!Number.isFinite(radius)||radius<0||!Number.isFinite(u.x)||!Number.isFinite(u.y))return {position,encirclement};
 const padding=radius+2,safetyCap=Math.max(145,st.range*.95);
 if(position.enemyForecast.length>=24){
  const enemyForecast=position.enemyForecast.filter(({e,es,future,envelope})=>{
   const bound=Math.max(safetyCap+1,envelope)+padding;
   return !Number.isFinite(es.damage)||!outsideEnvelope(u,e,bound)||!outsideEnvelope(u,future,bound);
  });
  if(enemyForecast.length!==position.enemyForecast.length)position={...position,enemyForecast};
 }
 if(encirclement?.threats.length>=24){
  const threats=encirclement.threats.filter(({e,reach,future})=>!outsideEnvelope(u,e,reach+96+padding)||!outsideEnvelope(u,future,reach+96+padding));
  const allies=encirclement.allies.filter(a=>!outsideEnvelope(u,a,111+padding));
  if(threats.length!==encirclement.threats.length||allies.length!==encirclement.allies.length)encirclement={...encirclement,threats,allies};
 }
 // Index only the retained synchronous sweep, and only in spread-out groups.
 // Nonfinite damage rows must reach the original arithmetic.
 if(position.enemyForecast.length>=48&&position.enemyForecast.every(row=>Number.isFinite(row.es.damage))){
  const query=createEnvelopeQuery(position.enemyForecast,row=>Math.max(safetyCap+1,row.envelope));
  if(query)position={...position,enemyQuery:query};
 }
 if(encirclement){
  const query=createEnvelopeQuery(encirclement.threats,row=>row.reach+96);
  if(query)encirclement={...encirclement,threatQuery:query};
 }
 return {position,encirclement};
}

export function positionScore(state,u,target,point,st,enemies,encirclement=encirclementContext(state,u,enemies),context=positionScoreContext(state,u,enemies),knownDistance,knownOriginDistance,knownRisk){
 const w=u.chassis.weights,{allies,threatenedAllies,enemyForecast,yieldingAllies,coordinator}=context;
 const d=knownDistance??distance(point,target),old=knownOriginDistance??distance(u,target),visible=attackLine(point,target,state.arena,st);
 // Anticipate where enemies are headed, rather than only where they stand.
 // Intent is captured before any unit moves this tick, so evaluation is order-independent.
 // Maintain the original arithmetic order of every sum, sharing distance
 // results and eliminating transient per-position forecast arrays.
 let nearest=Infinity,threat=0,approachingThreat=0,pressure=0,isolated=true;
 const safetyCap=Math.max(145,st.range*.95);
 for(const row of (context.enemyQuery?.(point)??enemyForecast)){
  const {e,es,future,aimed,envelope,stationary}=row;
  // All terms for a distant enemy are exactly zero or saturated. Preserve
  // global target eligibility; this only culls zero-contribution position terms.
  const bound=Math.max(safetyCap+1,envelope);
  if(Number.isFinite(es.damage)&&outsideEnvelope(point,e,bound)&&outsideEnvelope(point,future,bound))continue;
  const now=distance(point,e),soon=stationary&&e.x===future.x&&e.y===future.y?now:distance(point,future);
  const exposure=Math.max(0,1-Math.min(now,soon)/Math.max(1,es.range+es.radius+35));
  nearest=Math.min(nearest,now,soon);
  threat+=exposure*es.damage/25*aimed;
  approachingThreat+=(soon<now-3?Math.max(0,1-soon/Math.max(90,es.range+80))*.65:0)*es.damage/25;
  // The enemy-to-forecast terrain line is identical for every candidate.
  if(!(now>Math.max(1,es.range)&&soon>Math.max(1,es.range))&&!(e.hp<=0)){
   if(row.forecastVisible===undefined)row.forecastVisible=clearLine(e,future,state.arena);
   pressure+=encounterPressure(state,u,point,e,es,now,soon,future,row.forecastVisible);
  }
  if(e!==target&&!(now>90))isolated=false;
 }
 let allyDistance=allies.length?Infinity:120,protectionDistance=threatenedAllies.length?Infinity:120;
 for(const a of allies)if(!outsideEnvelope(point,a,Math.min(180,allyDistance)+1))allyDistance=Math.min(allyDistance,distance(point,a));
 for(const a of threatenedAllies)if(!outsideEnvelope(point,a,Math.min(180,protectionDistance)+1))protectionDistance=Math.min(protectionDistance,distance(point,a));
 const ideal=st.range*.85;
 const rangeFit=1-Math.min(1,Math.abs(d-ideal)/Math.max(35,st.range*.55));
 const attack=visible&&d<=st.range?1:0;
 const features={
  kill:(1-healthFraction(target))*(attack?.9:.3),
  damage:attack?1:.12,
  threat:-(threat+approachingThreat)*.5, // incoming and imminent exposure
  distance:1-Math.min(1,d/300),
  allyProximity:1-Math.min(1,allyDistance/180),
  safety:Math.min(1,nearest/Math.max(145,st.range*.95))-(threat+approachingThreat)*.55,
  protection:threatenedAllies.length?1-Math.min(1,protectionDistance/180):0,
  ability:(u.cd<=0&&attack?1:0)+(st.dash&&d>st.range&&d<st.range+100?.2:0),
  isolation:isolated?.6:0,
  preferredRange:rangeFit
 };
 features.threat=-pressure*.5;
 features.safety-=.12*approachingThreat;
 features.safety-=1.5*(knownRisk??encirclementRisk(encirclement,point));
 let score=0;
 for(const k of METRICS)score+=(w[k]||0)*(features[k]||0);
 // More safety-conscious allies yield space to teammates who prefer taking risks.
 // The preference is relative: a bold ranged build may stand its ground.
 // A coordinator attracts teammates toward a formation radius without overriding terrain or evasion.
 const myWeight=coordinationStacks(u);
 if(coordinator&&!attack&&(coordinationStacks(coordinator)>myWeight||(coordinationStacks(coordinator)===myWeight&&coordinator.id<u.id))){
  const desired=st.radius+radiusOf(coordinator)+55;
  const excess=Math.max(0,distance(point,coordinator)-desired);
  score-=.65*coordinationStacks(coordinator)*Math.min(2,excess/100);
 }
 for(const {ally,yielding,radius,now,nextAlly} of yieldingAllies){
  const buffer=st.radius+radius+26;
  // Both yielding terms are zero outside their respective bounds.
  const bound=Math.max(buffer+1,now<buffer+18?now+1:0);
  if(outsideEnvelope(point,ally,bound)&&outsideEnvelope(point,nextAlly,buffer+1))continue;
  const separation=distance(point,ally);
  const predicted=distance(point,nextAlly);
  score-=yielding*.85*Math.max(0,1-Math.min(separation,predicted)/buffer);
  if(now<buffer+18&&separation<now)score-=yielding*.22*(now-separation)/Math.max(1,st.speed*STEP);
 }
 // Small inertial preference avoids jitter and keeps neutral weights functional.
 score+=.08*(d<old?1:0)-.03*distance(u,point)/Math.max(1,st.speed);
 return score+terrainPositionValue(state,u,point)+terrainDisplacementValue(state,u,point,target,st);
}
// Deliberate holding is a tactical option, not an inactivity timer.
// Only favor it when combat is available here or an opponent is actually
// advancing into this position. A distant or stationary enemy must be pursued.
export function holdingOpportunity(state,u,target,st,enemies){
 const d=distance(u,target),visible=attackLine(u,target,state.arena,st);
 if(!visible||terrainRecoveryActive(state,u,target))return 0;
 const targetRadius=radiusOf(target);
 // An enemy's collision radius is not attack access: attack initiation in
 // tick() requires center distance <= st.range. Otherwise two melee fighters
 // can both 'hold' a position where neither is actually able to attack.
 const striking=d<=st.range;
 const desired=st.range*.82;
 // Standing in melee range is useful; ranged fighters threatened at point
 // blank range must remain free to seek a safer firing position.
 const tooClose=u.type==='ranged'&&d<desired*.65;
 const incoming=enemies.some(e=>e.hp>0&&e!==target&&distance(u,e)<stats(e).range+radiusOf(u)+12);
 if(tooClose||incoming)return 0;
 let approach=0;
 if(!striking&&d<st.range+targetRadius+110){
  const history=(target.motion||[]).filter(p=>p.time>=state.time-.65);
  let vx=0,vy=0;
  if(history.length>1){
   const first=history[0],last=history[history.length-1],elapsed=last.time-first.time;
   if(elapsed>.05){vx=(last.x-first.x)/elapsed;vy=(last.y-first.y)/elapsed}
  }else if(target.moveDecision){
   const dir=target.moveDecision;
   vx=dir.x*stats(target).speed;vy=dir.y*stats(target).speed;
  }
  const toward=((u.x-target.x)*vx+(u.y-target.y)*vy)/Math.max(1,d);
  const future={x:target.x+vx*.9,y:target.y+vy*.9};
  const futureD=distance(u,future);
  if(toward>stats(target).speed*.18&&futureD<=st.range+targetRadius+20)
   approach=Math.min(1,(d-futureD)/Math.max(1,stats(target).speed*.5));
 }
 if(!striking&&!approach)return 0;
 const exposed=enemies.some(e=>e.hp>0&&e!==target&&
  clearLine(e,u,state.arena)&&distance(e,u)<=stats(e).range+radiusOf(u));
 const exposedPenalty=exposed?.2:0;
 const inRangeBonus=striking?.23:0;
 const incomingBonus=approach*.5;
 const stableBonus=(u.previouslyHolding? .12:0);
 // Standing in the wrong range isn't a good defensive position.
 const tooNear=striking&&d<Math.min(desired*.55,radiusOf(u)+targetRadius+5);
 // Holding must not override deliberately extreme targeting weights: a
 // distance-focused fighter can press forward, a safety-focused one retreat.
 const w=u.chassis.weights;
 const preferenceScale=1+Math.max(0,(w.distance||0)-1)*.75+
  Math.max(0,(w.safety||0)-1)*.75;
 return Math.max(0,inRangeBonus+incomingBonus+stableBonus-exposedPenalty-(tooNear?.17:0))/preferenceScale*(1+Math.min(1,(u.chassis.mods.patience||0)*.3));
}
// Support a real ally engagement, not merely an ally having selected a target.
// In particular, a distant team with reciprocal target focus must still pursue
// normally instead of treating everyone else as already engaged.
export function cooperativeEngagement(state,u,st,enemies){
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 if(!allies.length||u.attack||u.followthroughCommit?.until>state.time||
    u.disengageUntil>state.time)return null;
 // No coordination override for a fighter already able to attack something.
 if(enemies.some(e=>attackLine(u,e,state.arena,st)&&
    distance(u,e)<=st.range))return null;
 const wasIdle=u.supportNavigation!=null||u.previouslyHolding||u.holdingPosition||
  (!u.moveDecision?.x&&!u.moveDecision?.y)||
  recentMovement(u,state.time)<Math.max(2,st.speed*.08);
 if(!wasIdle)return null;
 const options=[];
 for(const ally of allies){
  const enemy=enemies.find(e=>e.id===ally.focus);
  if(!enemy)continue;
  const ast=stats(ally),d=distance(ally,enemy);
  const visible=clearLine(ally,enemy,state.arena);
  const attacking=!!ally.attack||(ally.lastAttackAt!=null&&state.time-ally.lastAttackAt<1.1);
  const inReach=visible&&d<=ast.range+radiusOf(enemy)+10;
  const intent=ally.moveDecision||{x:0,y:0};
  const pursuit=(enemy.x-ally.x)*intent.x+(enemy.y-ally.y)*intent.y;
  const activelyClosing=visible&&d<290&&pursuit>Math.max(8,d*.2);
  if(!attacking&&!inReach&&!activelyClosing)continue;
  const dx=(enemy.x-ally.x)/Math.max(1,d),dy=(enemy.y-ally.y)/Math.max(1,d);
  const side=(u.id+ally.id)%2?1:-1;
  const screen=st.hp>=ast.hp*1.12&&st.range<ast.range*.9;
  let point;
  if(screen){
   const forward=Math.min(85,Math.max(34,d*.45));
   point={x:ally.x+dx*forward,y:ally.y+dy*forward};
  }else{
   const reach=Math.max(st.radius+radiusOf(enemy)+7,st.range*.78);
   const flank=Math.min(42,Math.max(23,st.radius+ast.radius+5));
   point={x:enemy.x-dx*reach-dy*side*flank,
    y:enemy.y-dy*reach+dx*side*flank};
  }
  const r=st.radius+3;
  point.x=clamp(point.x,20+r,arenaRight(state.arena)-r);point.y=clamp(point.y,20+r,arenaBottom(state.arena)-r);
  if(terrainLayer(state.arena,'voluntary').some(o=>rectHit(point.x,point.y,r+2,o)))continue;
  // Avoid forming a pile or abandoning an active personal engagement.
  const crowded=allies.filter(a=>a!==ally&&a.supportingAlly===ally.id&&distance(a,point)<65).length;
  const score=(attacking?3:inReach?2:1)+
    (screen&&ally.type==='ranged'?1:0)-
    distance(u,point)*.005-crowded*1.7;
  options.push({allyId:ally.id,enemyId:enemy.id,point,
   mode:screen?'screen':'support',score});
 }
 options.sort((a,b)=>b.score-a.score||a.allyId-b.allyId);
 return options[0]||null;
}
