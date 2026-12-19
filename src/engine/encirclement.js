import {actionEnemyCandidates,hasActionEnemyIndex,actionAllOther} from './action-movement-index.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {distance,movementLine,clearLine,clamp} from './geometry.js?v=engine-360-r16';
import {combatJudgmentEnabled} from './combat-judgment.js?v=engine-360-r16';

// Only the predictive pair score belongs to Combat Sense. Base safety,
// single-enemy pressure and committed-attack containment stay universal.
export function predictsEncirclement(u){
 return u.chassis.weights.safety>0&&u.chassis.tactics?.combatsense>0;
}

// Forecast living hostile opponents, irrespective of their faction. Reuse the same
// lightweight inputs across the candidate positions in one movement decision.
export function encirclementContext(state,u,enemies){
 if(!predictsEncirclement(u))return null;
 const allOther=actionAllOther(state,u,enemies);
 const live=enemies.filter(e=>e.hp>0&&e.owner!==u.owner);
 const allHostile=combatJudgmentEnabled(state,u);
 if(live.length<2||!allHostile&&!live.some(e=>e.owner!==live[0].owner&&!(Number.isNaN(e.owner)&&Number.isNaN(live[0].owner))))return null;
 const makeThreat=e=>{
  const es=stats(e),intent=e.intent||{x:0,y:0};
  const future={x:clamp(e.x+intent.x*es.speed*.9,20+es.radius,arenaRight(state.arena)-es.radius),
   y:clamp(e.y+intent.y*es.speed*.9,20+es.radius,arenaBottom(state.arena)-es.radius)};
  // A blocked forecast collapses to the live position. In a large synchronous
  // sweep, keep the unvalidated endpoint as a conservative envelope and only
  // check its terrain path if it can increase a candidate's pressure.
  const deferred=live.length>=48&&Number.isFinite(future.x)&&Number.isFinite(future.y)&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(es.radius);
  const endpoint=deferred||movementLine(e,future,state.arena,es.radius)?future:e;
  return {e,reach:es.range+es.radius+12,future:endpoint,stationary:live.length>=48&&endpoint.x===e.x&&endpoint.y===e.y,forecastRadius:deferred?es.radius:undefined,forecastClear:undefined};
 };
 const base={arena:state.arena,allHostile,riskPruning:state.encirclementPruning!==false,allies:allOther?[]:state.units.filter(a=>a.hp>0&&a.owner===u.owner&&a.id!==u.id)};
 if(!hasActionEnemyIndex(state,u,enemies)||live.length<48)return {...base,threats:live.map(makeThreat)};
 // A point or bounded sweep need not construct forecasts for distant
 // opponents. Retain the full ordered context for arbitrary callers, and
 // share rows between a live-risk query and the subsequent candidate sweep.
 const cache=new Map();let full,last;
 const rows=actors=>actors.map(e=>{let row=cache.get(e);if(!row){row=makeThreat(e);cache.set(e,row);}return row;});
 return {...base,get threats(){return full??=(cache.size?rows(live):live.map(makeThreat));},localThreats(point,padding=0){
  if(full)return full;
  // Nearby probes share a conservative cell envelope, never risk values.
  if(last&&Math.max(Math.abs(last.x-point.x),Math.abs(last.y-point.y))+padding<=last.padding)return last.rows;
  const margin=16,subset=actionEnemyCandidates(state,u,enemies,point,padding+margin,0,'risk');
  if(!subset)return this.threats;
  const result=rows(subset.filter(e=>e.hp>0&&e.owner!==u.owner));
  last={x:point.x,y:point.y,padding:padding+margin,rows:result};
  return result;
 }};
}
// One-unit conservative margin is supplied by callers. Nonfinite values
// must reach the original arithmetic, rather than being silently culled.
export function outsideEnvelope(a,b,reach){
 const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
 return Number.isFinite(dx)&&Number.isFinite(dy)&&(dx>reach||dy>reach);
}
// For dense finite rows, visit the strongest upper bounds first. The
// objective is a maximum, not a sum; the same pair products are used.
// Preserve the original ordered scan for small or exceptional inputs.
export function maxEncirclementPair(incoming,sortScratch,allHostile=false){
 if(incoming.length>=16&&incoming.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Math.abs(a.x)<=1.000000000000001&&Math.abs(a.y)<=1.000000000000001&&Number.isFinite(a.pressure)&&a.pressure>=0&&a.pressure<=1)){
  const ordered=sortScratch??[];
  let risk=0;
  if(incoming.length>=32){
   // One exact strongest-row sweep establishes a lower bound before sorting.
   // All pairs containing the anchor have been evaluated. Rows at or below
   // the current maximum cannot improve it, even at perfect separation.
   let anchorIndex=0;for(let i=1;i<incoming.length;i++)if(incoming[i].pressure>incoming[anchorIndex].pressure)anchorIndex=i;
   const anchor=incoming[anchorIndex];
   for(let i=0;i<incoming.length;i++){
    const b=incoming[i];
    if(i===anchorIndex||b.pressure<=risk||!allHostile&&anchor.owner===b.owner)continue;
    const separation=clamp((.25-anchor.x*b.x-anchor.y*b.y)/1.25,0,1);
    risk=Math.max(risk,separation*b.pressure);if(risk===1)return risk;
   }
   ordered.length=0;
   for(let i=0;i<incoming.length;i++)if(i!==anchorIndex&&incoming[i].pressure>risk)ordered.push(incoming[i]);
   if(ordered.length<2)return risk;
  }else{
   ordered.length=incoming.length;
   for(let i=0;i<incoming.length;i++)ordered[i]=incoming[i];
  }
  ordered.sort((a,b)=>b.pressure-a.pressure);
  for(let i=0;i<ordered.length&&ordered[i].pressure>risk;i++){
   const a=ordered[i];
   for(let j=i+1;j<ordered.length&&ordered[j].pressure>risk;j++){
    const b=ordered[j];if(!allHostile&&a.owner===b.owner)continue;
    const separation=clamp((.25-a.x*b.x-a.y*b.y)/1.25,0,1);
    risk=Math.max(risk,separation*b.pressure);
    if(risk===1)return risk;
   }
  }
  return risk;
 }
 let risk=0;
 const finiteIncoming=incoming.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.pressure));
 for(let i=0;i<incoming.length;i++)for(let j=i+1;j<incoming.length;j++){
  const a=incoming[i],b=incoming[j];
  if(!allHostile&&a.owner===b.owner)continue;
  // Separation is at most one, so this pair cannot improve the maximum.
  if(Math.min(a.pressure,b.pressure)<=risk)continue;
  const separation=clamp((.25-a.x*b.x-a.y*b.y)/1.25,0,1);
  risk=Math.max(risk,separation*Math.min(a.pressure,b.pressure));
  // A saturated maximum cannot be improved by any other valid pair.
  if(risk===1&&finiteIncoming){i=incoming.length;break;}
 }
 return risk;
}

