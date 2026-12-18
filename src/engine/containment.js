// A narrow early-out for a committed, productive attack inside a local
// enclosure. Not general pathfinding: a plausible pressure-relieving heading
// sends the actor back to the original detailed positioning evaluator.
import {combatJudgmentEnabled,currentAttackAccess,threatFocus} from './combat-judgment.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {distance,attackLine,movementLine,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {workloadCount} from './workload-policy.js?v=engine-360-r16';

const headings=Array.from({length:16},(_,i)=>({x:Math.cos(i*Math.PI/8),y:Math.sin(i*Math.PI/8)}));
export function holdContainedAttack(state,u,target,st,enemies){
 if(!combatJudgmentEnabled(state,u)||enemies.length<3||u.attack?.phase!=='windup'||
  u.attack.groundPoint||u.attack.targetId!==target.id||u.navigation||u.localEscape||u.terrainGoal||
  u.tauntedUntil>state.time||u.revisedMobilityAt===state.time||
  terrainRecoveryActive(state,u,target)||!currentAttackAccess(state,u,target,st))return false;
 if((state.arena.terrain?.length||state.zones?.length)&&groundDanger(state,u,u,.6)>0)return false;
 const local=[],radius=radiusOf(u),r=radius+3,reach=radius+70;
 let sx=0,sy=0,pressure=0,active=0;
 // This gate only handles nearby body containment, not dangerous distant
 // fire. Opponents attacking another actor contribute less threat.
 for(const e of enemies){
  if(e.hp<=0||e.stasisUntil>state.time||Math.abs(e.x-u.x)>reach||Math.abs(e.y-u.y)>reach)continue;
  const d=distance(u,e);if(d<1e-6||d>reach)continue;
  const es=stats(e),buffer=radius+es.radius+3,range=es.range+12;
  if(!attackLine(e,u,state.arena,es))continue;
  const focus=threatFocus(state,u,e);
  const amount=focus*Math.max(1,es.damage-st.defense)/Math.max(.2,es.rate);
  const p=Math.max(0,1-d/(range+buffer))*amount;
  if(p>0&&focus>=.75)active++;
  pressure+=p;sx+=(e.x-u.x)/d;sy+=(e.y-u.y)/d;
  local.push({e,d,buffer,range,amount});
 }
 // One-sided convergence leaves room. Require at least three genuine local
 // threats on multiple sides before any shortcut is allowed.
 if(active<3||local.length<3||pressure<st.damage*.35||Math.hypot(sx,sy)>local.length*.40)return false;
 const length=st.speed*.65;
 if(length<8)return false;
 // Conservative test: if any sampled legal heading has materially lower
 // local pressure, don't shortcut. Bodies block the straight escape corridor.
 // A narrow unknown gap is left to the normal solver once windup ends.
 for(const dir of headings){
  const p={x:u.x+dir.x*length,y:u.y+dir.y*length};
  if(p.x<20+r||p.x>arenaRight(state.arena)-r||p.y<20+r||p.y>arenaBottom(state.arena)-r||!movementLine(u,p,state.arena,r))continue;
  let future=0,blocked=false;
  for(const row of local){
   const dx=row.e.x-u.x,dy=row.e.y-u.y,along=dx*dir.x+dy*dir.y;
   const t=Math.max(0,Math.min(length,along));
   // Ignore an existing overlap when moving directly away from it.
   if(along>0&&Math.hypot(dx-dir.x*t,dy-dir.y*t)<Math.min(row.buffer,row.d)-.25){blocked=true;break;}
   future+=Math.max(0,1-distance(p,row.e)/(row.range+row.buffer))*row.amount;
  }
  if(!blocked&&future<pressure*.78)return false;
 }
 return true;
}

export function containedAttackDirection(state,u,target,st,enemies){
 if(!holdContainedAttack(state,u,target,st,enemies))return null;
 u.holdingPosition=true;u.localCadence=null;workloadCount(state,'containedAttackHolds');
 return {x:0,y:0};
}
