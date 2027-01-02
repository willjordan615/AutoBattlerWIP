// Shared workload policies. Balanced is the selected default at tick entry;
// other variants remain research controls. Never derive policy from device speed,
// frame rate, or wall time.
import {createRankCutoff,seedRankCutoff} from './target-rank-bounds.js?v=engine-360-r16';
import {localTargetEnemies,nearbyTargetBodies} from './target-neighborhood.js?v=engine-360-r16';
import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {batchedFinalists} from './batched-target-plan.js';
import {arenaSupportDamage} from './target-geometry.js?v=engine-360-r16';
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
 // Eligibility cannot change during intent; each singleton consumes its
 // ordered snapshot minus itself. Avoid a second full scan and retaining
 // N almost-identical arrays for the all-hostile case.
 const eligible=state.units.filter(e=>e.hp>0&&!(e.stasisUntil>state.time));
 const byOwner=new Map();for(let i=0;i<eligible.length;i++){
  const owner=eligible[i].owner,prior=byOwner.get(owner);byOwner.set(owner,prior===undefined?i:-1);
 }
 return {
  phaseRankInputs:true,
  opponents(u){
   const ordinal=byOwner.get(u.owner);
   if(ordinal===undefined)return eligible;
   if(ordinal>=0){const row=eligible.slice();row.splice(ordinal,1);return row;}
   if(!opponents.has(u.owner))opponents.set(u.owner,eligible.filter(e=>e.owner!==u.owner));
   return opponents.get(u.owner);
  },
  statsFor(u){if(!statRows.has(u))statRows.set(u,stats(u));return statRows.get(u);}
 };
}
// Capture only observer-invariant terms; candidate focus, HP, cooldown and
// intent remain live. The common neutral, solo policy avoids zero-weight
// work, but exceptional nonfinite inputs reach the original arithmetic.
function createCheapRank(state,u,context){
 const {st,allies,allyIds,allyFocus}=context,w=u.chassis.weights;
 const range=st.range,damage=st.damage,den=Math.max(1,damage),falloff=Math.max(35,range*.5);
 const wm=w.matchElimination||0,wr=w.roundElimination||0,wu=w.underdog||0,wk=w.kill||0,wd=w.damage||0,wt=w.threat||0,wx=w.distance||0,ws=w.safety||0,wp=w.protection||0,wf=w.preferredRange||0,wi=w.independent||0,wo=w.opportunist||0,wy=w.pursuer||0,wc=w.challenger||0;
 const simple=context.neutralStandings===true&&!allies.length&&!allyIds.size&&!wm&&!wr&&!wu&&!wi&&!wo&&!wy&&!wc&&Number.isFinite(wp);
 const standard=(e,d,ratio,es,access,efficiency)=>{
  const standing=context.standingFor(e);
  return wm*standing.matchElimination+wr*standing.roundElimination+wu*standing.underdog+wk*(1-ratio)+wd*access*(.75+.25*efficiency)
   +wt*(es.damage/30+(e.focus===u.id?.5:0))+wx*(1-d/500)+ws*d/500
   +wp*Number(allyIds.has(e.focus))+wf*(1-Math.abs(d-range)/500)
   +wi*Number(allies.length>0&&!allyFocus.has(e.id))+wo*Math.max(0,Math.min(1,(e.cd||0)/Math.max(.1,es.rate)))
   +wy*(e.disengageUntil>state.time?1:Math.max(0,((e.intent?.x||0)*(e.x-u.x)+(e.intent?.y||0)*(e.y-u.y))/Math.max(1,d)))
   +wc*ratio+(u.focus===e.id?.2:0);
 };
 return (e,d,ratio,es)=>{
  const access=d<=range?.40:.40*.20/.65*Math.max(0,1-(d-range)/falloff);
  const efficiency=Math.max(0,Math.min(1,Math.max(1,damage-es.defense)/den));
  // Omitted zero-weight features must be finite, including the dot product
  // and cooldown division. For arbitrary custom inputs keep the full scorer.
  if(simple&&d<=1e12&&Number.isFinite(ratio)&&Number.isFinite(es.rate)&&Number.isFinite(e.cd||0)&&
   Math.abs(e.intent?.x||0)<=1e12&&Math.abs(e.intent?.y||0)<=1e12){
   return 0+wk*(1-ratio)+wd*access*(.75+.25*efficiency)+wt*(es.damage/30+(e.focus===u.id?.5:0))
    +wx*(1-d/500)+ws*d/500+wf*(1-Math.abs(d-range)/500)+(u.focus===e.id?.2:0);
  }
  return standard(e,d,ratio,es,access,efficiency);
 };
}
// Cheap first-stage ranking is approximate, not a mathematical upper bound.
// Preserve global perception, current target, nearest, wounded, owner variety,
// and actual available attacks; all finalists use the original full scorer.
export function shortlistTargets(state,u,enemies,context,policy){
 if(!policy||enemies.length<=policy.shortlist)return enemies;
 const {st}=context,baseRank=createCheapRank(state,u,context);
 const rankOf=context.squadThreat?(e,d,ratio,es)=>baseRank(e,d,ratio,es)+
  (u.chassis.weights.threat||0)*arenaSupportDamage(state,e,context)/30:baseRank;
 const planned=batchedFinalists(state,u,enemies,context,policy,(e,d)=>rankOf(e,d,Math.max(0,Math.min(1,e.hp/e.maxHp)),context.statsFor(e)));
 if(planned){workloadCount(state,'shortlists');workloadCount(state,'candidatesSeen',enemies.length);workloadCount(state,'finalists',planned.length);return planned;}
 const rankCutoff=context.squadThreat?null:createRankCutoff(state,u,enemies,context),verifyPruning=state.targetRankPruning==='verify';
 const seed=rankCutoff?seedRankCutoff(state,u,enemies,context,policy,rankOf):null;
 if(seed?.invalid)return enemies;
 let cutoffThreshold=seed?.threshold??-Infinity,cutoffNearest=seed?.nearest??Infinity;
 let cutoffSquared=seed?rankCutoff(cutoffThreshold,cutoffNearest):Infinity;
 const bestRows=[],accessibleRows=[];
 const order=(a,b)=>b.score-a.score||a.i-b.i;
 // The eventual fill can only need the top K rows. Keep the two highest
 // distinct-owner rows and two highest legal-access rows independently.
 function insert(rows,row,limit){
  let i=rows.length;while(i>0&&order(row,rows[i-1])<0)i--;
  if(i<limit){rows.splice(i,0,row);if(rows.length>limit)rows.pop();}
 }
 let firstOwner=null,secondOwner=null;
 let nearest=null,wounded=null,current=null;
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i],ratio=Math.max(0,Math.min(1,e.hp/e.maxHp));
  if(cutoffSquared!==Infinity&&wounded&&e.id!==u.focus&&ratio>=wounded.ratio){
   const dx=e.x-u.x,dy=e.y-u.y;
   if(dx*dx+dy*dy>cutoffSquared){
    if(verifyPruning){
     const d=distance(u,e),score=rankOf(e,d,ratio,context.statsFor(e));
     if(!Number.isFinite(score)||d<=cutoffNearest||d<=st.range||score>=cutoffThreshold)
      throw Error('Unsafe rank cutoff at tick '+state.tick+' candidate '+e.id);
    }
    continue;
   }
  }
  const d=distance(u,e),es=context.statsFor(e),score=rankOf(e,d,ratio,es);
  // A nonfinite rank is not safely comparable: fall back to exhaustive.
  if(!Number.isFinite(score)||!Number.isFinite(d)||!Number.isFinite(ratio))return enemies;
  // Avoid allocating rank rows for candidates that cannot improve any slot.
  // Strict comparisons preserve the earlier ordinal on every tie.
  const fill=bestRows[policy.shortlist-1],accessSlot=accessibleRows[1],ownerSlot=e.owner===firstOwner?.e.owner?firstOwner:secondOwner;
  const rank=!fill||score>fill.score;
  const accessRank=d<=st.range&&(!accessSlot||score>accessSlot.score);
  const ownerRank=!ownerSlot||score>ownerSlot.score;
  const isCurrent=e.id===u.focus&&(!current||score>current.score),isNearest=!nearest||d<nearest.d,isWounded=!wounded||ratio<wounded.ratio;
  if(!rank&&!accessRank&&!ownerRank&&!isCurrent&&!isNearest&&!isWounded)continue;
  const row={e,i,d,ratio,score};
  if(isCurrent)current=row;
  if(isNearest)nearest=row;
  if(isWounded)wounded=row;
  if(rank)insert(bestRows,row,policy.shortlist);
  if(accessRank&&attackLine(u,e,state.arena,st))insert(accessibleRows,row,2);
  if(ownerRank){
   if(e.owner===firstOwner?.e.owner)firstOwner=row;
   else if(!firstOwner||score>firstOwner.score){secondOwner=firstOwner;firstOwner=row;}
   else secondOwner=row;
  }
  if(rankCutoff&&nearest){
   const threshold=secondOwner&&bestRows.length===policy.shortlist?Math.max(cutoffThreshold,Math.min(bestRows[policy.shortlist-1].score,secondOwner.score)):cutoffThreshold;
   const bound=Math.min(cutoffNearest,nearest.d);
   if(threshold!==cutoffThreshold||bound!==cutoffNearest){cutoffThreshold=threshold;cutoffNearest=bound;cutoffSquared=rankCutoff(threshold,bound);}
  }
 }
 const selected=new Set();
 const add=row=>{if(row&&selected.size<policy.shortlist)selected.add(row.e);};
 add(current);
 // Retain actual attack-access alternatives, even if cheap rank overlooks them.
 for(const row of accessibleRows)add(row);
 add(bestRows[0]);add(nearest);add(wounded);
 add(firstOwner);add(secondOwner);
 for(const row of bestRows){if(selected.size>=policy.shortlist)break;add(row);}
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
 for(const a of nearbyTargetBodies(state,u,radius+18))if(a!==u&&a.hp>0){
  const limit=radius+radiusOf(a)+18;
  if(Math.abs(u.x-a.x)<limit&&Math.abs(u.y-a.y)<limit&&distance(u,a)<limit)return false;
 }
 for(const e of localTargetEnemies(state,u,enemies,35,'threat')){
  const es=stats(e);
  const limit=es.range+35;
  if(Math.abs(u.x-e.x)<=limit&&Math.abs(u.y-e.y)<=limit&&distance(u,e)<=limit)return false;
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
