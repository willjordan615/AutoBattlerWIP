// Shared workload policies. Balanced is the selected default at tick entry;
// other variants remain research controls. Never derive policy from device speed,
// frame rate, or wall time.
import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';

const presets=Object.freeze({
 conservative:Object.freeze({shortlist:12,travelTargetTicks:5,travelMovementTicks:5,risk:.08,coarse:false}),
 balanced:Object.freeze({shortlist:8,travelTargetTicks:6,travelMovementTicks:6,risk:.15,coarse:true}),
 aggressive:Object.freeze({shortlist:6,travelTargetTicks:9,travelMovementTicks:8,risk:.25,coarse:true,refine:true}),
 dense:Object.freeze({shortlist:12,travelTargetTicks:5,travelMovementTicks:5,risk:.08,coarse:false,denseStride:2,denseIntentTicks:6,denseMoveTicks:4,denseRisk:.55}),
 denseFast:Object.freeze({shortlist:10,travelTargetTicks:5,travelMovementTicks:5,risk:.08,coarse:false,denseStride:4,denseIntentTicks:9,denseMoveTicks:5,denseRisk:.65})
});
export function workloadPolicy(state,u){
 const config=state.workloadPolicy;
 if(!config||config.owners&&!config.owners.includes(u.owner))return null;
 const mode=config.mode==='local'?(state.localWorkloadRows?.get(u)?.mode==='denseFast'?'denseFast':'balanced'):config.mode;
 if(!Object.hasOwn(presets,mode))return null;
 const policy=presets[mode];
 // Refined variants are deliberately density-gated. Preserve ordinary FFA.
 if(config.mode!=='local'&&policy.denseStride&&state.units.length<24)return null;
 return policy;
}
export function workloadCount(state,key,n=1){
 const counters=state.workloadCounts||={};
 counters[key]=(counters[key]||0)+n;
}
// Intent is a stationary phase. Membership, coordinates, HP and stat inputs
// do not change here; focus and intent are deliberately not cached.
// Exploration perception is never replaced with an omniscient enemy list.
export function createIntentIntel(state){
 const opponents=new Map(),statRows=new Map();
 return {
  opponents(u){
   if(!opponents.has(u.owner))opponents.set(u.owner,state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time)));
   return opponents.get(u.owner);
  },
  statsFor(u){if(!statRows.has(u))statRows.set(u,stats(u));return statRows.get(u);}
 };
}
// Cheap first-stage ranking is approximate, not a mathematical upper bound.
// Preserve global perception, current target, nearest, wounded, owner variety,
// and actual available attacks; all finalists use the original full scorer.
export function shortlistTargets(state,u,enemies,context,policy){
 if(!policy||enemies.length<=policy.shortlist)return enemies;
 const {st,allies,allyIds,allyFocus}=context,w=u.chassis.weights;
 const rows=[],ownerBest=new Map();
 const order=(a,b)=>b.score-a.score||a.i-b.i;
 let nearest=null,wounded=null,current=null;
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i],d=distance(u,e),es=context.statsFor(e),ratio=Math.max(0,Math.min(1,e.hp/e.maxHp));
  const access=d<=st.range?.40:.40*.20/.65*Math.max(0,1-(d-st.range)/Math.max(35,st.range*.5));
  const efficiency=Math.max(0,Math.min(1,Math.max(1,st.damage-es.defense)/Math.max(1,st.damage)));
  const standing=context.standingFor(e);
  const score=(w.matchElimination||0)*standing.matchElimination+(w.roundElimination||0)*standing.roundElimination+(w.underdog||0)*standing.underdog+(w.kill||0)*(1-ratio)+(w.damage||0)*access*(.75+.25*efficiency)
   +(w.threat||0)*(es.damage/30+(e.focus===u.id?.5:0))
   +(w.distance||0)*(1-d/500)+(w.safety||0)*d/500
   +(w.protection||0)*Number(allyIds.has(e.focus))
   +(w.preferredRange||0)*(1-Math.abs(d-st.range)/500)
   +(w.independent||0)*Number(allies.length>0&&!allyFocus.has(e.id))
   +(w.opportunist||0)*Math.max(0,Math.min(1,(e.cd||0)/Math.max(.1,es.rate)))
   +(w.pursuer||0)*(e.disengageUntil>state.time?1:Math.max(0,((e.intent?.x||0)*(e.x-u.x)+(e.intent?.y||0)*(e.y-u.y))/Math.max(1,d)))
   +(w.challenger||0)*ratio+(u.focus===e.id?.2:0);
  // A nonfinite rank is not safely comparable: fall back to exhaustive.
  if(!Number.isFinite(score)||!Number.isFinite(d)||!Number.isFinite(ratio))return enemies;
  const row={e,i,d,ratio,score};rows.push(row);
  if(e.id===u.focus&&(!current||order(row,current)<0))current=row;
  const previous=ownerBest.get(e.owner);
  if(!previous||score>previous.score)ownerBest.set(e.owner,row);
  if(!nearest||d<nearest.d)nearest=row;
  if(!wounded||ratio<wounded.ratio)wounded=row;
 }
 rows.sort(order);
 const selected=new Set();
 const add=row=>{if(row&&selected.size<policy.shortlist)selected.add(row.e);};
 add(current);
 // Retain actual attack-access alternatives, even if cheap rank overlooks them.
 let accessible=0;
 for(const row of rows)if(row.d<=st.range&&attackLine(u,row.e,state.arena,st)){
  add(row);if(++accessible>=2)break;
 }
 add(rows[0]);add(nearest);add(wounded);
 let firstOwner=null,secondOwner=null;
 for(const row of ownerBest.values()){
  if(!firstOwner||order(row,firstOwner)<0){secondOwner=firstOwner;firstOwner=row;}
  else if(!secondOwner||order(row,secondOwner)<0)secondOwner=row;
 }
 add(firstOwner);add(secondOwner);
 for(const row of rows){if(selected.size>=policy.shortlist)break;add(row);}
 const finalists=enemies.filter(e=>selected.has(e));
 workloadCount(state,'shortlists');workloadCount(state,'candidatesSeen',enemies.length);workloadCount(state,'finalists',finalists.length);
 return finalists;
}
// Extended deliberation only on uncomplicated approach, never when the
// actor is under pressure, close to a body, blocked or actively attacking.
export function quietApproach(state,u,target,st,enemies,risk,policy){
 if(!policy||!target||u.attack||u.cast||u.tauntedUntil>state.time||u.disengageUntil>state.time||
   u.revisedMobilityAt===state.time||risk>policy.risk||distance(u,target)<=st.range+30||
   !attackLine(u,target,state.arena,st))return false;
 const radius=radiusOf(u);
 for(const a of state.units)if(a!==u&&a.hp>0){
  const d=distance(u,a);
  if(d<radius+radiusOf(a)+18)return false;
 }
 for(const e of enemies){
  const es=stats(e);
  if(distance(u,e)<=es.range+35)return false;
 }
 return true;
}
// Only extend dense travel while actual decisions remain stable. Emergency,
// high-risk, blocked and exposed movement remain on the ordinary path.
export function denseMovementEligible(args,policy){
 const {state,u,target,exposed,recovering,frustration,terrainBlocked,hasGoal,currentRisk}=args;
 return !!(policy?.denseStride&&target&&!exposed&&!recovering&&frustration<.45&&!terrainBlocked&&hasGoal&&currentRisk<=policy.denseRisk&&
  !u.attack&&!u.cast&&!(u.tauntedUntil>state.time)&&!(u.disengageUntil>state.time)&&u.revisedMobilityAt!==state.time);
}
export function adaptiveMovementInterval(args,base){
 const {state,u,target,st,enemies,exposed,recovering,frustration,terrainBlocked,hasGoal,currentRisk}=args;
 const p=workloadPolicy(state,u);
 if(!p||exposed||recovering||frustration>=.65||terrainBlocked||!hasGoal)return base;
 if(denseMovementEligible(args,p))return Math.max(base,p.denseMoveTicks);
 return quietApproach(state,u,target,st,enemies,currentRisk,p)?Math.max(base,p.travelMovementTicks):base;
}
