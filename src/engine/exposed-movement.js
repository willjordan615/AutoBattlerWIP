import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {movementLine,distance,rectHit,clamp,attackLine} from './geometry.js?v=engine-360-r16';
import {clearanceContext,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {positionScore,positionScoreContext} from './positioning.js?v=engine-360-r16';
import {stats as statsForExposure} from './stats.js?v=engine-360-r16';

// Only used after actual exposed inactivity (or a would-be exposed idle).
// Commit to a local reachable destination, then reassess. Do not add a
// permanent aggression bias or bypass collision/terrain.
export function resolveExposedPosition(state,u,target,st,enemies,dt,encirclement){
 const arena=state.arena,r=radiusOf(u),step=st.speed*dt;
 const legal=p=>p.x>=20+r&&p.x<=arenaRight(arena)-r&&p.y>=20+r&&p.y<=arenaBottom(arena)-r&&
  movementLine(u,p,arena,0)&&terrainLayer(arena,'voluntary').every(o=>!rectHit(p.x,p.y,r,o));
 const threatStats=enemies.map(e=>({e,es:statsForExposure(e)}));
 const pressureAt=p=>threatStats.reduce((sum,{e,es})=>{
  const d=distance(e,p),reach=es.range+30;
  if(reach>0&&d>reach)return sum;
  return sum+(attackLine(e,p,arena,es)?Math.max(0,1-d/reach):0);
 },0);
 const exposure=pressureAt(u),clearanceAt=clearanceContext(state,u);
 let scoreContext;
 const scoreAt=p=>positionScore(state,u,target,p,st,enemies,encirclement,scoreContext||=(positionScoreContext(state,u,enemies)));
 let route=u.exposedPosition;
 if(route&&(route.until<=state.time||distance(u,route.point)<7||
   state.time-route.time>.22&&distance(u,route.origin)<3))route=null;
 if(!route&&state.time>=(u.exposedPlanAt||0)){
  u.exposedPlanAt=state.time+.12;
  let best=null,score=-Infinity;
  const base=Math.atan2(target.y-u.y,target.x-u.x);
  for(let i=0;i<16;i++){
   const angle=base+i*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
   for(const length of [Math.max(22,st.speed*.4),Math.max(42,st.speed*.72)]){
    const p={x:clamp(u.x+dx*length,20+r,arenaRight(arena)-r),y:clamp(u.y+dy*length,20+r,arenaBottom(arena)-r)};
    if(distance(u,p)<10||!legal(p)||!physicalLineClear(u,p,arena,r,true))continue;
    const clearance=clearanceAt(p,.3);
    const access=enemies.some(e=>distance(p,e)<=st.range&&attackLine(p,e,arena,st));
    const v=scoreAt(p)+
     1.3*(exposure-pressureAt(p))+(access?.85:0)-clearance*.065;
    if(v>score){score=v;best=p;}
   }
  }
  if(best){route={point:best,origin:{x:u.x,y:u.y},time:state.time,until:state.time+.55};u.exposedRepositions=(u.exposedRepositions||0)+1;}
  u.exposedPosition=route;
 }
 // If every longer destination is obstructed, use legal local movement
 // rather than pretending a move command has solved the physical stall.
 const goal=route?.point||target,heading=Math.atan2(goal.y-u.y,goal.x-u.x);
 let best=null,score=-Infinity;
 const goalDistance=distance(u,goal);
 for(let i=0;i<16;i++){
  const a=heading+i*Math.PI/8,dir={x:Math.cos(a),y:Math.sin(a)};
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  if(!legal(p))continue;
  const gain=(goalDistance-distance(p,goal))/Math.max(step,.001);
  const traffic=clearanceAt(p,.2);
  const v=(route?gain*2:scoreAt(p))-
   traffic*.11+1.2*(exposure-pressureAt(p));
  if(v>score){score=v;best=dir;}
 }
 return best;
}
