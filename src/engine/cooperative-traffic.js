import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Shared cooperative traffic recovery. Only a physically stalled fighter
// with a genuine nearby allied traveler may request a short yield.
import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {physicalLineClear,clearanceContext} from './navigation.js?v=engine-360-r16';
export function cooperativeYield(state,u,goal,{kind='travel',enemies=[]}={}){
 const now=state.time,combat=kind==='combat';
 const key=combat?'combatYield':'travelYield';
 const committed=a=>a.attack||a.tauntedUntil>now||a.disengageUntil>now||a.followthroughCommit?.until>now||a.ricochetStunUntil>now;
 const access=(a,point=a)=>{const st=stats(a);return enemies.some(e=>e.hp>0&&distance(point,e)<=st.range&&attackLine(point,e,state.arena,st));};
 if(combat&&(committed(u)||access(u)||u.terrainGoal||u.holdingPosition||state.cooperativeYield===false)){
  u[key]=null;return null;
 }
 const candidate=a=>a!==u&&a.hp>0&&a.owner===u.owner&&distance(u,a)<radiusOf(u)+radiusOf(a)+14;
 const activeGoal=a=>{
  if(!combat)return a.navigation?.travelGoal&&a.navigation.path?.[0];
  if(committed(a)||access(a)||a.holdingPosition||a.terrainGoal)return null;
  return a.navigation?.path?.[0]||a.localEscape?.point||enemies.find(e=>e.id===a.focus);
 };
 const previous=u[key];
 if(previous?.until>now){
  const a=state.units.find(a=>a.id===previous.id&&candidate(a)&&activeGoal(a));
  if(a)return a;
 }
 u[key]=null;
 const recent=u.motion?.find(p=>p.time>=now-.65);
 if(!recent||now-recent.time<=.5||distance(u,recent)>=2)return null;
 const ally=state.units.filter(a=>candidate(a)&&activeGoal(a)).sort((a,b)=>distance(u,a)-distance(u,b)||a.id-b.id)[0];
 if(!ally||ally[key]?.until>now)return null;
 const ag=distance(ally,activeGoal(ally)),ug=distance(u,goal);
 if(!(ug>ag+1||Math.abs(ug-ag)<=1&&u.id>ally.id))return null;
 u[key]={id:ally.id,until:now+.8};
 measure(state,u,'navigation','yieldCommitments');
 if(combat)measure(state,u,'navigation','combatYieldCommitments');
 return ally;
}
// Combat chooses a legal direction that increases separation without
// abandoning an existing attack or deliberately entering a worse position.
export function combatYieldDirection(state,u,ally,st,dt,scorePosition){
 const r=radiusOf(u)+3,step=st.speed*dt,arena=state.arena;
 if(step<=0)return null;
 const angle=Math.atan2(u.y-ally.y,u.x-ally.x),base=scorePosition(u),clearanceAt=clearanceContext(state,u);
 let best=null;
 for(const off of [0,.22,-.22,.45,-.45,.8,-.8,1.2,-1.2]){
  const dir={x:Math.cos(angle+off),y:Math.sin(angle+off)};
  const point={x:u.x+dir.x*step,y:u.y+dir.y*step};
  const look={x:u.x+dir.x*Math.max(step,Math.min(24,st.speed*.35)),y:u.y+dir.y*Math.max(step,Math.min(24,st.speed*.35))};
  if(point.x<20+r||point.x>arenaRight(arena)-r||point.y<20+r||point.y>arenaBottom(arena)-r||!physicalLineClear(u,point,arena,r,true))continue;
  const future=physicalLineClear(u,look,arena,r,true)&&look.x>=20+r&&look.x<=arenaRight(arena)-r&&look.y>=20+r&&look.y<=arenaBottom(arena)-r?look:point;
  const separation=(distance(point,ally)-distance(u,ally))/step;
  if(separation<=.1)continue;
  const delta=scorePosition(future)-base;
  if(delta<-.65)continue;
  const score=separation*3+delta*.7-clearanceAt(point,dt)*.025;
  if(!best||score>best.score)best={...dir,score};
 }
 return best?{x:best.x,y:best.y}:null;
}
