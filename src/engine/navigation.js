import {bakedObstacleCandidates} from './baked-obstacle-index.js?v=navmesh1';
import {gridRoute} from './grid-route.js?v=navmesh1';
import {actionClearanceCandidates} from './action-movement-index.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Engine subsystem: navigation. See AGENTS.md for ownership and test routes.
import {segmentRect,rectHit,clamp,clearLine,distance} from './geometry.js?v=engine-360-r16';
import {terrainLayers,terrainRouteCost,terrainLayer,runtimeTerrainLayers} from './terrain.js?v=engine-360-r16';
import {stats,speedOf} from './stats.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {createSpatialGrid} from './spatial-grid.js?v=engine-360-r16';

// Exact physical clearance is used only to connect a chassis already hugging
// a corner to the stable terrain graph. Ordinary graph edges remain conservative.
export function physicalLineClear(a,b,arena,r,voluntary=false){
 for(const o of bakedObstacleCandidates(arena,a,b,r)??terrainLayer(arena,voluntary?'voluntary':'movement')){
  if(o.shape!=='circle'&&(Math.max(a.x,b.x)<o.x-r-1e-9||Math.min(a.x,b.x)>o.x+o.w+r+1e-9||Math.max(a.y,b.y)<o.y-r-1e-9||Math.min(a.y,b.y)>o.y+o.h+r+1e-9))continue;
  if(segmentRect(a,b,o))return false;
  if(rectHit(a.x,a.y,r,o)||rectHit(b.x,b.y,r,o))return false;
  const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
  for(const corner of [{x:o.x,y:o.y},{x:o.x+o.w,y:o.y},
    {x:o.x,y:o.y+o.h},{x:o.x+o.w,y:o.y+o.h}]){
   const t=length?clamp(((corner.x-a.x)*dx+(corner.y-a.y)*dy)/length,0,1):0;
   if(Math.hypot(a.x+dx*t-corner.x,a.y+dy*t-corner.y)<r)return false;
  }
 }
 return true;
}
// Forced movement can leave a living fighter inside the conservative
// navigation margin of a pit, without its center entering lethal terrain.
// Escape only by actual walking, never across the pit or through a wall.
export function recoverClearance(state,u,step){
 const arena=state.arena,r=radiusOf(u)+3;
 if(!(step>0)||!arena.terrain?.length)return null;
 const blocked=terrainLayer(arena,'voluntary'),solid=terrainLayer(arena,'movement');
 // Voluntary terrain is the movement layer plus non-solid lethal regions.
 // Only the latter can trigger recovery, so skip the entire wall scan.
 if(blocked.length===solid.length)return null;
 const gap=(p,o)=>Math.hypot(p.x-clamp(p.x,o.x,o.x+o.w),p.y-clamp(p.y,o.y,o.y+o.h));
 const touching=blocked.filter(o=>gap(u,o)<r);
 if(!touching.length||touching.some(o=>gap(u,o)<=1e-8||solid.includes(o)))return null;
 let best=null;
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,dir={x:Math.cos(angle),y:Math.sin(angle)},p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  if(!inBounds(p,r,arena)||!physicalLineClear(u,p,arena,r)||blocked.some(o=>segmentRect(u,p,o)))continue;
  // Do not enter another clearance margin; improve each current overlap.
  if(blocked.some(o=>gap(p,o)<Math.min(r,gap(u,o))-1e-8))continue;
  const gain=touching.reduce((sum,o)=>sum+Math.min(r+.1,gap(p,o))-gap(u,o),0);
  if(gain>1e-6&&(!best||gain>best.gain))best={dir,gain};
 }
 return best?.dir||null;
}
// Static visibility graphs are shared by all fighters of a given physical
// radius. Weak arena keys and a small per-arena radius cache bound memory.
const graphs=new WeakMap();
const inBounds=(p,r,arena)=>p.x>=20+r&&p.x<=arenaRight(arena)-r&&p.y>=20+r&&p.y<=arenaBottom(arena)-r;
const cornersOf=(o,r)=>[
 {x:o.x-r,y:o.y-r},{x:o.x+o.w+r,y:o.y-r},
 {x:o.x-r,y:o.y+o.h+r},{x:o.x+o.w+r,y:o.y+o.h+r}
];
function terrainGraph(arena,r){
 const signature=JSON.stringify([arena.obstacles,arena.terrain||[],arena.navigationMode,arena.bounds]);
 let entry=graphs.get(arena);
 if(!entry||entry.signature!==signature){
  entry={signature,radii:new Map(),layers:terrainLayers(arena)};
  graphs.set(arena,entry);
 }
 if(entry.radii.has(r))return entry.radii.get(r);
 const tagged=!!arena.terrain?.length||arena.navigationMode==='exact',layers=entry.layers;
 const obstacles=tagged?layers.voluntary:arena.obstacles;
 const physical={obstacles};
 // Preserve legacy conservative graph; tagged labyrinths use exact circle clearance.
 const legal=(a,b,first=false)=>tagged
  ?physicalLineClear(a,b,physical,r)
  :clearLine(a,b,physical,r)||(first&&physicalLineClear(a,b,physical,r));
 const weighted=layers.regions.filter(o=>!o.blocksMovement&&!o.lethal&&(o.speedMultiplier!==1||o.damagePerSecond>0));
 const cost=(a,b,weight)=>weighted.length?terrainRouteCost(a,b,weighted,{damageWeight:weight}):distance(a,b);
 const corners=[
  ...obstacles.flatMap(o=>cornersOf(o,r+(tagged?.5:4))),
  ...weighted.flatMap(o=>cornersOf(o,.5))
 ].filter(p=>inBounds(p,r,arena)&&obstacles.every(o=>!rectHit(p.x,p.y,r+(tagged?0:1),o)));
 const nodes=tagged?corners.filter((p,i)=>corners.findIndex(q=>p.x===q.x&&p.y===q.y)===i):corners;
 const links=nodes.map((p,i)=>nodes.map((q,j)=>i!==j&&legal(p,q)));
 const edgeCosts=new Map();
 const staticCost=(i,j,weight)=>{
  let table=edgeCosts.get(weight);
  if(!table){
   if(edgeCosts.size>=4)edgeCosts.delete(edgeCosts.keys().next().value);
   table=new Map();edgeCosts.set(weight,table);
  }
  const key=i*nodes.length+j;
  if(!table.has(key))table.set(key,cost(nodes[i],nodes[j],weight));
  return table.get(key);
 };
 const graph={nodes,links,legal,cost,staticCost,weighted,obstacles,tagged};
 if(entry.radii.size>=8)entry.radii.delete(entry.radii.keys().next().value);
 entry.radii.set(r,graph);
 return graph;
}
function mapPath(start,end,arena,r,options){
 const grid=arena.routeGrid;
 if(!grid)return partitionPath(start,end,arena,r,options);
 const clear=(a,b)=>physicalLineClear(a,b,arena,r,true);
 if(clear(start,end))return [end];
 const connect=(a,b)=>partitionPath(a,b,arena,r,options);
 if(distance(start,end)<=grid.size*2){
  const local=connect(start,end);
  if(local)return local;
 }
 return gridRoute(grid,start,end,clear,connect);
}
// Solve only for obstacles that cut the proposed path, checking every leg
// against the full map. Tiled worlds must never build a global visibility graph.
const MAX_LOCAL_WALLS=32;
function partitionPath(start,end,arena,r,options){
 const walls=terrainLayer(arena,'voluntary'),included=new Set();
 let path=[end];
 for(let pass=0;pass<16;pass++){
  const before=included.size;
  let a=start;
  for(const b of path){
   for(const wall of walls){
    if(included.has(wall))continue;
    if(Math.max(a.x,b.x)<wall.x-r||Math.min(a.x,b.x)>wall.x+wall.w+r||
       Math.max(a.y,b.y)<wall.y-r||Math.min(a.y,b.y)>wall.y+wall.h+r)continue;
    if(!physicalLineClear(a,b,{obstacles:[wall]},r))included.add(wall);
   }
   a=b;
  }
  if(included.size===before){
   a=start;
   for(const b of path){
    if(!physicalLineClear(a,b,arena,r,true))return null;
    a=b;
   }
   return path;
  }
  if(arena.routeGrid&&included.size>MAX_LOCAL_WALLS)return null;
  path=navigationPath(start,end,{bounds:arena.bounds,obstacles:walls.filter(o=>included.has(o)),navigationMode:'exact'},r,options);
  if(!path)return null;
 }
 if(arena.routeGrid)return null;
 return navigationPath(start,end,{...arena,partitionNavigation:false},r,options);
}
// Deterministic Dijkstra on a cached visibility graph. Moving actors stay
// in local steering. Numeric fifth argument retains the first-edge penalty;
// object form supplies an explicit terrain damage preference.
export function navigationPath(start,end,arena,r,options=0){
 const viaPenalty=typeof options==='number'?options:options.viaPenalty??0;
 const damageWeight=typeof options==='number'?2:options.damageWeight??2;
 if(!Number.isFinite(viaPenalty)||viaPenalty<0||!Number.isFinite(damageWeight)||damageWeight<0)throw new RangeError('Invalid navigation cost');
 if(!arena.terrain?.length&&arena.navigationMode!=='exact'&&(clearLine(start,end,arena,r)||physicalLineClear(start,end,arena,r)))return [end];
 if(arena.partitionNavigation&&(!arena.terrain?.length||!terrainLayer(arena,'regions').some(o=>o.damagePerSecond||o.speedMultiplier!==1)))
  return mapPath(start,end,arena,r,options);
 const graph=terrainGraph(arena,r);
 const {nodes:corners,links,legal,cost,staticCost,weighted,obstacles,tagged}=graph;
 if(tagged&&(!inBounds(start,r,arena)||!inBounds(end,r,arena)||
  obstacles.some(o=>rectHit(start.x,start.y,r,o)||rectHit(end.x,end.y,r,o))))return null;
 const direct=legal(start,end,true);
 if(direct&&!weighted.length)return [end];
 const nodes=[start,...corners,end],n=nodes.length,dist=Array(n).fill(Infinity),prev=Array(n).fill(-1),seen=Array(n).fill(false);
 dist[0]=0;
 for(let k=0;k<n;k++){
  let at=-1;for(let i=0;i<n;i++)if(!seen[i]&&(at===-1||dist[i]<dist[at]))at=i;
  if(at<0||!Number.isFinite(dist[at])||at===n-1)break;
  seen[at]=true;
  for(let j=1;j<n;j++){
   if(seen[j])continue;
   const connected=at===0?legal(nodes[at],nodes[j],true):j===n-1?legal(nodes[at],end):links[at-1][j-1];
   if(!connected)continue;
   const edge=at!==0&&j!==n-1?staticCost(at-1,j-1,damageWeight):cost(nodes[at],nodes[j],damageWeight);
   const candidate=dist[at]+edge+(at===0&&j!==n-1?viaPenalty:0);
   if(candidate<dist[j]){dist[j]=candidate;prev[j]=at}
  }
 }
 if(!Number.isFinite(dist[n-1]))return null;
 const route=[];let at=n-1;
 while(at>0){route.unshift(nodes[at]);at=prev[at];if(at<0)return null}
 return route;
}
// Use the same costs when comparing engagement destinations in future AI work.
export function navigationCost(start,path,arena,options={}){
 const regions=(runtimeTerrainLayers(arena)?.regions||[]).filter(o=>!o.blocksMovement&&!o.lethal);
 return path.reduce((sum,p,i)=>sum+terrainRouteCost(i?path[i-1]:start,p,regions,options),0);
}
// Scoped to one synchronous movement candidate sweep. Positions, intents
// and stats are live again at the next actor decision.
export function clearanceContext(state,u,sweep=null){
 const radius=radiusOf(u),rows=[];
 // A caller's finite candidate/time envelope lets us reject zero-pressure
 // rows before allocation or grid construction. A query outside it uses
 // the exhaustive live scorer, never a truncated list.
 const bounded=sweep&&Number.isFinite(sweep.radius)&&sweep.radius>=0&&Number.isFinite(sweep.seconds)&&sweep.seconds>=0&&Number.isFinite(u.x)&&Number.isFinite(u.y)&&Math.abs(u.x)<1e12&&Math.abs(u.y)<1e12&&Number.isFinite(radius);
 const ox=u.x,oy=u.y;
 const candidates=bounded?actionClearanceCandidates(state,u,u,radius+31+sweep.radius,sweep.seconds):null;
 for(const other of candidates??state.units){
  if(other===u||other.hp<=0)continue;
  const intent=other.intent||{x:0,y:0},speed=speedOf(other),otherRadius=radiusOf(other);
  if(bounded){
   const reach=radius+otherRadius+31+sweep.radius,dx=other.x-ox,dy=other.y-oy;
   const fx=other.x+intent.x*speed*sweep.seconds-ox,fy=other.y+intent.y*speed*sweep.seconds-oy;
   if(Number.isFinite(reach)&&Number.isFinite(dx)&&Number.isFinite(dy)&&Number.isFinite(fx)&&Number.isFinite(fy)&&Math.max(Math.abs(dx),Math.abs(dy),Math.abs(fx),Math.abs(fy))<1e12&&
    (Math.min(dx,fx)>reach||Math.max(dx,fx)<-reach||Math.min(dy,fy)>reach||Math.max(dy,fy)<-reach))continue;
  }
  rows.push({other,intent,speed,radius:otherRadius,weight:other.owner===u.owner?1.3:1});
 }
 const maxRadius=rows.reduce((max,r)=>Math.max(max,r.radius),0);
 const projections=new Map();
 return pointPressure;
 function pointPressure(point,seconds=0){
  if(bounded&&(!(seconds>=0&&seconds<=sweep.seconds)||!(Math.abs(point.x-ox)<=sweep.radius&&Math.abs(point.y-oy)<=sweep.radius)))return actorClearance(state,u,point,seconds);
  let view=projections.get(seconds);
  if(!view){
   const points=rows.map(({other,intent,speed})=>({x:other.x+intent.x*speed*seconds,y:other.y+intent.y*speed*seconds}));
   const grid=rows.length>=24&&points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))&&Number.isFinite(maxRadius)?createSpatialGrid(points):null;
   view={points,grid,maxRadius,indices:[]};projections.set(seconds,view);
  }
  let pressure=0;
  const indices=view.grid&&Number.isFinite(radius)?view.grid.queryInto(point,radius+view.maxRadius+30,view.indices):null;
  const count=indices?indices.length:rows.length;
  for(let j=0;j<count;j++){
   const i=indices?indices[j]:j,r=rows[i],p=view.points[i],bound=radius+r.radius+31;
   const dx=Math.abs(point.x-p.x),dy=Math.abs(point.y-p.y);
   if(Number.isFinite(dx)&&Number.isFinite(dy)&&(dx>bound||dy>bound))continue;
   const gap=distance(point,p)-radius-r.radius-5;if(gap<25)pressure+=Math.max(0,25-gap)*r.weight;
  }
  return pressure;
 }
}
export function actorClearance(state,u,point,seconds=0){
 let pressure=0;const radius=radiusOf(u);
 const candidates=actionClearanceCandidates(state,u,point,radius+31,seconds);
 for(const other of candidates??state.units){
  if(other===u||other.hp<=0)continue;
  const intent=other.intent||{x:0,y:0},speed=speedOf(other);
  const dx=point.x-(other.x+intent.x*speed*seconds),dy=point.y-(other.y+intent.y*speed*seconds);
  const otherRadius=radiusOf(other),limit=radius+otherRadius+31;
  if(Number.isFinite(dx)&&Number.isFinite(dy)&&(Math.abs(dx)>limit||Math.abs(dy)>limit))continue;
  const gap=Math.hypot(dx,dy)-radius-otherRadius-5;
  if(gap<25)pressure+=Math.max(0,25-gap)*(other.owner===u.owner?1.3:1);
 }
 return pressure;
}

