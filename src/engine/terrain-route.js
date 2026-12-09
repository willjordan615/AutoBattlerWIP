// Bounded time-aware overlay on the static graph: walk or one deliberate
// Dash. Reactive Backstep/Dodge remain contingent on an actual threat.
import {radiusOf,UTILITY_MOVE_SCALE} from './config.js?v=engine-360-r16';
import {distance,bound} from './geometry.js?v=engine-360-r16';
import {stats,resolveResistance} from './stats.js?v=engine-360-r16';
import {runtimeTerrainLayers,terrainActive,terrainInterval} from './terrain.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {wakeSafe,recordTerrainTransit,unimpededTerrainSpeed,groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {legalBalancedLanding,timingMode,timingCooldown} from './utility-timing.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
const copy=p=>({x:p.x,y:p.y});
const inside=(p,o)=>p.x>=o.x&&p.x<=o.x+o.w&&p.y>=o.y&&p.y<=o.y+o.h;
const legal=(arena,p,r)=>p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&physicalLineClear(p,p,arena,r,true);
const dashRange=u=>unimpededTerrainSpeed(u,stats(u).speed)*.4*UTILITY_MOVE_SCALE*1.35;
export function forecastWalk(state,u,path,from=u,start=state.time){
 const layers=runtimeTerrainLayers(state.arena),speed=Math.max(1,unimpededTerrainSpeed(u,stats(u).speed));
 let seconds=0,damage=0,protectedSeconds=0,a=from;
 for(const b of path){
  const d=distance(a,b),n=Math.max(1,Math.ceil(d/8));
  for(let i=0;i<n;i++){
   const f=(i+.5)/n,p={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
   const zones=(layers?.regions||[]).filter(o=>inside(p,o));
   let scale=1;
   for(const o of zones)if(terrainActive(o,start+seconds)){
    const m=o.speedMultiplier;scale*=m<1?1-(1-m)*(1-resolveResistance(u)):m;
   }
   const dt=d/n/speed/Math.max(.01,scale),time=start+seconds+dt*.5;
   const active=zones.filter(o=>terrainActive(o,time));
   if(active.some(o=>o.lethal))return {seconds:Infinity,damage:Infinity,protectedSeconds};
   const ground=active.reduce((sum,o)=>sum+o.damagePerSecond,0)+(state.zones||[]).reduce((sum,z)=>sum+(!z.slow&&z.owner!==u.owner&&z.until>time&&distance(p,z)<z.radius+radiusOf(u)?z.dps:0),0);
   if(ground>0&&wakeSafe(state,u,p,start+seconds+dt))protectedSeconds+=dt;
   else damage+=ground*dt;
   seconds+=dt;
  }
  a=b;
 }
 return {seconds,damage,protectedSeconds};
}
const cost=(u,f)=>f.seconds+f.damage/12*(1.5+2*(1-u.hp/Math.max(1,u.maxHp)));
const walk=path=>path.map(point=>({kind:'walk',point:copy(point)}));
const eligible=(state,u)=>u.chassis.mods.dash>0&&!state.mobilityTimingExperiment&&timingMode(state,u,'dash')==='balanced';
export function planTerrainRoute(state,u,goal){
 const arena=state.arena,layers=runtimeTerrainLayers(arena),r=radiusOf(u)+3;
 const patches=(state.zones||[]).filter(z=>z.slow&&z.owner===u.owner&&z.until>state.time);
 if(!layers&&!patches.length)return null;
 if(!legal(arena,goal,r))return null;
 const path=(a,b)=>distance(a,b)<.01?[]:navigationPath(a,b,arena,r,{damageWeight:u.chassis.passives.includes('wake')?0:2});
 let best=null;
 const offer=(steps,f,extra=0)=>{
  const value=cost(u,f)+extra;
  if(f.damage>=u.hp*.8||!Number.isFinite(value))return;
  if(!best||value<best.cost-.08)best={steps,forecast:f,cost:value,goal:copy(goal)};
 };
 const offerWalk=p=>{if(p)offer(walk(p),forecastWalk(state,u,p));};
 offerWalk(path(u,goal));
 if(physicalLineClear(u,goal,arena,r,true))offerWalk([goal]);
 for(const z of patches.slice().sort((a,b)=>distance(u,a)-distance(u,b)).slice(0,4)){
  if(legal(arena,z,r)&&physicalLineClear(u,z,arena,r,true)&&physicalLineClear(z,goal,arena,r,true))offerWalk([z,goal]);
 }
 if(eligible(state,u)&&layers){
  const range=dashRange(u);
  // Sample crossings along the direct goal ray, staging outside each
  // intersected hazard. Compare against the best walking route.
  const d=distance(u,goal),ux=(goal.x-u.x)/Math.max(1,d),uy=(goal.y-u.y)/Math.max(1,d);
  for(const o of layers.regions.filter(o=>!o.blocksMovement&&(o.lethal||o.damagePerSecond>0)).slice(0,8)){
   if(!o.lethal&&u.chassis.passives.includes('wake'))continue;
   const f=terrainInterval(u,goal,o);
   if(!f)continue;
   const pad=(o.lethal?r:0)+2;
   const entry=Math.max(0,d*f[0]-pad),exit=Math.min(d,d*f[1]+pad);
   const a={x:u.x+ux*entry,y:u.y+uy*entry},b={x:u.x+ux*exit,y:u.y+uy*exit};
   if(distance(a,b)>range||!legal(arena,a,r)||!legal(arena,b,r)||!physicalLineClear(a,b,arena,r))continue;
   if(groundDanger(state,u,b)>.01)continue;
   const before=path(u,a),after=path(b,goal);
   if(!before||!after)continue;
   const f1=forecastWalk(state,u,before),wait=Math.max(0,(u.mobilityCd?.dash||0)-state.time-f1.seconds);
   if(wait>2||f1.damage>=u.hp*.4||groundDanger(state,u,a)>0&&wait>0)continue;
   const f2=forecastWalk(state,u,after,b,state.time+f1.seconds+wait+.13);
   offer([...walk(before),{kind:'dash',from:a,point:b},...walk(after)],{seconds:f1.seconds+wait+.13+f2.seconds,damage:f1.damage+f2.damage,protectedSeconds:f1.protectedSeconds+f2.protectedSeconds},.25);
  }
 }
 return best;
}
// Revalidate the actual game action at execution, including body clearance,
// cooldown and destination safety. Never treat a speculative edge as walking.
export function executeRouteDash(state,u,step){
 if(!step||step.kind!=='dash'||!eligible(state,u)||u.attack||u.tauntedUntil>state.time||u.followthroughCommit?.until>state.time||u.disengageUntil>state.time||u.revisedMobilityAt===state.time||(u.mobilityCd?.dash||0)>state.time)return false;
 if(distance(u,step.from)>4||distance(u,step.point)>dashRange(u)+1e-6||!legalBalancedLanding(state,u,step.point,'dash')||groundDanger(state,u,step.point)>.01)return false;
 const old=copy(u);u.x=step.point.x;u.y=step.point.y;bound(u,state.arena);
 recordTerrainTransit(state,u,old,'dash');
 (u.mobilityCd||={}).dash=state.time+timingCooldown('dash',5,'balanced')/Math.min(2,u.chassis.mods.dash);
 u.revisedMobilityAt=state.time;u.revisedMobilityKey='dash';u.navigation=null;u.navProgress=null;u.localEscape=null;u.terrainGoalCheck=state.time;
 measure(state,u,'dash','activations');measure(state,u,'dash','distance',distance(old,u));measure(state,u,'dash','routeCrossings');
 state.visualEvents.push({kind:'mobility',ability:'dash',owner:u.owner,type:u.type,id:u.id,x:old.x,y:old.y,toX:u.x,toY:u.y});
 return true;
}
// Both combat and exploration use a short-lived plan, independently of
// ordinary target navigation. Replan on changing goals/patch expiration.
export function routeAction(state,u,goal,dt){
 if(!state.arena.terrain?.length&&!state.zones?.some(z=>z.slow&&z.owner===u.owner))return null;
 let plan=u.assistedRoute;
 if(!plan||distance(plan.goal,goal)>24||state.time>=plan.until){
  plan=planTerrainRoute(state,u,goal);
  if(plan){plan.until=state.time+.4;u.assistedRoute=plan;}
  else{u.assistedRoute=null;return null}
 }
 const special=plan.steps.some(s=>s.kind==='dash')||plan.forecast.protectedSeconds>0;
 if(!special)return null;
 while(plan.steps[0]?.kind==='walk'&&distance(u,plan.steps[0].point)<Math.max(2,stats(u).speed*dt))plan.steps.shift();
 const step=plan.steps[0];
 if(!step)return null;
 if(step.kind==='dash'){
  if(executeRouteDash(state,u,step)){u.assistedRoute=null;return {kind:'used'};}
  if((u.mobilityCd?.dash||0)>state.time&&distance(u,step.from)<=4&&groundDanger(state,u)<=0)return {kind:'wait'};
  if(distance(u,step.from)>4)return {kind:'walk',point:step.from};
  u.assistedRoute=null;return null;
 }
 return {kind:'walk',point:step.point};
}
