// Experimental second pass: preserve ordinary Dash pursuit, add positioning
// escapes, award one legitimate Flank release, and reactively Backstep.
import {routeAppraisalEnabled,needsEngagementRoute,cachedEngagementRoute,routeReachTime} from './engagement-route.js?v=engine-360-r16';
import {groundDanger,terrainTransitBenefit,unimpededTerrainSpeed} from './terrain-mobility.js?v=engine-360-r16';
import {radiusOf,UTILITY_MOVE_SCALE} from './config.js?v=engine-360-r16';
import {distance,attackLine,clearLine} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {legalUtilityLanding,legalBalancedLanding,imminentUtilityDamage,balancedThreat,urgentThreatSource,pressure} from './utility-timing.js?v=engine-360-r16';
import {encirclementContext,encirclementRisk,positionScore} from './positioning.js?v=engine-360-r16';
export const revisedMode=mode=>mode==='revised'||mode==='extended'||mode==='balanced';
const landing=(state,u,p,mode,key)=>mode==='balanced'?legalBalancedLanding(state,u,p,key):legalUtilityLanding(state,u,p,key);
const incoming=(state,u,st,p,horizon,mode)=>mode==='balanced'?balancedThreat(state,u,st,p,horizon):imminentUtilityDamage(state,u,st,p,horizon);
const angle=(p,t)=>Math.atan2(p.y-t.y,p.x-t.x);
const angleGap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const canAttack=(state,p,t,st)=>t.hp>0&&distance(p,t)<=st.range&&attackLine(p,t,state.arena,st);
const polar=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
export function flankAccess(state,u,origin,point,target,st,mode='revised'){
 if(!target||target.owner===u.owner||distance(origin,point)<Math.max(10,st.radius*.7)||!canAttack(state,point,target,st))return false;
 if(u.tauntedUntil>state.time&&state.units.some(e=>e.id===u.tauntedBy&&e.hp>0)&&target.id!==u.tauntedBy)return false;
 return !canAttack(state,origin,target,st)||angleGap(angle(origin,target),angle(point,target))>=(mode==='balanced'?.42:.32);
}
export function flankDestinations(state,u,target,st,enemies,mode){
 const burst=st.speed*.4*UTILITY_MOVE_SCALE*(mode==='extended'?1.10:.85);
 const base=positionScore(state,u,target,u,st,enemies),out=[],before=pressure(state,u,u,st,enemies);
 for(const e of [target,...enemies.filter(e=>e!==target)].filter(e=>distance(u,e)<=st.range+burst)){
  if(u.tauntedUntil>state.time&&u.tauntedBy!==e.id)continue;
  const orbit=Math.max(radiusOf(u)+radiusOf(e)+5,Math.min(st.range*.83,Math.max(st.range*.55,distance(u,e))));
  if(orbit>st.range)continue;
  for(const offset of [-1.35,-.85,-.5,.5,.85,1.35]){
   const dest=polar(e,angle(u,e)+offset,orbit),d=distance(u,dest);
   const p=d>burst?polar(u,Math.atan2(dest.y-u.y,dest.x-u.x),burst):dest;
   if(!landing(state,u,p,mode,'flank')||!flankAccess(state,u,u,p,e,st,mode))continue;
   if(mode==='balanced'&&routeAppraisalEnabled(state)&&groundDanger(state,u,p,.8)>Math.max(1,groundDanger(state,u,u,.8)*.5,u.hp*.06))continue;
   const gain=positionScore(state,u,e,p,st,enemies)-base;
   const harm=pressure(state,u,p,st,enemies)-before;
   if(harm>.13||gain<-.75)continue;
   const rearGain=(angleGap(angle(p,e),e.facing||0)-angleGap(angle(u,e),e.facing||0))/Math.PI;
   const score=gain+.35+rearGain*.4-harm*2;
   if(score>.04)out.push({p,score,targetId:e.id});
  }
 }
 return out.sort((a,b)=>b.score-a.score||a.targetId-b.targetId);
}
export function dashEscapeDestinations(state,u,target,st,enemies,mode){
 const ctx=encirclementContext(state,u,enemies),risk=encirclementRisk(ctx,u);
 const before=pressure(state,u,u,st,enemies),hit=incoming(state,u,st,u,.20,mode);
 if(risk<.16&&before<.10&&hit<=0)return [];
 const burst=unimpededTerrainSpeed(u,st.speed)*.4*UTILITY_MOVE_SCALE*1.35;
 const base=positionScore(state,u,target,u,st,enemies),out=[];
 const origin=Math.atan2(target.y-u.y,target.x-u.x);
 for(const offset of [Math.PI,2.35,-2.35,1.57,-1.57,.78,-.78,0]){
  const p=polar(u,origin+offset,burst);
  if(!landing(state,u,p,mode,'dash'))continue;
  const relief=before-pressure(state,u,p,st,enemies),unpin=risk-encirclementRisk(ctx,p);
  const saved=hit-incoming(state,u,st,p,.35,mode);
  const gain=positionScore(state,u,target,p,st,enemies)-base;
  const safe=relief>(mode==='extended'?.035:.055)||unpin>(mode==='extended'?.13:.20)||saved>=Math.max(5,hit*.55);
  if(!safe||gain<-.65&&saved<u.hp*.15&&unpin<.4)continue;
  const score=gain+relief*3+unpin*1.5+Math.max(0,saved)/Math.max(15,u.hp)*1.5;
  if(score>.08)out.push({p,score});
 }
 return out.sort((a,b)=>b.score-a.score);
}
export function backstepDestination(state,u,target,st,context,mode){
 if(u.evadingUntil>state.time||mode!=='balanced'&&(u.followthroughCommit?.until>state.time||u.disengageUntil>state.time))return null;
 const danger=incoming(state,u,st,u,.20,mode)+groundDanger(state,u,u,.5);
 if(danger<=0)return null;
 const source=mode==='balanced'?urgentThreatSource(state,u,st)?.source||target:context.shots[0]?.shot||context.melee[0]||target;
 // A hazardous tile can trigger Backstep even without an incoming attack.
 if(!source)return null;
 const enemies=state.units.filter(e=>e.hp>0&&e.owner!==u.owner);
 const origin=Math.atan2(u.y-source.y,u.x-source.x);
 const travel=unimpededTerrainSpeed(u,st.speed)*.4*UTILITY_MOVE_SCALE*(mode==='extended'||mode==='balanced'?1.65:1.35);
 const productive=u.attack?.phase==='windup'&&canAttack(state,u,target,st);
 const own=productive?Math.max(1,st.damage-stats(target).defense):0;
 const cost=own*(target.hp<=own?.9:.45);
 const lethal=danger>=u.hp;
 let best=null;
 for(const offset of [0,.48,-.48,.95,-.95,1.45,-1.45])for(const fraction of mode==='balanced'?[1,.75]:[1]){
  const p=polar(u,origin+offset,travel*fraction);
  if(!landing(state,u,p,mode,'backstep'))continue;
  const after=incoming(state,u,st,p,.38,mode)+groundDanger(state,u,p,.5),saved=danger-after;
  if(saved<=0||(!lethal&&saved<=Math.max(1,cost)))continue;
  const routed=mode==='balanced'&&routeAppraisalEnabled(state)&&(needsEngagementRoute(state,u,target,st)||needsEngagementRoute(state,u,target,st,p));
  const reference=routed?cachedEngagementRoute(state,u,target,st):null;
  const reentry=routed?routeReachTime(state,u,p,target,st,reference):Math.max(0,distance(p,target)-st.range)/Math.max(1,st.speed);
  const old=routed?routeReachTime(state,u,u,target,st,reference):Math.max(0,distance(u,target)-st.range)/Math.max(1,st.speed);
  if(!Number.isFinite(reentry)&&!lethal)continue;
  const lost=Number.isFinite(reentry)?Math.max(0,reentry-Math.max(Number.isFinite(old)?old:reentry,u.cd||0)):lethal?0:Infinity;
  const gain=positionScore(state,u,target,p,st,enemies)-positionScore(state,u,target,u,st,enemies);
  const score=saved-cost+terrainTransitBenefit(state,u,p,'backstep')+Math.max(-1,Math.min(1,gain))*3-lost*3+(mode==='balanced'?fraction*.3:0);
  if((lethal||score>0)&&(!best||score>best.score))best={p,score,saved,cancel:u.attack?.phase==='windup'};
 }
 return best;
}
export function resetUtilityRoute(state,u,key){
 u.revisedMobilityAt=state.time;u.revisedMobilityKey=key;
 u.navigation=null;u.navProgress=null;u.terrainRecovery=null;u.holdingPosition=false;
 u.exposedEngagement=null;u.exposedPosition=null;
}

// Emergency displacements replace an obsolete movement commitment, rather
// than also executing its stale vector in the same tick.
export function resetEmergencyRoute(state,u,key){
 if(u.followthroughCommit){measureEmergency(state,u,key,'interruptedFollowthrough');u.followthroughCommit=null;}
 if(u.disengageUntil>state.time){u.disengageUntil=0;u.disengagePlan=null;}
 resetUtilityRoute(state,u,key);
}
function measureEmergency(state,u,key,metric){
 if(!state.moduleTelemetry)return;
 const row=((state.moduleTelemetry[u.id]||={})[key]||={});row[metric]=(row[metric]||0)+1;
}
