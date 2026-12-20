import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
import {STEP,radiusOf} from './config.js?v=engine-360-r16';
import {routeAppraisalEnabled} from './engagement-route.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {terrainLayer} from './terrain.js?v=engine-360-r16';
import {movementLine,distance,rectHit} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';

// The after-attack Disengage module temporarily replaces ordinary movement
// preferences with maximum separation from nearby enemies. It remains subject
// to arena walls/obstacles and cannot initiate another attack until the window ends.
export function disengageDirection(state,u,enemies){
 if(!enemies.length)return {x:0,y:0};
 if(u.disengagePlan){
  const dir=u.disengagePlan,r=radiusOf(u)+3;
  const step=stats(u).speed*(state.stepSeconds??STEP)*(1+Math.min(.35,Math.max(0,u.chassis.mods.disengage-1)*.1));
  const p={x:u.x+dir.x*step,y:u.y+dir.y*step};
  if(p.x>=20+r&&p.x<=arenaRight(state.arena)-r&&p.y>=20+r&&p.y<=arenaBottom(state.arena)-r&&movementLine(u,p,state.arena,r)&&!terrainLayer(state.arena,'voluntary').some(o=>rectHit(p.x,p.y,r,o)))return dir;
  if(!routeAppraisalEnabled(state)){u.disengageUntil=state.time;u.disengagePlan=null;return {x:0,y:0};}
  // The committed direction is blocked; find a legal alternate for the
  // remaining retreat window instead of giving up or walking into the wall.
  u.disengagePlan=null;
 }
 const candidates=[];
 const nearby=enemies.slice().sort((a,b)=>distance(u,a)-distance(u,b));
 const most=nearby[0],away=Math.atan2(u.y-most.y,u.x-most.x);
 for(const offset of [0,.35,-.35,.7,-.7,1.1,-1.1,1.5,-1.5,Math.PI]){
  const dir={x:Math.cos(away+offset),y:Math.sin(away+offset)};
  const step=stats(u).speed*(state.stepSeconds??STEP)*(1+Math.min(.35,Math.max(0,u.chassis.mods.disengage-1)*.1));
  const end={x:u.x+dir.x*step,y:u.y+dir.y*step};
  const r=radiusOf(u)+3;
  if(end.x<20+r||end.x>arenaRight(state.arena)-r||end.y<20+r||end.y>arenaBottom(state.arena)-r)continue;
  if(!movementLine(u,end,state.arena,r))continue;
  if(terrainLayer(state.arena,'voluntary').some(o=>rectHit(end.x,end.y,r,o)))continue;
  const pressure=nearby.reduce((value,e)=>{
   const d=distance(u,e),next=distance(end,e);
   return value+(next-d)/(Math.max(35,d)*Math.max(1,Math.sqrt(d/65)));
  },0);
  const collision=state.units.filter(v=>v!==u&&v.hp>0).reduce((p,v)=>{
   const distanceTo=distance(end,v),buffer=radiusOf(u)+radiusOf(v)+8;
   return p+Math.max(0,buffer-distanceTo)*.04;
  },0);
  const hazard=routeAppraisalEnabled(state)?groundDanger(state,u,end,.5)/Math.max(5,u.hp):0;
  candidates.push({dir,score:pressure-collision-hazard+Math.cos(offset)*.001});
 }
 return candidates.sort((a,b)=>b.score-a.score)[0]?.dir||{x:0,y:0};
}
