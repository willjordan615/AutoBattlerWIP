// Phase-scoped broad phase for exact local movement and target reach. Only cell
// membership and conservative maximum reaches are shared across actors.
// Scores, visibility, eligibility and the original ordinal order remain live.
import {createSpatialGrid} from './spatial-grid.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {stats,speedOf} from './stats.js?v=engine-360-r16';
import {clamp} from './geometry.js?v=engine-360-r16';
import {trackActionPositions} from './action-position-tracking.js?v=engine-360-r16';

const activeIndices=new WeakMap();
const safe=n=>Number.isFinite(n)&&Math.abs(n)<1e12;
const safePoint=p=>safe(p?.x)&&safe(p?.y);
const rankNumber=n=>Number.isFinite(n)&&Math.abs(n)<=1e7;

export function createActionMovementIndex(state){
 if(state.units.length<100||state.actionMovementIndex===false)return null;
 // At smaller crowded layouts, an ordered scan is cheaper than a grid.
 if(state.units.length<200&&state.actionMovementIndex!=='verify'){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const a of state.units){x0=Math.min(x0,a.x);x1=Math.max(x1,a.x);y0=Math.min(y0,a.y);y1=Math.max(y1,a.y);}
  if(Math.max(x1-x0,y1-y0)<720)return null;
 }
 const verify=state.actionMovementIndex==='verify';
 const trackRank=state.targetRankPruning!==false&&(state.units.length>=192||state.targetRankPruning==='verify');
 let units,members,ordinals,byId,grid,xs,ys,current=null,enemies=null,enemySet=null,allOtherRoster=null,unknown=false,valid=true;
 let maxRadius,maxTravel,maxPosition,maxRisk,maxForecast,maxRange,span,maxDamage,maxIntent,rankSafe;
 const dirty=new Set(),indices=[];
 function facts(a,check=false){
  const st=stats(a),radius=radiusOf(a),speed=speedOf(a),intent=a.intent||{x:0,y:0};
  const travel=Math.max(Math.abs(intent.x*speed),Math.abs(intent.y*speed),Math.abs(intent.x*st.speed),Math.abs(intent.y*st.speed));
  const position=Math.max(90,st.range+st.radius+35,st.range+80,st.range)+1;
  const risk=st.range+st.radius+12+96;
  const fx=clamp(a.x+intent.x*st.speed*.9,20+st.radius,arenaRight(state.arena)-st.radius);
  const fy=clamp(a.y+intent.y*st.speed*.9,20+st.radius,arenaBottom(state.arena)-st.radius);
  const forecast=Math.max(Math.abs(fx-a.x),Math.abs(fy-a.y));
  const finite=safePoint(a)&&radius>=0&&st.range>=0&&[radius,travel,position,risk,forecast,st.damage,st.range].every(safe);
  // A tighter numerical domain supports a provable far-rank upper bound.
  // Keep it independent of movement validity; unusual rank inputs disable
  // only the ranking shortcut, never ordinary clearance or scoring.
  const ix=intent.x||0,iy=intent.y||0;
  const rankFinite=trackRank&&rankNumber(a.x)&&rankNumber(a.y)&&rankNumber(st.damage)&&rankNumber(st.defense)&&rankNumber(st.rate)&&rankNumber(a.cd||0)&&rankNumber(ix)&&rankNumber(iy)&&Number.isFinite(Math.max(0,Math.min(1,a.hp/a.maxHp)));
  if(check){
   if(trackRank&&rankSafe&&(!rankFinite||st.damage>maxDamage||Math.abs(ix)+Math.abs(iy)>maxIntent))throw Error('Untracked rank bounds at tick '+state.tick+' actor '+a.id);
   if(!finite||radius>maxRadius||travel>maxTravel||position>maxPosition||risk>maxRisk||forecast>maxForecast||st.range>maxRange)
    throw Error('Untracked movement-index bounds at tick '+state.tick+' actor '+a.id);
   return;
  }
  if(trackRank){
   if(!rankFinite)rankSafe=false;
   else {maxDamage=Math.max(maxDamage,st.damage);maxIntent=Math.max(maxIntent,Math.abs(ix)+Math.abs(iy));}
  }
  if(!finite)valid=false;
  else {
   maxRadius=Math.max(maxRadius,radius);maxTravel=Math.max(maxTravel,travel);
   maxPosition=Math.max(maxPosition,position);maxRisk=Math.max(maxRisk,risk);maxForecast=Math.max(maxForecast,forecast);maxRange=Math.max(maxRange,st.range);
  }
 }
 function rebuild(){
  units=state.units;members=units.slice();ordinals=new Map(members.map((a,i)=>[a,i]));
  xs=members.map(a=>a.x);ys=members.map(a=>a.y);
  byId=new Map();for(const a of members){if(byId.has(a.id)){byId=null;break;}byId.set(a.id,a);}
  valid=rankSafe=true;maxRadius=maxTravel=maxPosition=maxRisk=maxForecast=maxRange=maxDamage=0;maxIntent=1;
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const a of members){facts(a);x0=Math.min(x0,a.x);x1=Math.max(x1,a.x);y0=Math.min(y0,a.y);y1=Math.max(y1,a.y);}
  span=Math.max(x1-x0,y1-y0);
  grid=valid?createSpatialGrid(members,96):null;
  dirty.clear();unknown=false;
 }
 function mark(a){if(ordinals.has(a))dirty.add(a);else unknown=true;}
 function refresh(){
  if(unknown||units!==state.units||members.length!==state.units.length)rebuild();
  else for(const a of dirty){
   const i=ordinals.get(a);
   facts(a);
   if(a.x!==xs[i]||a.y!==ys[i]){if(valid)grid?.update(i,a);xs[i]=a.x;ys[i]=a.y;}
  }
  dirty.clear();
  if(verify&&valid)for(let i=0;i<members.length;i++){
   const a=state.units[i];
   if(a!==members[i]||a!==current&&(a.x!==xs[i]||a.y!==ys[i]))throw Error('Untracked movement-index position at tick '+state.tick+' ordinal '+i);
   if(a!==current)facts(a,true);
  }
 }
 function candidates(u,point,span,seconds,kind){
  if(u!==current||!safePoint(point)||!safe(span)||span<0||!safe(seconds)||seconds<0)return null;
  refresh();
  if(!valid||!grid)return null;
  let reach=kind==='clearance'?span+maxRadius+maxTravel*seconds:
   kind==='position'?Math.max(span,maxPosition)+maxTravel*.45+seconds:
   kind==='local'?span:kind==='threat'?span+maxRange:kind==='contact'?span+maxRadius:
   maxRisk+maxForecast+span;
  // Covers conservative axis rounding and grid boundaries. All callers still
  // perform their original exact geometry, distances and summation.
  reach+=2;
  if(!safe(reach)||reach<0)return null;
  grid.queryInto(point,reach,indices);
  if(indices.length>=members.length*.82)return null;
  return indices.map(i=>members[i]);
 }
 rebuild();
 const untrack=trackActionPositions(state,mark);
 const frame={
  actor(u){if(current)mark(current);current=u;enemies=enemySet=allOtherRoster=null;},
  opponents(u,list,canonical=false){if(u===current){
   enemies=list;enemySet=null;
   // The engine's canonical unrestricted list excludes the current fighter.
   // Length N-1 proves every other member is present, so no N-entry Set is
   // needed for a local query. Arbitrary/perceived lists still use exact membership.
   allOtherRoster=canonical&&list.length===state.units.length-1?state.units:null;
  }},
  candidates,
  allOther(u,list){return u===current&&list===enemies&&allOtherRoster===state.units&&units===state.units&&!unknown&&members.length===state.units.length&&list.length===members.length-1;},
  enemyById(u,list,id){
   if(!byId||!frame.allOther(u,list)||Number.isNaN(id))return undefined;
   const e=byId.get(id);return e&&e!==u?e:null;
  },
  rankBounds(u,list){
   if(!trackRank||u!==current||list!==enemies||list.length<48)return null;
   refresh();return valid&&rankSafe?{maxDamage,maxIntent}:null;
  },
  hasEnemies(u,list){
   // A grid only pays for forecast contexts when the scene is substantially
   // wider than the largest possible forecast envelope.
   return u===current&&list===enemies&&list.length>=48&&(verify||span>=Math.max(720,3*(maxRisk+maxForecast)));
  },
  enemyCandidates(u,list,point,span,seconds,kind){
   const local=kind==='local'||kind==='threat'||kind==='contact';
   if(local?u!==current||list!==enemies||list.length<48:!frame.hasEnemies(u,list))return null;
   const rows=candidates(u,point,span,seconds,kind);
   if(!rows||rows.length>=list.length*.82)return null;
   if(frame.allOther(u,list))return rows.filter(e=>e!==u);
   enemySet??=new Set(list);
   return rows.filter(e=>enemySet.has(e));
  },
  close(){untrack();if(activeIndices.get(state)===frame)activeIndices.delete(state);}
 };
 activeIndices.set(state,frame);
 return frame;
}
export function actionClearanceCandidates(state,u,point,span,seconds){
 return activeIndices.get(state)?.candidates(u,point,span,seconds,'clearance')??null;
}
export function actionEnemyCandidates(state,u,enemies,point,span,padding,kind){
 return activeIndices.get(state)?.enemyCandidates(u,enemies,point,span,padding,kind)??null;
}
export function hasActionEnemyIndex(state,u,enemies){
 return activeIndices.get(state)?.hasEnemies(u,enemies)??false;
}

export function actionRankBounds(state,u,enemies){
 return activeIndices.get(state)?.rankBounds(u,enemies)??null;
}

// Only the registered, canonical all-other roster proves membership by ID.
// undefined means no proof; null means definitely absent.
export function actionEnemyById(state,u,enemies,id){return activeIndices.get(state)?.enemyById(u,enemies,id);}
export function actionAllOther(state,u,enemies){return activeIndices.get(state)?.allOther(u,enemies)??false;}
