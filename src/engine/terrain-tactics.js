import {createSpatialGrid} from './spatial-grid.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Shared environmental and recovery tactics. This is combat policy, not a
// dungeon-specific controller. All distances and effects are game simulation values.
import {routeAction,forecastWalk} from './terrain-route.js?v=engine-360-r16';
import {wakeSafe} from './terrain-mobility.js?v=engine-360-r16';
import {radiusOf,KNOCKBACK_PER_STACK} from './config.js?v=engine-360-r16';
import {distance,clamp,attackLine,clearLine} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {runtimeTerrainLayers,terrainAt,terrainInterval,terrainContains} from './terrain.js?v=engine-360-r16';
import {navigationPath,physicalLineClear,actorClearance} from './navigation.js?v=engine-360-r16';
const inside=terrainContains;
const length=(u,path)=>path.reduce((s,p,i)=>s+distance(i?path[i-1]:u,p),0);
export function activeSeconds(o,start,duration){
 if(duration<=0)return 0;
 if(!o.cycle)return duration;
 const {period,active,offset}=o.cycle;
 const accumulated=t=>{
  const q=(t-offset)/period,k=Math.floor(q);
  return k*active+Math.min(active,Math.max(0,(q-k)*period));
 };
 return Math.max(0,Math.min(duration,accumulated(start+duration)-accumulated(start)));
}
// Approximate arrival time at constant effective speed; exact activation overlap.
export function forecastGroundDamage(arena,a,b,time,speed){
 const duration=distance(a,b)/Math.max(1,speed);
 return (runtimeTerrainLayers(arena)?.regions||[]).reduce((sum,o)=>{
  const f=terrainInterval(a,b,o);
  if(!f)return sum;
  const active=activeSeconds(o,time+duration*f[0],duration*(f[1]-f[0]));
  return sum+(o.lethal&&active>0?1e6:o.damagePerSecond*active);
 },0);
}
function routeDamage(arena,u,path,time,speed){
 let total=0,a=u;
 for(const p of path){total+=forecastGroundDamage(arena,a,p,time,speed);time+=distance(a,p)/Math.max(1,speed);a=p}
 return total;
}
function pressure(state,p,enemies){
 return enemies.reduce((sum,e)=>{
  const st=stats(e);
  return sum+(attackLine(e,p,state.arena,st)?Math.max(0,1-distance(e,p)/(st.range+90))*Math.max(1,st.damage)/Math.max(.3,st.rate):0);
 },0);
}
// Bonus for a plausible game knockback outcome, never a substitute for
// the authoritative displacement resolver or for ordinary attack access.
export function terrainDisplacementValue(state,u,p,target,st){
 if(!state.arena.terrain?.length||!target||!st.knockback||distance(p,target)>st.range||!attackLine(p,target,state.arena,st))return 0;
 const stability=target.steadfastUntil>state.time?1+(target.steadfastStrength||0):1;
 return terrainPushValue(state,p,target,st.knockback*KNOCKBACK_PER_STACK/stability);
}
export function terrainPushValue(state,p,target,push){
 if((state.aiExperiment??'production')!=='production'||!state.arena.terrain?.length||!push)return 0;
 const d=distance(p,target);
 if(d<1)return 0;
 const r=radiusOf(target)+3;
 const landing={x:clamp(target.x+(target.x-p.x)/d*push,20+r,arenaRight(state.arena)-r),y:clamp(target.y+(target.y-p.y)/d*push,20+r,arenaBottom(state.arena)-r)};
 if(!physicalLineClear(target,landing,state.arena,r))return 0;
 let value=0;
 for(const o of runtimeTerrainLayers(state.arena).regions){
  if(!activeSeconds(o,state.time,.5))continue;
  if(o.lethal&&terrainInterval(target,landing,o))value+=2.5;
  else if(inside(landing,o)&&!inside(target,o))value+=o.damagePerSecond/12*.6+Math.max(0,1-o.speedMultiplier)*.45;
 }
 return Math.min(3,value);
}
// Index obstacle edges once on static expedition maps. The fighter's
// clearance offset is applied after querying, so all chassis share the grid.
const edgeCache=new WeakMap();
function nearbyEdges(arena,cover,u,reach,pad){
 let index=edgeCache.get(cover);
 if(!index){
  const edges=[];
  for(const o of cover){
   edges.push({x:o.x,y:o.y+o.h/2,dx:-1,dy:0},{x:o.x+o.w,y:o.y+o.h/2,dx:1,dy:0},
    {x:o.x+o.w/2,y:o.y,dx:0,dy:-1},{x:o.x+o.w/2,y:o.y+o.h,dx:0,dy:1});
  }
  const grid=arena.partitionNavigation?createSpatialGrid(edges,160):null;
  index={edges,grid};
  if(grid&&Object.isFrozen(arena))edgeCache.set(cover,index);
 }
 const {edges,grid}=index;
 const local=grid?grid.query(u,reach+pad).map(i=>edges[i]):edges;
 return local.map(o=>({x:o.x+o.dx*pad,y:o.y+o.dy*pad}))
  .filter(p=>distance(u,p)<=reach).sort((a,b)=>distance(u,a)-distance(u,b)).slice(0,4);
}
export function chooseTerrainGoal(state,u,target,st,enemies,{allowUnopposed=false}={}){
 if(u.hp<=0||!enemies.length&&!allowUnopposed)return null;
 const arena=state.arena,layers=runtimeTerrainLayers(arena),r=radiusOf(u)+3;
 const missing=1-u.hp/Math.max(1,u.maxHp),speed=Math.max(1,st.speed);
 const regen=u.chassis.passives.includes('regen');
 const recovering=u.terrainGoal?.kind==='heal'||u.terrainGoal?.kind==='cover'||u.terrainGoal?.kind==='regroup';
 const current=pressure(state,u,enemies);
 const canFinish=target&&distance(u,target)<=st.range&&attackLine(u,target,arena,st)&&target.hp<=Math.max(1,st.damage-stats(target).defense)&&u.cd<=.15;
 let best=null;
 // Straight-line distance is a lower bound on every route. Reject distant
 // candidates before scoring cover or constructing a visibility graph.
 const tooFar=p=>distance(u,p)>6*speed+1e-7;
 const consider=(p,kind,benefit)=>{
  if(tooFar(p))return;
  if(p.x<20+r||p.x>arenaRight(state.arena)-r||p.y<20+r||p.y>arenaBottom(state.arena)-r)return;
  const direct=kind==='regroup'||kind==='cover';
  const path=direct?(physicalLineClear(u,p,arena,r,true)?[p]:null):navigationPath(u,p,arena,r);
  if(!path)return;
  const travel=length(u,path)/speed;
  if(travel>6)return;
  const harm=forecastWalk(state,u,path).damage;
  if(harm>=u.hp*.8)return;
  const value=benefit-travel*2-harm-pressure(state,p,enemies)*.45;
  if(value>0&&(!best||value>best.value))best={point:p,path:[...path],kind,value};
 };
 for(const o of layers?.regions||[]){
  if(!inside(u,o)||!o.damagePerSecond||o.blocksMovement||wakeSafe(state,u,u,state.time+.5))continue;
  const harm=o.damagePerSecond*activeSeconds(o,state.time,2);
  if(harm<Math.min(5,u.hp*.12))continue;
  const pad=r+3;
  for(const p of [{x:o.x-pad,y:u.y},{x:o.x+o.w+pad,y:u.y},{x:u.x,y:o.y-pad},{x:u.x,y:o.y+o.h+pad}]){
   if(terrainAt(arena,p,state.time+distance(u,p)/speed).some(z=>z.damagePerSecond||z.lethal))continue;
   consider(p,'escape',harm*(1+missing)+current*.4);
  }
 }
 if(best||canFinish)return best;
 if(missing<(recovering?.25:.4))return null;
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 for(const o of layers?.interest||[]){
  if(o.blocksMovement||o.lethal||!o.healingPerSecond||o.damagePerSecond)continue;
  const p={x:o.x+o.w/2,y:o.y+o.h/2};
  const occupied=allies.some(a=>a.hp/a.maxHp<=u.hp/u.maxHp&&
   (inside(a,o)||a.terrainGoal?.kind==='heal'&&inside(a.terrainGoal.point,o)));
  if(occupied)continue;
  const potential=Math.min(u.maxHp-u.hp,o.healingPerSecond*4);
  consider(p,'heal',potential*(.55+missing*.65)+current*.15);
 }
 // On ordinary arenas, cover can buy regeneration time or shift pressure
 // toward an allied fighter who is still able to engage. Never flee simply
 // because injured if nothing can be gained from doing so.
 if(current>1&&(regen||allies.length||enemies.some(e=>e.focus===u.id&&state.units.some(a=>a!==u&&a.hp>0&&a.owner!==e.owner&&distance(e,a)<=stats(e).range+65&&clearLine(e,a,arena))))){
  const cover=layers?.sight||arena.obstacles||[];
  const reliefValue=(p)=>{
   if(tooFar(p))return 0;
   const relief=current-pressure(state,p,enemies);
   const broken=enemies.some(e=>e.focus===u.id&&clearLine(e,u,arena)&&!clearLine(e,p,arena));
   return relief>Math.max(.8,current*.35)?relief*1.8+(regen?5:0)+(broken?3:0):0;
  };
  // A healthy ally can screen a short withdrawal. Use a fixed point
  // behind them instead of chasing a moving teammate or another retreat.
  const threat=enemies.find(e=>e.focus===u.id)||target;
  if(threat){
   const reach=Math.min(150,speed*2);
   const screens=allies.filter(a=>a.hp>=a.maxHp*.8&&distance(u,a)<=reach&&
    !(a.stasisUntil>state.time)&&!['cover','regroup'].includes(a.terrainGoal?.kind))
    .sort((a,b)=>b.hp/b.maxHp-a.hp/a.maxHp||distance(u,a)-distance(u,b)).slice(0,3);
   for(const a of screens){
    const d=Math.max(1,distance(a,threat)),pad=radiusOf(a)+r+10;
    const p={x:a.x+(a.x-threat.x)/d*pad,y:a.y+(a.y-threat.y)/d*pad};
    if(distance(u,p)>reach)continue;
    const v=reliefValue(p);
    if(v>0)consider(p,'regroup',v*(.55+missing));
    if(best?.kind==='regroup')return best;
   }
  }
  for(const p of nearbyEdges(arena,cover,u,Math.min(120,speed*1.5),r+8)){
   const v=reliefValue(p);
   if(v>0)consider(p,'cover',v*(.6+missing));
  }
 }
 return best;
}
// Reconsider periodically, preserve a short commitment, and use the ordinary
// movement/collision step. No teleporting or independent AI simulation.
export function terrainGoalDirection(state,u,target,st,enemies,dt,{selected=false}={}){
 if((state.aiExperiment??'production')!=='production')return null;
 if(!state.arena.terrain?.length&&u.hp/u.maxHp>.6&&!u.terrainGoal)return null;
 if(u.tauntedUntil>state.time||u.followthroughCommit?.until>state.time||u.disengageUntil>state.time)return null;
 if(!selected&&state.time>=(u.terrainGoalCheck??0)){
  const previous=u.terrainGoal,chosen=chooseTerrainGoal(state,u,target,st,enemies);
  const arrived=previous&&distance(u,previous.point)<5;
  const safe=previous&&!terrainAt(state.arena,previous.point,state.time+.5).some(o=>o.damagePerSecond||o.lethal);
  const recovering=previous&&previous.kind!=='escape'&&u.hp/u.maxHp<.75;
  // Do not abandon cover simply because pressure decreased on the way there.
  const keepTravel=recovering&&!arrived&&safe&&state.time<(previous.commitUntil??0)&&
   physicalLineClear(u,previous.path[0]||previous.point,state.arena,radiusOf(u)+3,true);
  const hold=arrived&&recovering&&safe&&previous.kind==='cover'&&pressure(state,u,enemies)<1&&
   state.time<(previous.holdUntil??0);
  if(chosen?.kind==='escape'||!(keepTravel||hold)){
   if(chosen){chosen.commitUntil=state.time+6;chosen.holdUntil=state.time+6;}
   u.terrainGoal=chosen;
  }
  if(u.terrainGoal?.kind==='cover'&&arrived&&!previous.arrived){
   u.terrainGoal.arrived=true;u.terrainGoal.holdUntil=state.time+(u.chassis.passives.includes('regen')?2.5:.8);
  }
  u.terrainGoalCheck=state.time+.35;
 }
 const g=u.terrainGoal;
 if(!g)return null;
 const r=radiusOf(u)+3,arena=state.arena,step=st.speed*dt;
 while(g.path.length>1&&distance(u,g.path[0])<Math.max(2,step))g.path.shift();
 if(distance(u,g.point)<Math.max(3,step)){
  if(g.kind==='escape'){u.terrainGoal=null;return null}
  if(selected&&g.kind==='cover'&&!g.arrived){g.arrived=true;g.holdUntil=state.time+(u.chassis.passives.includes('regen')?2.5:.8);}
  // Pause only while a genuine recovery opportunity remains.
  if(g.kind==='heal'||g.kind==='cover'&&pressure(state,u,enemies)<1&&state.time<(g.holdUntil??0))return {x:0,y:0};
  u.terrainGoal=null;return null;
 }
 const action=routeAction(state,u,g.point,dt);
 if(action?.kind==='used'||action?.kind==='wait')return {x:0,y:0};
 const p=action?.point||g.path[0]||g.point;
 const a=Math.atan2(p.y-u.y,p.x-u.x);
 let best=null;
 for(const off of [0,.25,-.25,.5,-.5,.9,-.9,1.4,-1.4]){
  const dir={x:Math.cos(a+off),y:Math.sin(a+off)};
  const next={x:u.x+dir.x*step,y:u.y+dir.y*step};
  if(next.x<20+r||next.x>arenaRight(state.arena)-r||next.y<20+r||next.y>arenaBottom(state.arena)-r||!physicalLineClear(u,next,arena,r,true))continue;
  const value=(distance(u,p)-distance(next,p))/Math.max(.001,step)*3-actorClearance(state,u,next,dt)*.035;
  if(!best||value>best.value)best={...dir,value};
 }
 if(!best){u.terrainGoal=null;u.terrainGoalCheck=state.time;return null}
 return {x:best.x,y:best.y};
}