// Profile 1: local teammate-aware steering. Score proposed moves before collision resolution.
export function steerAroundAllies(state,u,desired,step){
 const allies=state.units.filter(v=>v!==u&&v.hp>0&&v.owner===u.owner);
 if(!allies.length||step<=0)return desired;
 const norm=Math.hypot(desired.x,desired.y);if(norm<1e-8)return desired;
 const base=Math.atan2(desired.y,desired.x),angles=[0,.35,-.35,.7,-.7,1.15,-1.15,1.65,-1.65,Math.PI];
 let best={x:Math.cos(base),y:Math.sin(base)},bestScore=-Infinity;
 for(const offset of angles){const dir={x:Math.cos(base+offset),y:Math.sin(base+offset)};
 const next={x:u.x+dir.x*step,y:u.y+dir.y*step};let score=dir.x*desired.x+dir.y*desired.y;
 for(const ally of allies){const radius=radiusOf(u)+radiusOf(ally)+9;
 const current=distance(u,ally),future=distance(next,ally);
 if(future<radius+18)score-=Math.max(0,radius+18-future)*.14;
 if(future<radius)score-=(radius-future)*4;
 if(current<radius+16&&future<current)score-=2;
 // Penalize crossing the path of a nearby ally moving in the same direction.
 if(ally.move&&current<radius+40){const projected={x:ally.x+ally.move.x*step,y:ally.y+ally.move.y*step};const separation=distance(next,projected);if(separation<radius+8)score-=(radius+8-separation)*1.5}
 }
 if(score>bestScore){bestScore=score;best=dir}
 }return best
}


// The escape ranking depends only on endpoints. Test reachability in stable
// rank order so a stuck fighter rarely needs to route across the whole map.
// An odd retry prefers the runner-up, falling back to the only reachable point.
export function reachableCorner(u,target,corners,routeTo){
 const alternate=(u.navAlternate||0)%2;
 const ranked=corners.map(p=>({p,toTarget:distance(p,target),fromUnit:distance(u,p)}));
 ranked.sort((a,b)=>a.toTarget+a.fromUnit-b.toTarget-b.fromUnit);
 let first=null;
 for(const {p} of ranked){
  const route=routeTo(p);
  if(!route)continue;
  if(!alternate||first)return {p,route};
  first={p,route};
 }
 return first;
}
