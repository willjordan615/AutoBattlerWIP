import {reactiveIntercept} from './intercept.js?v=engine-360-r16';
import {UTILITY_MOVE_SCALE,radiusOf} from './config.js?v=engine-360-r16';
import {routeAppraisalEnabled,needsEngagementRoute,routeBurstPoints} from './engagement-route.js?v=engine-360-r16';
import {terrainUtilityClear,recordTerrainTransit,terrainTransitBenefit,groundDanger,unimpededTerrainSpeed} from './terrain-mobility.js?v=engine-360-r16';
import {movementLine,clearLine,attackLine,distance,bound} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {utilityRechargeSeconds} from './tactical-appraisal.js?v=engine-360-r16';
import {opportunitiesEnabled,conservativeOpportunities} from './opportunity-recognition.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {positionScore,positionScoreContext,encirclementContext} from './positioning.js?v=engine-360-r16';
import {timingMode,evaluateUtilityWindow,timingCooldown,legalBalancedLanding} from './utility-timing.js?v=engine-360-r16';
import {revisedMode,flankDestinations,dashEscapeDestinations,resetUtilityRoute} from './utility-revisions.js?v=engine-360-r16';

// Utility upgrades add a second use window, not a stronger teleport.
export function utilityCooldown(base,copies){return base/Math.min(2,Math.max(1,copies||1))}
export function utilityMove(state,u,target,st,dt,enemies,context){
 if(u.suppressedUntil>state.time||u.stasisUntil>state.time||u.cast)return false;
 const cds=u.mobilityCd||(u.mobilityCd={}),now=state.time,burst=st.speed*.4*UTILITY_MOVE_SCALE;
 // A second copy provides twice the use frequency without longer teleports.
 const ready=key=>(cds[key]||0)<=now;
 const strength=key=>Math.min(1,st[key]||0);
 if(u.revisedMobilityAt===now||u.evadingUntil>now&&timingMode(state,u,'dodge')==='balanced')return false;
 if(!['dash','backstep','flank','intercept'].some(k=>st[k]&&ready(k)&&timingMode(state,u,k)!=='off'))return false;
 const recognition=opportunitiesEnabled(state,u,'mobility'),beforeAttack=recognition&&context.opportunityBeforeAttack;
 if(beforeAttack&&(!st.flank||!ready('flank')||timingMode(state,u,'flank')!=='balanced'||target.hp<=Math.max(1,st.damage-stats(target).defense)))return false;
 // All offers are scored before any displacement. Build the static forecast
 // once, and defer the baseline until a real candidate needs it.
 let encirclement,position,base;
 const scoreAt=(aimed,p)=>{
  if(!position){encirclement=encirclementContext(state,u,enemies);position=positionScoreContext(state,u,enemies);}
  return positionScore(state,u,aimed,p,st,enemies,encirclement,position);
 };
 const baseline=()=>base??=scoreAt(target,u);
 const d=distance(u,target),dx=(target.x-u.x)/Math.max(1,d),dy=(target.y-u.y)/Math.max(1,d);
 const proposals=[];
 const offer=(key,point,dist,cooldown,options={})=>{
  const mode=timingMode(state,u,key);
  if(beforeAttack&&key!=='flank')return;
  if(mode==='off'||!st[key]||!ready(key))return;
  const length=distance(u,point);
  if(length<1)return;
  const step=Math.min(['dash','backstep','dodge'].includes(key)?unimpededTerrainSpeed(u,dist):dist,length);
  const p={x:u.x+(point.x-u.x)/length*step,y:u.y+(point.y-u.y)/length*step};
  if(!(state.arena.terrain?.length?terrainUtilityClear(state,u,p,key):movementLine(u,p,state.arena,radiusOf(u)+3))||mode==='balanced'&&!legalBalancedLanding(state,u,p,key))return;
  if(recognition&&groundDanger(state,u,p,.8)>Math.max(1,groundDanger(state,u,u,.8)*.5,u.hp*.06))return;
  const aimed=options.aimTarget||target;
  const score=scoreAt(aimed,p)+terrainTransitBenefit(state,u,p,key);
  if(mode!=='legacy'&&(!(key==='dash'&&revisedMode(mode))||recognition&&!conservativeOpportunities(state)&&mode==='balanced'||options.route||mode==='balanced'&&routeAppraisalEnabled(state)&&needsEngagementRoute(state,u,target,st))){
   const result=evaluateUtilityWindow(state,u,aimed,st,enemies,key,p,{mode,positionGain:score-baseline(),ally:options.ally,aggressor:options.aggressor});
   if(!result.accepted)return;
   proposals.push({key,p,score:baseline()+Math.max(.02,result.priority),cooldown,options,timing:result});
  }else proposals.push({key,p,score,cooldown,options});
 };
 // Intercept is the only consumer of the enemy-by-ally candidate set.
 const interceptMode=timingMode(state,u,'intercept');
 const canIntercept=!reactiveIntercept(state,u)&&st.intercept&&ready('intercept')&&interceptMode!=='off'&&context.endangeredAllies.length;
 let candidates=[];
 if(canIntercept){
  const allies=state.units.filter(a=>a.hp>0&&a.owner===u.owner&&a!==u);
  // Intercept the aggressor, not the ally being defended. Preserve ranking and
  // the fallback to a nearby aggressor for the historical utility policies.
  candidates=enemies.flatMap(e=>allies.map(a=>({
   enemy:e,ally:a,explicit:e.focus===a.id,proximity:distance(e,a)
  })).filter(pair=>pair.explicit||pair.proximity<65))
  .sort((a,b)=>Number(b.explicit)-Number(a.explicit)||a.proximity-b.proximity||distance(u,a.enemy)-distance(u,b.enemy)||a.enemy.id-b.enemy.id)
  .filter(pair=>distance(u,pair.enemy)>st.range*.6&&distance(u,pair.enemy)<260);
  for(const intercept of (interceptMode==='balanced'?candidates.filter(p=>p.explicit).slice(0,4):candidates.slice(0,1)))offer('intercept',intercept.enemy,burst*(.8+.2*strength('intercept')),5,{urgent:true,allyId:intercept.ally.id,ally:intercept.ally,aggressor:intercept.enemy});
 }
 // Dodge is an emergency reaction, handled before routine utility movement.
 if(!revisedMode(timingMode(state,u,'backstep'))&&(context.close.length>0||context.melee.length>0)&&d<Math.max(85,st.range*.8))offer('backstep',{x:u.x-dx*110,y:u.y-dy*110},burst*(.75+.2*strength('backstep')),4.5);
 if(context.engaging&&d<st.range+190)offer('dash',{x:target.x-dx*Math.max(10,st.range*.7),y:target.y-dy*Math.max(10,st.range*.7)},burst*(1+.35*strength('dash')),5);
 if(!revisedMode(timingMode(state,u,'flank'))&&d>st.range*.7&&d<st.range+100&&clearLine(u,target,state.arena))for(const side of [-1,1])offer('flank',{x:target.x-dx*st.range-side*dy*(35+strength('flank')*12),y:target.y-dy*st.range+side*dx*(35+strength('flank')*12)},burst*(.65+.2*strength('flank')),4);
 // Route-aware Dash and Intercept can use the accessible side of a wall,
 // including partial bursts near corners. Preserve ability ranges and costs.
 if(!beforeAttack&&routeAppraisalEnabled(state)&&now>=(u.utilityRouteCheck||0)){
  u.utilityRouteCheck=now+.20;
  if(!beforeAttack&&st.dash&&ready('dash')&&timingMode(state,u,'dash')==='balanced'&&d<st.range+220){
   const range=unimpededTerrainSpeed(u,burst)*1.35;
   for(const p of routeBurstPoints(state,u,target,st,range))offer('dash',p,burst*1.35,5,{route:true});
   // Search actual accessible alternatives, not just the currently selected target.
   if(recognition&&!enemies.some(e=>distance(u,e)<=st.range&&attackLine(u,e,state.arena,st))&&!(u.tauntedUntil>now)){
    const alternate=enemies.filter(e=>e!==target&&distance(u,e)<=st.range+range+8).sort((a,b)=>distance(u,a)-distance(u,b)||a.id-b.id).slice(0,2);
    for(const e of alternate){
     const gap=distance(u,e);if(gap<1)continue;
     const length=Math.min(range,Math.max(0,gap-st.range*.82));
     const p={x:u.x+(e.x-u.x)*length/gap,y:u.y+(e.y-u.y)*length/gap};
     if(distance(p,e)<=st.range&&attackLine(p,e,state.arena,st))offer('dash',p,burst*1.35,5,{route:true,aimTarget:e,opportunity:true});
    }
   }
  }
  if(canIntercept&&interceptMode==='balanced'){
   for(const pair of candidates.filter(p=>p.explicit).slice(0,2))
    for(const p of routeBurstPoints(state,u,pair.enemy,st,burst).slice(0,6))
     offer('intercept',p,burst,5,{route:true,urgent:true,allyId:pair.ally.id,ally:pair.ally,aggressor:pair.enemy});
  }
 }
 // A dash may be worth spending on a safer route even without an imminent
 // attack. Keep the same cooldown, range, collision and landing restrictions.
 if(st.dash&&ready('dash')&&timingMode(state,u,'dash')!=='off'&&(state.arena.terrain?.length||groundDanger(state,u)>0)){
  const travel=unimpededTerrainSpeed(u,burst)*1.35;
  const goal=u.terrainGoal?.path?.[0]||u.terrainGoal?.point||target;
  const heading=Math.atan2(goal.y-u.y,goal.x-u.x);
  for(const offset of [0,.5,-.5,1,-1,Math.PI]){
   const p={x:u.x+Math.cos(heading+offset)*travel,y:u.y+Math.sin(heading+offset)*travel};
   if(!legalBalancedLanding(state,u,p,'dash'))continue;
   const benefit=terrainTransitBenefit(state,u,p,'dash');
   if(benefit<=.1)continue;
   if(groundDanger(state,u)<=0&&distance(p,goal)>=distance(u,goal))continue;
   proposals.push({key:'dash',p,score:baseline()+benefit,cooldown:5,options:{revision:true,terrain:true}});
  }
 }
 const dashMode=timingMode(state,u,'dash'),flankMode=timingMode(state,u,'flank');
 if(st.dash&&ready('dash')&&revisedMode(dashMode))for(const v of dashEscapeDestinations(state,u,target,st,enemies,dashMode))proposals.push({key:'dash',p:v.p,score:baseline()+v.score,cooldown:5,options:{revision:true,escape:true}});
 if(st.flank&&ready('flank')&&revisedMode(flankMode))for(const v of flankDestinations(state,u,target,st,enemies,flankMode))proposals.push({key:'flank',p:v.p,score:baseline()+v.score,cooldown:4,options:{revision:true,bonusTargetId:v.targetId}});
 // Abilities are optional tools. Their projected position must beat staying
 // and ordinary walking; high Safety/Protection/etc. determines their use.
 if(!proposals.length)return false;
 const normal=u.moveDecision||{x:0,y:0};
 const walk={x:u.x+normal.x*st.speed*dt,y:u.y+normal.y*st.speed*dt};
 const threshold=Math.max(baseline(),scoreAt(target,walk))+.015;
 const eligible=beforeAttack?proposals.filter(p=>p.key==='flank'&&p.options.bonusTargetId!=null&&p.score>baseline()+.08):proposals;
 const best=eligible.sort((a,b)=>b.score-a.score)[0];
 if(!best||(!best.timing&&!best.options.urgent&&best.score<=threshold))return false;
 const ox=u.x,oy=u.y;u.x=best.p.x;u.y=best.p.y;bound(u,state.arena);recordTerrainTransit(state,u,{x:ox,y:oy},best.key);
 if(revisedMode(timingMode(state,u,best.key))){
  resetUtilityRoute(state,u,best.key);
  if(best.key==='flank')u.flankBonusPending={origin:{x:ox,y:oy},targetId:best.options.bonusTargetId,mode:timingMode(state,u,'flank')};
  if(best.options.escape)measure(state,u,'dash','escapeActivations');
 }
 measure(state,u,best.key,'activations');
 measure(state,u,best.key,'distance',Math.hypot(u.x-ox,u.y-oy));
 if(recognition){measure(state,u,'opportunity','utility:'+best.key);if(beforeAttack)measure(state,u,'opportunity','preAttackFlank');if(best.options.opportunity)measure(state,u,'opportunity','alternateDash');}
 if(best.options.route)measure(state,u,best.key,'obstacleRouteActivations');
 if(best.timing){if(best.timing.routed)measure(state,u,best.key,'routeEvaluatedActivations');measure(state,u,best.key,'estimatedSecondsSaved',best.timing.saved);measure(state,u,best.key,'estimatedPressureRelief',best.timing.relief);if(best.timing.newAccess)measure(state,u,best.key,'gainedAccess');if(best.timing.lostAccess)measure(state,u,best.key,'lostAccess');}
 cds[best.key]=now+utilityRechargeSeconds(timingCooldown(best.key,best.cooldown,timingMode(state,u,best.key)),u,best.key);
 if(best.options.evade)u.evadingUntil=now+best.options.evade;
 state.visualEvents.push({kind:'mobility',x:ox,y:oy,toX:u.x,toY:u.y,owner:u.owner,type:u.type,ability:best.key,id:u.id,...(best.key==='intercept'?{allyId:best.options.allyId}: {})});
 return true;
}
