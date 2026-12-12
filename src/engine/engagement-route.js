import {capabilityPolicy,hasReasoning} from './reasoning-capabilities.js?v=engine-360-r16';
// Shared, bounded appraisal of attack-access destinations and walking cost.
// A utility must improve the route to a usable position, not merely shorten
// Euclidean distance to an opponent. No changes to physical action rules.
import {objectiveCompetence} from './tactical-appraisal.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {navigationPath,navigationCost,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
export const routeAppraisalEnabled=s=>s.utilityRouteAppraisal!==false&&!s.mobilityTimingExperiment&&(s.aiExperiment??'production')==='production';
const denseRoute=(s,u)=>capabilityPolicy(s)?hasReasoning(s,u,'routeRefinement'):objectiveCompetence(u).routePlanning>0;
const copy=p=>({x:p.x,y:p.y});
const legal=(arena,p,r)=>p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&physicalLineClear(p,p,arena,r,true);
export const attackAccess=(s,p,target,st)=>distance(p,target)<=st.range&&attackLine(p,target,s.arena,st);
export function engagementPoints(u,target,st,{dense=false}={}){
 const ideal=Math.max(radiusOf(u)+radiusOf(target)+4,st.range*.78),points=[];
 const n=dense?16:8,heading=Math.atan2(u.y-target.y,u.x-target.x);
 for(let i=0;i<n;i++){
  // Check the near side first, then other sides of the opponent.
  const offset=i===0?0:(i%2?1:-1)*Math.ceil(i/2)*Math.PI*2/n;
  const a=dense?i*Math.PI/8:heading+offset;
  for(const scale of dense?[1,.75]:[1])points.push({x:target.x+Math.cos(a)*ideal*scale,y:target.y+Math.sin(a)*ideal*scale});
 }
 return points;
}
export function needsEngagementRoute(state,u,target,st,from=u){
 if(!routeAppraisalEnabled(state)||!terrainLayer(state.arena,'voluntary').length)return false;
 if(attackAccess(state,from,target,st))return false;
 const d=distance(from,target),gap=Math.max(radiusOf(u)+radiusOf(target)+4,st.range*.78);
 const p=d>gap?{x:target.x+(from.x-target.x)*gap/d,y:target.y+(from.y-target.y)*gap/d}:from;
 return !attackLine(from,target,state.arena,st)||!physicalLineClear(from,p,state.arena,radiusOf(u)+3,true);
}
const routeCost=(state,u,from,path)=>navigationCost(from,path,state.arena,{damageWeight:u.chassis.passives.includes('wake')?0:2});
export function engagementRoute(state,u,target,st,from=u,{preferred=null}={}){
 if(attackAccess(state,from,target,st))return {point:copy(from),path:[],cost:0};
 const r=radiusOf(u)+3,arena=state.arena;
 const candidates=[...(preferred?[preferred]:[]),...engagementPoints(u,target,st,{dense:denseRoute(state,u)})];
 let best=null;
 for(const p of candidates){
  if(!legal(arena,p,r)||!attackAccess(state,p,target,st))continue;
  const lower=distance(from,p);
  if(best&&lower>=best.cost)continue;
  const path=navigationPath(from,p,arena,r,{damageWeight:u.chassis.passives.includes('wake')?0:2});
  if(!path)continue;
  const cost=routeCost(state,u,from,path)+groundDanger(state,u,p,1)*2;
  if(!best||cost<best.cost)best={point:copy(p),path,cost};
 }
 return best;
}
// A short cache avoids repeated graph searches while the same fighter
// evaluates several bursts. It is never used to authorize a landing.
export function cachedEngagementRoute(state,u,target,st){
 const old=u.utilityEngagementRoute,dense=denseRoute(state,u);
 if(old&&(!capabilityPolicy(state)||old.dense===dense)&&old.targetId===target.id&&old.arena===state.arena&&old.until>state.time&&distance(old.origin,u)<12&&distance(old.target,target)<12)return old.route;
 const preferred=u.navigation?.targetId===target.id?u.navigation.destination:null;
 const route=engagementRoute(state,u,target,st,u,{preferred});
 u.utilityEngagementRoute={...(capabilityPolicy(state)?{dense}:{}),targetId:target.id,arena:state.arena,origin:copy(u),target:copy(target),until:state.time+.3,route};
 return route;
}
export function routeReachTime(state,u,from,target,st,reference=null){
 if(attackAccess(state,from,target,st))return 0;
 if(!reference&&!needsEngagementRoute(state,u,target,st,from))return Math.max(0,distance(from,target)-st.range)/Math.max(1,st.speed);
 const route=reference?.point&&attackAccess(state,reference.point,target,st)?
  (()=>{const path=navigationPath(from,reference.point,state.arena,radiusOf(u)+3,{damageWeight:u.chassis.passives.includes('wake')?0:2});return path?{cost:routeCost(state,u,from,path)+groundDanger(state,u,reference.point,1)*2}:null;})():engagementRoute(state,u,target,st,from);
 return route?route.cost/Math.max(1,st.speed):Infinity;
}
// Offer bounded bursts towards the next reachable route segment, including
// short steps at corners. Every point is still revalidated by the executor.
export function routeBurstPoints(state,u,target,st,range){
 if(!needsEngagementRoute(state,u,target,st)||range<4)return [];
 const route=cachedEngagementRoute(state,u,target,st);
 if(!route?.path.length)return [];
 const out=[],r=radiusOf(u)+3;
 const waypoint=route.path.find(p=>distance(u,p)>2);
 if(!waypoint)return [];
 const angle=Math.atan2(waypoint.y-u.y,waypoint.x-u.x),len=Math.min(range,distance(u,waypoint));
 const specialized=denseRoute(state,u);
 for(const off of specialized?[0,.25,-.25,.55,-.55,.85,-.85]:[0,.25,-.25,.55,-.55])for(const scale of specialized?[1,.65,.4]:[1,.65]){
  const p={x:u.x+Math.cos(angle+off)*len*scale,y:u.y+Math.sin(angle+off)*len*scale};
  if(distance(u,p)>=4&&legal(state.arena,p,r)&&physicalLineClear(u,p,state.arena,r,true))out.push(p);
 }
 return out;
}
