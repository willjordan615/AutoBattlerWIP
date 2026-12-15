import {distance,attackLine,clamp} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {forecastWalk} from './terrain-route.js?v=engine-360-r16';
import {engagementRoute,routeReachTime} from './engagement-route.js?v=engine-360-r16';
import {balancedThreat} from './utility-timing.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {weights,usable,refinedObjectives} from './objective-policy.js?v=engine-360-r16';

// Optional recovery is a shared team resource. This shared adjustment
// only discounts overlapping withdrawal when a fighter can still contribute.
// It never changes emergency escape, terrain healing, attack locks or stats.
export function optionalRecovery(p){
 return p?.kind==='recuperate'||p?.kind==='recover'&&['cover','regroup'].includes(p.terrain?.kind);
}
export function recoveryOverlapCost(state,u,st,enemies,p){
 if(state.coordinatedRecovery===false||!refinedObjectives(state)||!optionalRecovery(p)||!enemies.length)return 0;
 const allies=state.units.filter(a=>a!==u&&a.owner===u.owner&&a.hp>0);
 if(!allies.length||groundDanger(state,u,u,1)>=1||balancedThreat(state,u,st,u,.5)>=u.hp*.65)return 0;
 const priority=a=>1-a.hp/Math.max(1,a.maxHp)+(a.chassis.passives.includes('regen')?.18:0);
 const withdrawing=allies.filter(a=>!a.attack&&(optionalRecovery(a.objectivePlan)||['cover','regroup'].includes(a.terrainGoal?.kind)));
 if(!withdrawing.length)return 0;
 // Prefer the more injured or better recovering ally. A small deterministic
 // tie break avoids two identical units indefinitely deferring to each other.
 const higher=withdrawing.filter(a=>priority(a)>priority(u)+.03||Math.abs(priority(a)-priority(u))<=.03&&a.id<u.id);
 if(!higher.length)return 0;
 // If all opponents are productively occupied by other factions, recovery
 // can still be mutually beneficial. Avoid imposing a one-unit cover cap.
 const independent=enemies.every(e=>enemies.some(o=>o.id===e.focus&&o.owner!==e.owner&&o.owner!==u.owner&&usable(state,e,o,stats(e))));
 if(independent)return 0;
 // Do not penalize a ranged recovery position that retains useful access.
 if(p.kind!=='recuperate'&&p.point&&enemies.some(e=>distance(p.point,e)<=st.range&&attackLine(p.point,e,state.arena,st)))return 0;
 // Check actual reachability before reducing the optional recovery score.
 let reachable=false;
 for(const e of enemies){
  const route=engagementRoute(state,u,e,st);
  if(!route)continue;
  const f=forecastWalk(state,u,route.path);
  if(f.seconds>2||f.damage>=u.hp*.2||groundDanger(state,u,route.point,1)>=1)continue;
  if(balancedThreat(state,u,st,route.point,.45)>=u.hp*.65)continue;
  reachable=true;break;
 }
 if(!reachable)return 0;
 const otherActive=allies.length-withdrawing.length;
 const survival=clamp((u.hp/u.maxHp-.12)/.35,0,1);
 return Math.min(3.5,(otherActive===0?3.2:1.2)+.4*(higher.length-1))*survival;
}
// Optional recovery trades time away from productive engagement for relief.
// Personal Safety is a preference, not a physical restriction. In particular,
// passive regeneration occurs during ordinary movement and attacks as well.
export function recoveryAppraisal(state,u,st,enemies,p,target){
 if(state.recoveryOpportunity===false||!refinedObjectives(state)||!optionalRecovery(p)||!p.point||!target||!enemies.length)return p;
 if(groundDanger(state,u,u,1)>=1||balancedThreat(state,u,st,u,.5)>=u.hp*.65)return p;
 // A usable position need not surrender engagement at all.
 if(p.kind!=='recuperate'&&enemies.some(e=>distance(p.point,e)<=st.range&&attackLine(p.point,e,state.arena,st)))return p;
 const safety=clamp(u.chassis.weights.safety||0,0,3);
 const outward=p.terrain?.path?.length?p.terrain.path:physicalLineClear(u,p.point,state.arena,radiusOf(u)+3,true)?[p.point]:navigationPath(u,p.point,state.arena,radiusOf(u)+3);
 if(!outward)return p;
 const travel=forecastWalk(state,u,outward);
 const direct=routeReachTime(state,u,u,target,st);
 const returning=routeReachTime(state,u,p.point,target,st);
 if(!Number.isFinite(travel.seconds)||!Number.isFinite(direct)||!Number.isFinite(returning))return p;
 const lostTime=Math.max(0,travel.seconds+returning-direct);
 const near=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 const solo=!near.length&&state.units.filter(a=>a.hp>0&&a.owner!==u.owner).length===1;
 const regen=u.chassis.passives.includes('regen')?2:0;
 const es=stats(target);
 const ownDps=Math.max(1,st.damage-es.defense)/Math.max(.3,st.rate);
 const incomingDps=Math.max(1,es.damage-st.defense)/Math.max(.3,es.rate);
 const exposure=attackLine(target,u,state.arena,es)?clamp(1-Math.max(0,distance(u,target)-es.range)/(es.speed+1),0,1):0;
 const entryLoss=Math.max(0,incomingDps*exposure-regen)*Math.min(3,direct);
 // Static route and exchange estimates are deliberately bounded; neither
 // predicts opponent motion or guarantees a win.
 if(solo&&entryLoss>=u.hp*.75)return p;
 const survival=clamp((u.hp/u.maxHp-.08)/.24,0,1);
 const scale=.60+.40*safety;
 let cost=Math.min(2,lostTime*.5)*survival/(.75+safety*.45);
 let advantage=0;
 if(solo){
  const enemyRegen=target.chassis.passives.includes('regen')?2:0;
  const duration=target.hp/Math.max(1,ownDps-enemyRegen);
  const margin=u.hp-entryLoss-Math.max(0,incomingDps-regen)*duration;
  const remaining=Math.max(0,30-state.time);
  const canContribute=direct+Math.max(.2,u.cd||0)<remaining;
  advantage=canContribute?clamp((margin/u.maxHp+.12)*3,0,1):0;
  const cannotOvertake=(u.hp+regen*remaining)/u.maxHp<target.hp/target.maxHp;
  // Waiting can be valuable when it preserves placement, but not when
  // healing alone cannot improve the result and engagement is feasible.
  cost+=survival*(advantage*1.55+(canContribute&&cannotOvertake?.75:0))/(.75+safety*.45);
 }
 let adjustment=(p.score*(scale-1)-cost)*survival;
 let recoveryWindow=null,pressureAdvantage=null;
 if(state.recoveryOpportunityPolicy!=='initial'){
  // Compare access in both directions at the proposed recovery point.
  // A slower, short-reach opponent may allow genuine recovery; losing
  // access against an opponent with greater reach is much more expensive.
  const destination={type:u.type,chassis:u.chassis,x:p.point.x,y:p.point.y};
  const enemyArrival=routeReachTime(state,target,target,destination,es);
  const rangeGap=clamp((es.range-st.range)/100,0,1);
  const speedEdge=clamp((st.speed-es.speed)/Math.max(1,es.speed),0,1);
  const shielded=!attackLine(target,p.point,state.arena,es);
  recoveryWindow=Number.isFinite(enemyArrival)?Math.max(0,enemyArrival-travel.seconds):5;
  // The point estimate understates separation for faster movers. Credit
  // a modest additional window only if the destination breaks access.
  const safeWindow=Math.min(5,recoveryWindow+(shielded?speedEdge*2:0));
  const usefulRecovery=regen>0?clamp(safeWindow/2.5,0,1):0;
  const timePressure=solo&&30-state.time<8?clamp((8-(30-state.time))/8,0,1):0;
  pressureAdvantage=rangeGap*clamp(1-speedEdge*.5,0,1);
  // Preserve the proven policy for useful recovery against short-reach
  // opponents. The stronger correction is reserved for loss of productive
  // access, particularly when a long-reach opponent can resume pressure.
  const opportunity=solo?Math.max(pressureAdvantage,advantage*.35,timePressure*.35):.2;
  const discount=clamp(opportunity*(1-.75*usefulRecovery*(1-pressureAdvantage)),0,1);
  const preference=p.score*(scale-1)*(.25+.75*discount);
  const loss=cost*discount;
  adjustment=(preference-loss)*survival;
 }
 const score=p.score+adjustment;
 return {...p,score,recoveryOpportunityCost:p.score-score,recoveryReturnSeconds:returning,recoveryAdvantage:advantage,recoveryWindow,pressureAdvantage};
}
