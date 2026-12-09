// Shared high-level objective arbitration. The engine's existing attack,
// navigation, terrain and support executors retain authority over legality.
// Opt-in until matched arena and expedition comparisons justify promotion.
import {distance,attackLine,clamp} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {chooseTerrainGoal} from './terrain-tactics.js?v=engine-360-r16';
import {cooperativeEngagement,holdingOpportunity} from './positioning.js?v=engine-360-r16';
import {engagementPenalty} from './targeting.js?v=engine-360-r16';
import {terrainAt} from './terrain.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';

export const unifiedObjectives=state=>state.objectivePolicy==='unified'&&(state.aiExperiment??'production')==='production';
const weights=u=>({safety:clamp(u.chassis.weights.safety||0,0,3),protection:clamp(u.chassis.weights.protection||0,0,3),distance:clamp(u.chassis.weights.distance||0,0,3)});
const usable=(state,u,target,st)=>target?.hp>0&&distance(u,target)<=st.range&&attackLine(u,target,state.arena,st);
const locked=(state,u)=>u.attack||u.tauntedUntil>state.time||u.disengageUntil>state.time||u.followthroughCommit?.until>state.time||u.ricochetStunUntil>state.time;
const same=(a,b)=>a?.kind===b?.kind&&(a?.targetId??null)===(b?.targetId??null)&&(a?.allyId??null)===(b?.allyId??null)&&(!a?.point&&!b?.point||a?.point&&b?.point&&distance(a.point,b.point)<16);
// Proposal utility units are dimensionless and explicit: HP at risk,
// engagement access, travel time, and team value. No module/stat mutations.
export function objectiveProposals(state,u,target,st,enemies,goal=null){
 const proposals=[],w=weights(u),missing=clamp(1-u.hp/Math.max(1,u.maxHp),0,1);
 const access=enemies.some(e=>usable(state,u,e,st));
 const finishing=enemies.some(e=>usable(state,u,e,st)&&e.hp<=Math.max(1,st.damage-stats(e).defense)&&u.cd<=.15);
 if(target){
  const frustration=engagementPenalty(state,u,target,st);
  const hold=holdingOpportunity(state,u,target,st,enemies);
  proposals.push({kind:'engage',targetId:target.id,score:1.15+.12*w.distance+(access?.9:0)+(u.cd<=.15&&access?.5:0)+(finishing?1.8:0)+Math.min(.5,hold)-Math.min(.6,frustration*.25)});
 }
 if(goal)proposals.push({kind:'travel',point:goal,score:target?.55:1});
 if(locked(state,u))return [{kind:target?'engage':'hold',targetId:target?.id,score:100,locked:true}];
 // Existing terrain candidate generator already checks route legality and
 // projected harm. With no opponents, allow healing and environmental escape.
 const prior=u.terrainGoal;
 const terrain=chooseTerrainGoal(state,u,target,st,enemies,{allowUnopposed:true});
 if(terrain){
  const escape=terrain.kind==='escape';
  const score=escape?1.5+terrain.value/16+missing*1.4:
   .35+terrain.value/14+missing*.8+w.safety*.16;
  // A mandatory ground crossing should not cause endless escape/re-entry.
  // With no threats and healthy HP, ordinary route forecasting can handle it.
  if(!escape||target||!goal||missing>.45)proposals.push({kind:escape?'escape':'recover',point:terrain.point,terrain,score});
 }
 if(prior&&prior.kind!=='escape'&&prior.commitUntil>state.time&&missing>.25&&
   !terrainAt(state.arena,prior.point,state.time+.5).some(z=>z.lethal||z.damagePerSecond)){
  if(!terrain||terrain.kind!=='escape')proposals.push({kind:'recover',point:prior.point,terrain:prior,score:.9+prior.value/14+missing*.8+w.safety*.16});
 }
 if(target&&!access){
  const support=cooperativeEngagement(state,u,st,enemies);
  if(support)proposals.push({kind:'support',allyId:support.allyId,targetId:support.enemyId,point:support.point,support,score:.65+Math.max(0,support.score)*.35+w.protection*.18});
 }
 if(!proposals.length)proposals.push({kind:'hold',score:0});
 return proposals;
}
export function selectObjective(state,u,target,st,enemies,goal=null){
 if(!unifiedObjectives(state))return null;
 const previous=u.objectivePlan;
 const hasTarget=!!target,previousTarget=previous?.contextTarget??null;
 const contextChanged=previousTarget!==(target?.id??null)||!!previous?.contextGoal!==!!goal||
  (goal&&previous?.contextGoal&&distance(goal,previous.contextGoal)>12);
 const staleSupport=previous?.kind==='support'&&!state.units.some(a=>a.id===previous.allyId&&a.hp>0&&a.owner===u.owner);
 const safe=previous?.point&&!['travel','support'].includes(previous.kind)?!terrainAt(state.arena,previous.point,state.time+.5).some(z=>z.lethal||z.damagePerSecond):true;
 const committed=!!locked(state,u);
 const readyAttack=hasTarget&&u.cd<=.15&&enemies.some(e=>usable(state,u,e,st));
 if(previous&&previous.until>state.time&&!contextChanged&&!staleSupport&&safe&&!committed&&!previous.locked&&!(readyAttack&&previous.kind!=='engage'&&previous.kind!=='escape'))return previous;
 const proposals=objectiveProposals(state,u,target,st,enemies,goal);
 // Hysteresis gives a useful choice time to work, but never keeps invalid
 // objectives alive. Emergency escape and action commitments remain urgent.
 let best=null;
 for(const p of proposals){
  const rank=p.score+(same(previous,p)&&!p.locked?.18:0);
  if(!best||rank>best.rank)best={...p,rank};
 }
 const plan={...best,until:state.time+.30,contextTarget:target?.id??null,contextGoal:goal?{x:goal.x,y:goal.y}:null};
 if(!same(previous,plan))measure(state,u,'objective','switches');
 measure(state,u,'objective','evaluations');
 measure(state,u,'objective','selected:'+plan.kind);
 if(state.decisionAudit){
  const row=state.decisionAudit.units?.[u.id];
  if(row){const records=row.objectives||=[];if(records.length<(state.decisionAudit.limit||128))records.push({tick:state.tick,selected:plan.kind,proposals:proposals.map(p=>({kind:p.kind,score:p.score,targetId:p.targetId,allyId:p.allyId,point:p.point}))});}
 }
 u.objectivePlan=plan;
 return plan;
}
export function adoptTerrainObjective(state,u,plan){
 if(!plan?.terrain){u.terrainGoal=null;return;}
 if(u.terrainGoal===plan.terrain)return;
 if(u.terrainGoal&&u.terrainGoal.kind===plan.terrain.kind&&distance(u.terrainGoal.point,plan.terrain.point)<5)return;
 u.terrainGoal={...plan.terrain,path:[...plan.terrain.path],commitUntil:state.time+6,holdUntil:state.time+(plan.terrain.kind==='cover'?(u.chassis.passives.includes('regen')?2.5:.8):6)};
}
