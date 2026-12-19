import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Shared opportunity recognition for the game simulation. Bounded proposals,
// no new effects, invented knowledge, or forced rival activations.
import {staticAttackContacts} from './attack-geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {radiusOf,ATTACK_TIMING,attackTimeScale,PROJECTILE_SPEED,PROJECTILE_RADIUS} from './config.js?v=engine-360-r16';
import {distance,clamp,attackLine,clearLine,inRearSector} from './geometry.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {physicalLineClear} from './navigation.js?v=engine-360-r16';
import {objectiveCompetence,RECHARGE_UTILITIES} from './tactical-appraisal.js?v=engine-360-r16';
import {measure} from './telemetry.js?v=engine-360-r16';
import {localTargetEnemies,perceivedEnemyById} from './target-neighborhood.js?v=engine-360-r16';
// Production: refined target and reaction recognition plus conservative mobility.
// Explicit diagnostic opt-in retains the original full policy for comparison.
export const opportunitiesEnabled=(s,u,group=null)=>{
 if(s.opportunityRecognition===false)return false;
 if(s.opportunityOwners&&!s.opportunityOwners.includes(u?.owner))return s.opportunityBackgroundMobility===true&&group==='mobility';
 if(s.opportunityRecognition===true)return !group||!s.opportunityGroups||s.opportunityGroups.includes(group);
 return !group||['mobility','target','reaction'].includes(group);
};
export const conservativeOpportunities=s=>['conservative','refined'].includes(s.opportunityCalibration)||s.opportunityRecognition!==true;
export const refinedOpportunities=s=>s.opportunityCalibration==='refined'||s.opportunityRecognition==null&&s.opportunityCalibration==null;
const active=(s,v,k)=>v[k+'Until']>s.time;
const access=(s,p,e,st)=>e.hp>0&&distance(p,e)<=st.range&&attackLine(p,e,s.arena,st);
const knows=(s,u,e)=>!s.exploration||distance(u,e)<=(u.awarenessDistance??s.exploration.awarenessDistance??200)&&clearLine(u,e,s.arena);
const rechargeAt=(e,k)=>Math.max(e.mobilityCd?.[k]||0,e.reactionCd?.[k]||0);
const ready=(s,e,k)=>e.chassis.mods[k]>0&&rechargeAt(e,k)<=s.time;
const recharging=(s,e,k)=>e.chassis.mods[k]>0&&rechargeAt(e,k)>s.time+.35;
function contactTime(s,u,p,e,st,d=distance(p,e)){
 const gap=Math.max(0,d-st.range);
 return Math.max(Math.max(0,u.cd||0),gap/Math.max(1,st.speed))+ATTACK_TIMING[u.type].windup*attackTimeScale(u)+(st.delivery==='projectile'?d/(PROJECTILE_SPEED*(1+.25*(u.chassis.mods.velocity||0))):0);
}
// Estimate incremental value of the actual equipped effects at the expected
// contact time. A distant or occluded target does not receive speculative credit.
export function targetOpportunities(s,u,e,st=stats(u),p=u,enemies=[e],facts=null){
 const values={};
 if(!opportunitiesEnabled(s,u,'target')||!knows(s,u,e)||e.hp<=0||!(facts?.visible??attackLine(p,e,s.arena,st)))return values;
 const d=facts?.d??distance(p,e),time=contactTime(s,u,p,e,st,d),gap=Math.max(0,d-st.range),reachable=e.hp>0&&d<=st.range;
 if(time>1.8||gap>st.speed*.65)return values;
 const m=u.chassis.mods,es=stats(e),raw=Math.max(1,st.damage-es.defense);
 const discount=1/(1+gap/Math.max(1,st.speed)*2),at=s.time+time;
 const add=(k,v)=>{if(v>0)values[k]=v*discount;};
 const qualifies=a=>a.hp>0&&a.owner!==e.owner&&a.owner!==u.owner&&knows(s,u,a);
 const other=perceivedEnemyById(s,u,enemies,e.focus,qualifies);
 if(other&&distance(e,other)<=es.range+12&&attackLine(e,other,s.arena,es)&&(e.attack?.phase==='windup'||other.focus===e.id)){
  add('distracted',.30+.22*(1-e.hp/e.maxHp));
 }
 if(recharging(s,e,'dodge')||recharging(s,e,'backstep'))add('defensiveWindow',.22);
 if((e.cd||0)>time+.12&&!e.attack)add('recoveryWindow',.14);
 if(e.hp<=raw&&time<.8)add('finish',.35);
 if(m.precision&&e.hp/e.maxHp>.75)add('precision',Math.min(.4,m.precision*2/raw*.65));
 const mark=e.effects?.expose;
 if(mark?.owner===u.owner&&mark.sourceId!==u.id&&mark.until>at)add('expose',Math.min(.55,2*mark.stacks/raw*.8));
 if(m.resonance&&e.lastAllyHit?.owner===u.owner&&e.lastAllyHit.sourceId!==u.id&&e.lastAllyHit.time+1.5>at)add('resonance',Math.min(.45,Math.min(4,m.resonance)*1.5/raw*.75));
 if(e.effects?.sunderUntil>at)add('sunder',Math.min(.25,Math.min(es.defense,e.effects.sunder||0)/raw*.6));
 if(reachable&&(st.projectiles>1||st.piercing>0||st.area>0)){
  const radius=st.range+(st.delivery==='projectile'?PROJECTILE_RADIUS+Math.max(0,st.area)*3:st.area*9);
  const known=localTargetEnemies(s,u,enemies,radius,'contact',p).filter(a=>knows(s,u,a));
  const hits=staticAttackContacts(s,u,p,e,st,known);
  if(hits.length>1)add('multiContact',Math.min(.6,(hits.length-1)*.23));
 }
 if(m.chain&&localTargetEnemies(s,u,enemies,95,'local',e).some(a=>a!==e&&a.hp>0&&knows(s,u,a)&&distance(a,e)<=95&&clearLine(e,a,s.arena)))add('chain',Math.min(.45,.12*m.chain));
 if(m.burning&&e.hp>raw&&!(e.effects?.burn?.until>at+.7))add('burning',Math.min(.2,.05*m.burning));
 if(inRearSector(e,p.x-e.x,p.y-e.y)&&reachable)add('rear',.10);
 if(u.retaliationReady>at)add('retaliation',Math.min(.22,3/raw*.6));
 if(m.siphon&&u.hp<u.maxHp*.85)add('siphon',Math.min(.25,raw/Math.max(1,u.maxHp-u.hp)*m.siphon*.18));
 return values;
}
export function opportunityTargetBonus(s,u,e,st,enemies,needValues=true){
 const refined=refinedOpportunities(s),d=distance(u,e);
 // The refined scorer gives unreachable targets exactly zero recognition
 // bonus. Preserve full diagnostic values, but avoid computing discarded ones.
 if(!needValues&&refined&&!(e.hp>0&&d<=st.range))return {bonus:0,values:{}};
 const visible=attackLine(u,e,s.arena,st);
 if(!needValues&&refined&&!visible)return {bonus:0,values:{}};
 const reachable=e.hp>0&&d<=st.range&&visible;
 const values=targetOpportunities(s,u,e,st,u,enemies,{d,visible});
 const skill=objectiveCompetence(u),t=u.chassis.tactics||{};
 const factor=.8+skill.opportunity+.12*Math.min(3,t.opportunist||0)+skill.cooperation*.35;
 // Recovery, finish and defensive openings overlap existing target weights.
 // Use independent marginal categories, not a sum of correlated cues.
 const sum=conservativeOpportunities(s)?Math.max(values.distracted||0,values.defensiveWindow||0,values.recoveryWindow||0,values.finish||0)+Math.max(values.precision||0,values.expose||0,values.resonance||0,values.sunder||0,values.rear||0,values.retaliation||0,values.siphon||0)+Math.max(values.multiContact||0,values.chain||0,values.burning||0):Object.values(values).reduce((n,v)=>n+v,0);
 // A shielding buff is temporary; do not override a finishing blow.
 const shield=active(s,e,'shield')&&e.shield>0&&e.shieldUntil>s.time+contactTime(s,u,u,e,st,d)&&e.hp>st.damage&&Object.keys(values).length?Math.min(.22,e.shield/Math.max(1,st.damage)*.15):0;
 if(refined){
  // Only target-dependent marginal value; existing weights already reward
  // finishing, recovery, and attack access. A cooldown window must survive contact.
  if(!reachable)return {bonus:0,values};
  const at=s.time+contactTime(s,u,u,e,st,d);
  const opening=Math.max(values.distracted||0,(rechargeAt(e,'dodge')>at+.12||rechargeAt(e,'backstep')>at+.12)?values.defensiveWindow||0:0);
  const synergy=Math.max(values.precision||0,values.expose||0,values.resonance||0,values.sunder||0,values.rear||0);
  const area=Math.max(values.multiContact||0,values.chain||0,(u.effectActivations?.burning?.until||0)<=at?values.burning||0:0);
  return {bonus:clamp((opening*.35+synergy*.55+area*.45)*factor-shield*.5,-.10,.32),values};
 }
 if(conservativeOpportunities(s)){
  // Do not trade immediate legal attack access for a speculative opening.
  const otherReachable=enemies.some(a=>a!==e&&access(s,u,a,st));
  if(!reachable&&otherReachable)return {bonus:0,values};
  const scale=reachable?1:.35;
  return {bonus:clamp((sum*factor*.45-shield*.5)*scale,-.10,.32),values};
 }
 return {bonus:Math.min(1.15,sum*factor)-shield,values};
}
const safe=(s,u,p,enemies,st)=>{
 if(groundDanger(s,u,p,1)>=.5||!physicalLineClear(u,p,s.arena,radiusOf(u)+3,true))return false;
 const r=radiusOf(u)+3;
 if(p.x<20+r||p.x>arenaRight(s.arena)-r||p.y<20+r||p.y>arenaBottom(s.arena)-r)return false;
 return !s.units.some(a=>a!==u&&a.hp>0&&distance(p,a)<radiusOf(a)+radiusOf(u)+3);
};
const hostileExposure=(s,p,enemies)=>enemies.reduce((sum,e)=>{
 const es=stats(e);return sum+(attackLine(e,p,s.arena,es)?Math.max(0,1-distance(e,p)/(es.range+20))*Math.max(1,es.damage)/Math.max(.3,es.rate):0);
},0);
function beneficialPosition(s,u,target,st,enemies,goal){
 const destination=target||goal;
 if(!destination||target&&u.cd<.18&&access(s,u,target,st))return null;
 const allies=s.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&distance(u,a)<=270&&clearLine(u,a,s.arena));
 const cooling=RECHARGE_UTILITIES.some(k=>u.chassis.mods[k]>0&&rechargeAt(u,k)>s.time+.8);
 const currentDanger=hostileExposure(s,u,enemies);
 let best=null;
 for(const ally of allies){
  // Inspiration is a real radius-220 acceleration; Rally is granted on
  // actual attack release within 110. Do not pursue an unavailable benefit.
  const inspiration=cooling&&ally.chassis.passives.includes('inspiration')&&distance(u,ally)>220;
  const rally=ally.chassis.mods.rally&&ally.attack?.phase==='windup'&&distance(u,ally)>110;
  if(!inspiration&&!rally)continue;
  const radius=inspiration?206:100,d=distance(u,ally);
  const p={x:ally.x+(u.x-ally.x)*radius/d,y:ally.y+(u.y-ally.y)*radius/d};
  const travel=distance(u,p)/Math.max(1,st.speed);
  if(travel>.65||rally&&!inspiration&&travel>Math.max(0,ATTACK_TIMING[ally.type].windup*attackTimeScale(ally)-ally.attack.elapsed)||!safe(s,u,p,enemies,st))continue;
  if(target&&access(s,u,target,st)&&!access(s,p,target,st)||hostileExposure(s,p,enemies)>currentDanger+1.5||distance(p,destination)>distance(u,destination)+st.speed*.25)continue;
  const score=1.8+objectiveCompetence(u).cooperation*.5-travel*.25;
  if(!best||score>best.score)best={kind:'benefit-position',point:p,allyId:ally.id,benefit:inspiration?'inspiration':'rally',score};
 }
 return best;
}
// A brief in-game feint is a bounded reposition during an existing cooldown.
// A rival is never compelled to use a module; success is observed afterwards.
function baitPosition(s,u,target,st,enemies){
 if(!target||u.cd<.45||u.cd>1.8||u.baitCooldown>s.time||groundDanger(s,u,u,1)>.5||enemies.filter(e=>e.focus===u.id&&distance(e,u)<=stats(e).range+20&&attackLine(e,u,s.arena,stats(e))).length>1)return null;
 if(target.focus!==u.id||target.attack||!knows(s,u,target)||!ready(s,target,'dash')&&!ready(s,target,'flank'))return null;
 const es=stats(target),d=distance(u,target);
 if(st.speed<es.speed*1.08&&st.range<=es.range||d<es.range*.8||d>es.range+Math.max(st.speed*.25,32))return null;
 // Ordinary Dash pursuit becomes interesting beyond the existing +20 gap.
 // Don't spend a cooldown window pretending to lure a rival who cannot
 // reach that decision threshold even with an unobstructed retreat.
 const dashWindow=ready(s,target,'dash')&&d+Math.max(0,st.speed-es.speed)*.45>=es.range+20;
 const flankWindow=ready(s,target,'flank')&&d<=es.range+es.speed*.4;
 if(!dashWindow&&!flankWindow)return null;
 if(target.hp<=Math.max(1,st.damage-es.defense)&&access(s,u,target,st))return null;
 const old=u.objectivePlan,started=old?.kind==='utility-bait'?old.started:s.time;
 if(s.time-started>.45)return null;
 const a=Math.atan2(u.y-target.y,u.x-target.x),len=Math.min(st.speed*.30,Math.max(12,es.range+(dashWindow?25:14)-d));
 let best=null;
 for(const off of [0,.5,-.5]){
  const p={x:u.x+Math.cos(a+off)*len,y:u.y+Math.sin(a+off)*len};
  if(!safe(s,u,p,enemies,st)||distance(p,target)<=Math.max(d+5,es.range+3)||distance(p,target)>st.range+st.speed*Math.max(0,u.cd-.25))continue;
  if(hostileExposure(s,p,enemies)>hostileExposure(s,u,enemies)+.01)continue;
  const score=2.15+objectiveCompetence(u).opportunity*.35;
  if(!best)best={kind:'utility-bait',point:p,targetId:target.id,started,score,watched:['dash','flank'].filter(k=>ready(s,target,k)),damageTaken:old?.kind==='utility-bait'?old.damageTaken:(u.combatStats?.damageTaken||0)};
 }
 return best;
}
export function opportunityProposals(s,u,target,st,enemies,goal=null){
 if(!opportunitiesEnabled(s,u,'position'))return [];
 if(refinedOpportunities(s)&&(u.attack||u.tauntedUntil>s.time||u.disengageUntil>s.time||u.followthroughCommit?.until>s.time||target&&u.cd<=.25))return [];
 const proposals=[beneficialPosition(s,u,target,st,enemies,goal),baitPosition(s,u,target,st,enemies)].filter(Boolean);
 if(refinedOpportunities(s)){
  // Assess travel AND re-entry against the existing recovery budget. Retain
  // actual attack access where possible, but allow a brief out-and-back feint.
  return proposals.filter(p=>{
   if(!target)return p.kind==='benefit-position';
   const travel=distance(u,p.point)/Math.max(1,st.speed);
   const back=access(s,p.point,target,st)?0:distance(u,p.point)/Math.max(1,st.speed);
   return travel+back+.25<u.cd&&(!back||access(s,u,target,st)&&physicalLineClear(p.point,u,s.arena,radiusOf(u)+3,true));
  }).map(p=>({...p,score:p.score-.15}));
 }
 if(!conservativeOpportunities(s))return proposals;
 // A detour must fit entirely inside an existing attack recovery window.
 // No delay of a ready attack or abandonment of a reachable target.
 return proposals.filter(p=>!target||u.cd>distance(u,p.point)/Math.max(1,st.speed)+.25&&(!access(s,u,target,st)||access(s,p.point,target,st))).map(p=>({...p,score:p.score-.25}));
}
export function opportunityEnded(s,u,previous,next){
 if(refinedOpportunities(s)&&next?.kind!==previous?.kind&&['benefit-position','utility-bait'].includes(next?.kind))measure(s,u,'opportunity','selected:'+next.kind);
 if(refinedOpportunities(s)&&previous?.kind==='benefit-position'&&next?.kind!=='benefit-position'){
  const ally=s.units.find(a=>a.id===previous.allyId&&a.hp>0);
  const observed=previous.benefit==='rally'?u.rallySource===previous.allyId&&u.rallyUntil>s.time:ally&&distance(u,ally)<=220;
  measure(s,u,'opportunity',observed?'benefitReached':'benefitMissed');
 }
 if(previous?.kind==='utility-bait'&&next?.kind!=='utility-bait'){
  const e=s.units.find(a=>a.id===previous.targetId);
  const used=e&&previous.watched?.some(k=>rechargeAt(e,k)>s.time);
  if(refinedOpportunities(s))measure(s,u,'opportunity','baitEnded');
  measure(s,u,'opportunity',used?'baitObservedUse':'baitNoUse');
  if(used)u.baitObservation={until:s.time+1,damageTaken:previous.damageTaken??u.combatStats?.damageTaken??0,targetId:previous.targetId};
  u.baitCooldown=s.time+3;
 }
}

export function settleOpportunityObservation(s,u){
 const watch=u.baitObservation;
 if(!watch||s.time<watch.until&&u.hp>0)return;
 const damage=Math.max(0,(u.combatStats?.damageTaken||0)-watch.damageTaken);
 measure(s,u,'opportunity',damage>0||u.hp<=0?'baitDamageTaken':'baitNoImmediateDamage');
 measure(s,u,'opportunity','baitFollowupDamage',damage);
 u.baitObservation=null;
}