// Extra safety cost from simultaneous pressure on different sides. Count
// only the strongest hostile pair; duplicate fighters do not multiply it.
// Scratch storage belongs to the short-lived context, never the simulation.
// Separate contexts cannot overwrite each other's candidate rows.
const encirclementScratch=new WeakMap();
const boundedNumber=n=>Number.isFinite(n)&&Math.abs(n)<=1e7;
const boundedPoint=p=>boundedNumber(p.x)&&boundedNumber(p.y);
// An achieved exact pair score is a lower bound on the final maximum. A
// row for which both live and approaching pressure cannot exceed it cannot
// improve any pair, even with perfect angular separation. The outward unit
// margin covers roundoff; unbounded/exceptional rows use the original scan.
function riskCutoffSquared(reach,lower,forecast){
 const r=Math.max(0,reach+(forecast?95*(1-lower):20-45*lower))+1;
 return r*r;
}
function squaredDistance(a,b){const dx=a.x-b.x,dy=a.y-b.y;return dx*dx+dy*dy;}

export function encirclementRisk(context,point){
 if(!context)return 0;
 const threats=context.localThreats?.(point)??context.threats;
 let scratch;
 if(threats.length>=24){
  scratch=encirclementScratch.get(context);
  if(!scratch){scratch={rows:[],pool:[],sorted:[],proofRows:null,proof:false};encirclementScratch.set(context,scratch);}
 }
 const incoming=scratch?.rows??[];
 incoming.length=0;
 let lower=0,seeded=false,proof=false;
 if(scratch&&context.riskPruning&&boundedPoint(point)){
  if(scratch.proofRows!==threats){
   scratch.proofRows=threats;
   scratch.proof=threats.every(r=>boundedNumber(r.reach)&&r.reach>=0&&boundedPoint(r.e)&&boundedPoint(r.future));
  }
  proof=scratch.proof;
 }
 for(const row of (context.threatQuery?.(point)??threats)){
  const {e,reach,future,stationary}=row;
  if(proof){
   // The squared bound subsumes the ordinary axis rejection in the finite
   // domain. Use one broad-phase test rather than both for surviving rows.
   if(squaredDistance(point,e)>riskCutoffSquared(reach,lower,false)&&
    ((stationary&&e.x===future.x&&e.y===future.y)||squaredDistance(point,future)>riskCutoffSquared(reach,lower,true)))continue;
  }
  // A conservative axis bound excludes threats outside both finite envelopes.
  const bound=reach+95+1;
  // Live and forecast pressure have distinct finite cutoffs. A genuinely
  // stationary row can never pass the approaching-threat comparison.
  if(!proof&&outsideEnvelope(point,e,reach+21)&&((stationary&&e.x===future.x&&e.y===future.y)||outsideEnvelope(point,future,bound)))continue;
  const now=distance(point,e),soon=stationary&&e.x===future.x&&e.y===future.y?now:distance(point,future);
  let pressure=0,source=e;
  if(now<reach+20){
   const live=clamp((reach+20-now)/45,0,1);
   if((!proof||live>lower)&&clearLine(point,e,context.arena))pressure=live;
  }
  if(soon<now-3&&soon<reach+95){
   const predicted=clamp(1-Math.max(0,soon-reach)/95,0,1);
   if(predicted>pressure&&(!proof||predicted>lower)&&clearLine(point,future,context.arena)){
    if(row.forecastRadius!==undefined&&row.forecastClear===undefined)row.forecastClear=movementLine(e,future,context.arena,row.forecastRadius);
    if(row.forecastClear!==false){pressure=predicted;source=future;}
   }
  }
  if(pressure<=0||proof&&pressure<=lower)continue;
  const d=source===e?now:soon;
  if(d<1e-6)continue;
  if(scratch){
   const i=incoming.length,row=scratch.pool[i]??(scratch.pool[i]={owner:0,x:0,y:0,pressure:0});
   row.owner=e.owner;row.x=(source.x-point.x)/d;row.y=(source.y-point.y)/d;row.pressure=pressure;
   incoming.push(row);
  }else incoming.push({owner:e.owner,x:(source.x-point.x)/d,y:(source.y-point.y)/d,pressure});
  // Use a small exact prefix (original order) to tighten subsequent row
  // bounds; retain the prefix itself so no winner or tie is displaced.
  if(proof&&!seeded&&incoming.length>=6){
   lower=maxEncirclementPair(incoming,scratch.sorted,context.allHostile);seeded=true;
  }
 }
 const risk=maxEncirclementPair(incoming,scratch?.sorted,context.allHostile);
 if(scratch)scratch.sorted.length=0;
 if(!risk)return 0;
 // Close, visible allies partially mitigate exposure, never erase it.
 let support=0;
 for(const ally of context.allies){
  if(outsideEnvelope(point,ally,111))continue;
  const d=distance(point,ally);
  if(d<110&&clearLine(point,ally,context.arena))support+=clamp(1-d/110,0,1)*.2;
 }
 return risk*(1-Math.min(.35,support));
}
