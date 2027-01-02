// Optional exploration policy. Competitive arenas retain unrestricted
// opponent selection; exploration uses local, unobstructed perception.
import {terrainTeamworkEnabled} from './terrain-decisions.js?v=engine-360-r16';
import {unifiedObjectives,selectObjective,adoptTerrainObjective} from './objectives.js?v=engine-360-r16';
import {terrainGoalDirection} from './terrain-tactics.js?v=engine-360-r16';
import {distance,clearLine,bound} from './geometry.js?v=engine-360-r16';
import {createOrderedProximity} from './spatial-perception.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {moveTowardGoal} from './goal-navigation.js?v=engine-360-r16';
import {trackActionPositions} from './action-position-tracking.js?v=engine-360-r16';
// Index only spread-out exploration populations; small or crowded encounters
// keep the cheap exhaustive path. Intent shares a stationary view.
export function createPerceptionIndex(state,{phaseLocal=false}={}){
 const index=state.exploration?createOrderedProximity(state.units,{minimum:48,minSpan:720}):null;
 if(!index||!phaseLocal)return index;
 // The engine's stationary intent and sequential action phases preserve
 // ownership and awareness values. Membership rebuilds on summon. A small
 // opposing team can be checked directly against the full one-hop report
 // envelope, avoiding every local ally query when no hostile could be seen.
 index.phaseLocal=true;
 const groups=new Map(),fallback=state.exploration.awarenessDistance??200;
 let maxRange=0;
 for(const a of state.units){
  const r=a.awarenessDistance??fallback;
  if(!Number.isFinite(r)||r<0||r>1e12||!Number.isFinite(a.owner))return index;
  maxRange=Math.max(maxRange,r);
  let group=groups.get(a.owner);if(!group)groups.set(a.owner,group=[]);group.push(a);
 }
 // For many small squads the grid can return hundreds of unrelated
 // contacts for a teammate check. Keep live references in roster order.
 if(groups.size>8){
  index.alliesOf=actor=>groups.get(actor.owner);
  return index;
 }
 const rare=new Map();
 for(const [owner,group] of groups)if(state.units.length-group.length<=32)rare.set(owner,state.units.filter(a=>a.owner!==owner));
 if(rare.size){
  index.possibleHostile=u=>{
   const opponents=rare.get(u.owner);if(!opponents)return true;
   const reach=terrainTeamworkEnabled(state)?150+maxRange+1:(u.awarenessDistance??fallback)+1;
   for(const a of opponents)if(a.hp>0&&a.owner!==u.owner&&!(a.stasisUntil>state.time)&&Math.abs(a.x-u.x)<=reach&&Math.abs(a.y-u.y)<=reach)return true;
   return false;
  };
 }
 return index;
}
// Sequential actions may move any actor or summon/reorder units. Refresh
// coordinates and ordinal identity before each perception query, updating
// only changed positions. Eligibility, ownership and sight are always live.
// A membership change rebuilds the index; exceptional coordinates fall back.
export function createLivePerceptionIndex(state,initial=createPerceptionIndex(state)){
 if(!initial)return null;
 let index=initial,members=state.units.slice(),xs=members.map(a=>a.x),ys=members.map(a=>a.y);
 return {refresh(){
  const units=state.units;
  if(units.length!==members.length||units.some((a,i)=>a!==members[i])){
   index=createPerceptionIndex(state);members=units.slice();xs=members.map(a=>a.x);ys=members.map(a=>a.y);
   return index;
  }
  if(!index)return null;
  for(let i=0;i<units.length;i++){
   const a=units[i],x=a.x,y=a.y;
   if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>=1e12||Math.abs(y)>=1e12){index=null;return null;}
   if(x!==xs[i]||y!==ys[i]){index.update(i,a);xs[i]=x;ys[i]=y;}
  }
  return index;
 }};
}
// Within the action loop ordinary movement belongs to the acting unit.
// Cross-actor displacement sites mark the affected actor explicitly. Summons
// append to the array; a membership change rebuilds the stable ordinal index.
// Keep the old exhaustive path available for parity and diagnostics.
export function createActionPerceptionIndex(state,initial=createPerceptionIndex(state)){
 if(!initial)return null;
 if(state.actionPerceptionMode==='exhaustive')return createLivePerceptionIndex(state,initial);
 const verify=state.actionPerceptionMode==='verify';
 let index=initial,units=state.units,members=units.slice(),ordinals=new Map(members.map((a,i)=>[a,i]));
 let xs=members.map(a=>a.x),ys=members.map(a=>a.y),previous=null,unknown=false;
 let owners=verify?members.map(a=>a.owner):null,awareness=verify?members.map(a=>a.awarenessDistance):null,defaultAwareness=state.exploration?.awarenessDistance;
 const dirty=new Set();
 function mark(actor){if(ordinals.has(actor))dirty.add(actor);else unknown=true;}
 function rebuild(){
  units=state.units;members=units.slice();ordinals=new Map(members.map((a,i)=>[a,i]));
  xs=members.map(a=>a.x);ys=members.map(a=>a.y);index=createPerceptionIndex(state,{phaseLocal:initial.phaseLocal});
  if(verify){owners=members.map(a=>a.owner);awareness=members.map(a=>a.awarenessDistance);defaultAwareness=state.exploration?.awarenessDistance;}
  dirty.clear();unknown=false;
 }
 function update(a){
  const i=ordinals.get(a);if(i===undefined){unknown=true;return;}
  const x=a.x,y=a.y;
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>=1e12||Math.abs(y)>=1e12){index=null;return;}
  if(x!==xs[i]||y!==ys[i]){index?.update(i,a);xs[i]=x;ys[i]=y;}
 }
 const untrack=trackActionPositions(state,mark);
 return {
  refresh(actor){
   if(previous)mark(previous);
   previous=actor;
   if(unknown||units!==state.units||members.length!==state.units.length)rebuild();
   else {for(const a of dirty)update(a);dirty.clear();}
   if(verify&&index){
    for(let i=0;i<members.length;i++){
     const a=state.units[i];
     if(a!==members[i]||a.x!==xs[i]||a.y!==ys[i])throw Error('Untracked action position or membership at tick '+state.tick+' ordinal '+i);
     if(index.possibleHostile&&(a.owner!==owners[i]||a.awarenessDistance!==awareness[i]||state.exploration?.awarenessDistance!==defaultAwareness))throw Error('Untracked perception ownership or awareness at tick '+state.tick+' ordinal '+i);
    }
   }
   return index;
  },
  close(){untrack();}
 };
}
function indexedOpponents(state,u,index){
 if(index.possibleHostile&&!index.possibleHostile(u))return [];
 const units=state.units,seen=new Set(),range=u.awarenessDistance??state.exploration.awarenessDistance??200;
 const hostile=e=>e.hp>0&&!(e.stasisUntil>state.time)&&state.exploration?.canAttack?.(u,e)!==false&&state.exploration?.mayPursue?.(u,e,state.time)!==false;
 const candidates=(p,r)=>index.candidates?index.candidates(p,r):index.indices(p,r);
 const report=(observer,r,via=false)=>{
  let linked=!via;
  for(const i of candidates(observer,r)){
   const e=units[i];
   if((via&&seen.has(i))||e.owner===u.owner||!(distance(observer,e)<=r)||!hostile(e))continue;
   // An ally link matters only when there is a previously unseen hostile
   // within its actual range. No line-of-sight result is cached.
   if(!linked){if(!clearLine(observer,u,state.arena))return;linked=true;}
   if(clearLine(observer,e,state.arena))seen.add(i);
  }
 };
 report(u,range);
 if(terrainTeamworkEnabled(state)){
  const allies=index.alliesOf?.(u);
  for(const entry of allies??candidates(u,150)){
   const a=allies?entry:units[entry];
   if(a!==u&&a.hp>0&&a.owner===u.owner&&distance(a,u)<=150)
    report(a,a.awarenessDistance??state.exploration.awarenessDistance??200,true);
  }
 }
 return [...seen].sort((a,b)=>a-b).map(i=>units[i]);
}
export function perceivedOpponents(state,u,index=null){
 if(state.exploration&&index)return indexedOpponents(state,u,index);
 const opponents=state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time)&&state.exploration?.canAttack?.(u,e)!==false&&state.exploration?.mayPursue?.(u,e,state.time)!==false);
 if(!state.exploration)return opponents;
 const range=u.awarenessDistance??state.exploration.awarenessDistance??200;
 const direct=opponents.filter(e=>distance(u,e)<=range&&clearLine(u,e,state.arena));
 if(!terrainTeamworkEnabled(state)||direct.length===opponents.length)return direct;
 // Local allied reports only: a nearby visible teammate can call out an
 // opponent it actually sees. Never propagate reports through a chain.
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&distance(a,u)<=150&&clearLine(a,u,state.arena));
 return opponents.filter(e=>direct.includes(e)||allies.some(a=>distance(a,e)<=(a.awarenessDistance??state.exploration.awarenessDistance??200)&&clearLine(a,e,state.arena)));
}
// Pace only ordinary travel. Each fighter keeps its own route and may
// leave the march for combat, recovery, terrain or a separate scout order.
function travelSpeed(state,u,goal,speed){
 const {goals,marches}=state.exploration;
 const group=marches?.get(u.owner);
 const march=group?.march??state.exploration.march,partyOwner=group?u.owner:state.exploration.partyOwner;
 if(!march||u.owner!==partyOwner||distance(goal,march)>70)return speed;
 let slowest=speed,lead=0;
 const remaining=distance(u,goal);
 for(const a of group?.team??state.units){
  if(a===u||a.hp<=0||a.owner!==partyOwner)continue;
  const dest=goals[a.id];
  if(!dest||distance(dest,march)>70)continue;
  slowest=Math.min(slowest,stats(a).speed);
  lead=Math.max(lead,distance(a,dest)-remaining);
 }
 // Ease off progressively. Keep moving even on opposite sides of a wall.
 return (group?.pace??1)*Math.min(speed,slowest*(group?1:.8)* Math.max(.12,1-Math.max(0,lead-24)/120));
}
export function exploreWithoutTarget(state,u,st,dt){
 if(!state.exploration)return;
 u.focus=null;u.holdingPosition=false;if(!unifiedObjectives(state))u.terrainGoal=null;u.moveDecision={x:0,y:0};u.intent={x:0,y:0};u.move={x:0,y:0};
 const goal=state.exploration.goals?.[u.id];
 if(u.extractionRun&&goal){moveTowardGoal(state,u,goal,st.speed,dt);return;}
 if(unifiedObjectives(state)){
  const plan=selectObjective(state,u,null,st,[],goal);
  adoptTerrainObjective(state,u,plan);
  if(plan.terrain){
   const dir=terrainGoalDirection(state,u,null,st,[],dt,{selected:true});
   if(dir){u.x+=dir.x*st.speed*dt;u.y+=dir.y*st.speed*dt;bound(u,state.arena);u.move=u.intent=dir;if(dir.x||dir.y)u.facing=Math.atan2(dir.y,dir.x);return;}
  }
  if(['recuperate','wake-follow','hazard-position','benefit-position'].includes(plan.kind)&&!u.attack){moveTowardGoal(state,u,plan.point,st.speed,dt);return;}
  if(['wake-wait','rally-wait','hazard-hold'].includes(plan.kind)){u.holdingPosition=true;return;}
  if(plan.kind!=='travel')return;
 }
 if(goal&&!u.attack)moveTowardGoal(state,u,goal,travelSpeed(state,u,goal,st.speed),dt);
}



