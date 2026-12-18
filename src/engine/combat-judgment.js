// Live, bounded intervention when ordinary preference ranking would waste an
// attack window. Drafted preferences still select the pursuit target; taunt,
// casts, movement locks and actual attack/collision resolution remain sovereign.
import {localTargetEnemies} from './target-neighborhood.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {distance,attackLine,terrainRecoveryActive} from './geometry.js?v=engine-360-r16';
import {radiusOf,PROJECTILE_RADIUS,ATTACK_TIMING,attackTimeScale,PROJECTILE_SPEED} from './config.js?v=engine-360-r16';
import {staticAttackContacts} from './attack-geometry.js?v=engine-360-r16';

export const combatJudgmentEnabled=(state,u)=>state.combatJudgment!==false&&(!state.combatJudgmentOwners||state.combatJudgmentOwners.includes(u.owner));
const live=(state,u,e)=>e&&e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>state.time);
export function currentAttackAccess(state,u,e,st){
 return live(state,u,e)&&Math.abs(e.x-u.x)<=st.range&&Math.abs(e.y-u.y)<=st.range&&
  distance(u,e)<=st.range&&attackLine(u,e,state.arena,st)&&!terrainRecoveryActive(state,u,e);
}
export function expectedContactTime(u,e,st){
 return Math.max(0,u.cd||0)+ATTACK_TIMING[u.type].windup*attackTimeScale(u)+
  (st.delivery==='projectile'?distance(u,e)/(PROJECTILE_SPEED*(1+.25*(u.chassis.mods.velocity||0))):0);
}
// Conservative basic-hit estimate, not a guarantee: actual evasions,
// displacement, interception, impact effects and damage remain authoritative.
export function credibleFinish(state,u,e,st,es=stats(e)){
 const at=state.time+expectedContactTime(u,e,st);
 const shield=e.shieldUntil>at?Math.max(0,e.shield||0):0;
 return !(e.evadingUntil>at)&&e.hp+shield<=Math.max(1,st.damage-es.defense);
}
export function threatFocus(state,u,e){
 // Committed attackers aim at the locked target, even if preference changed.
 // Unfocused/newly moving enemies may yet turn toward us. Do not treat a
 // rival fighting someone else as harmless or an enemy body as passable.
 const id=e.attack?.phase==='windup'&&e.attack.targetId!=null?e.attack.targetId:e.focus;
 return id===u.id?1:id==null?.75:.35;
}
function threatValue(state,u,e,es,d,defense){
 const reach=es.range+es.radius+20;
 if(d>reach||!attackLine(e,u,state.arena,es))return 0;
 const readiness=e.attack?.phase==='windup'?1:Math.max(.25,1-Math.max(0,e.cd||0)/Math.max(.2,es.rate));
 return threatFocus(state,u,e)*readiness*Math.max(1,es.damage-defense)/Math.max(.2,es.rate);
}
function contactCandidates(state,u,st,enemies){
 const radius=st.range+Math.max(st.area*9,st.area*3+PROJECTILE_RADIUS);
 return localTargetEnemies(state,u,enemies,radius,'contact').filter(e=>{
  const bound=radius+radiusOf(e)+1;
  return live(state,u,e)&&Math.abs(e.x-u.x)<=bound&&Math.abs(e.y-u.y)<=bound;
 });
}
const activeStage=stage=>stage==='intent'||stage==='action'||stage==='utility';
const availableJudgment=(state,u,stage)=>combatJudgmentEnabled(state,u)&&activeStage(stage)&&
 !u.cast&&!(u.tauntedUntil>state.time)&&!(u.disengageUntil>state.time)&&
 !(u.followthroughCommit?.until>state.time)&&!(u.ricochetStunUntil>state.time);
// Retaining the actual windup target also avoids entirely redundant full
// ranking while the actor cannot act on a different preference. Death,
// perception loss, taunt and an emergency interruption invalidate it.
export function committedAttackTarget(state,u,enemies,stage,current){
 if(u.attack?.phase!=='windup'||u.attack.targetId==null||!availableJudgment(state,u,stage))return null;
 if(current?.id===u.attack.targetId&&live(state,u,current))return current;
 const target=enemies.find(e=>e.id===u.attack.targetId);
 return live(state,u,target)?target:null;
}
export function attackOpportunityTarget(state,u,selected,enemies,stage){
 if(!selected||!availableJudgment(state,u,stage))return selected;
 if(u.attack)return committedAttackTarget(state,u,enemies,stage,selected)||selected;
 if(u.cd>.10)return selected;
 const st=stats(u),access=currentAttackAccess(state,u,selected,st),w=u.chassis.weights;
 // No extra geometry on the common cooldown/committed path. During a live
 // opportunity, only in-range opponents can enter this bounded competition.
 const finishers=[],available=[];
 const insert=(rows,row,n=3)=>{
  let i=rows.length;while(i&&rows[i-1].value<row.value)i--;
  if(i<n){rows.splice(i,0,row);if(rows.length>n)rows.pop();}
 };
 let selectedFinish=false;
 for(const e of localTargetEnemies(state,u,enemies,st.range)){
  if(access&&e.hp>st.damage||!currentAttackAccess(state,u,e,st))continue;
  const es=stats(e),d=distance(u,e),finish=credibleFinish(state,u,e,st,es);
  if(access&&!finish)continue;
  const threat=threatValue(state,u,e,es,d,st.defense);
  // Preserve meaningful weights among feasible immediate alternatives. A
  // threatening one-hit finish has extra value because it removes pressure.
  const score=(w.kill||0)*(1-e.hp/Math.max(1,e.maxHp))+(w.distance||0)*(1-d/500)+
   (w.safety||0)*d/500+(w.preferredRange||0)*(1-Math.abs(d-st.range)/500)+
   (w.threat||0)*(es.damage/30+(e.focus===u.id?.5:0))+ Math.min(.75,threat/30);
  const row={e,value:score+(finish?1.2+Math.min(1,threat/14):0)};
  if(!access)insert(available,row);
  if(finish&&(e===selected||threat>0))insert(finishers,row);
  if(e===selected)selectedFinish=finish;
 }
 // Don't spend contact previews on ordinary, already productive choices.
 if(access&&!finishers.length&&!selectedFinish)return selected;
 let nearby;
 const contacts=e=>staticAttackContacts(state,u,u,e,st,nearby??=contactCandidates(state,u,st,enemies));
 // Keep an existing credible finish if the actual attack footprint reaches
 // it. Otherwise prefer another local finisher, or the real front contact.
 if(selectedFinish){
  const hits=contacts(selected);
  if(hits.includes(selected))return selected;
  for(const {e} of finishers)if(e!==selected&&contacts(e).includes(e))return e;
  const front=hits.find(e=>currentAttackAccess(state,u,e,st));
  if(front)return front;
 }
 for(const {e} of finishers)if(contacts(e).includes(e))return e;
 if(access)return selected;
 // Non-finishing alternatives use the same footprint rather than chasing
 // someone out of reach. At most three candidate sweeps; even a blocked
 // aim that hits an actual reachable opponent is productive.
 for(const {e} of available){
  const hits=contacts(e);
  if(hits.includes(e))return e;
  const front=hits.find(v=>currentAttackAccess(state,u,v,st));
  if(front)return front;
 }
 return selected;
}

// Audit-only: distinguishes a selection defect from an actual missed release;
// subsequent cast and ground-objective arbitration still controls execution.
export function recordReadySelection(state,u,selected,enemies,counts){
 if(u.attack||u.cast||u.cd>0||u.tauntedUntil>state.time||u.disengageUntil>state.time||u.followthroughCommit?.until>state.time)return;
 const st=stats(u);
 if(currentAttackAccess(state,u,selected,st))counts.readySelectedAccess=(counts.readySelectedAccess||0)+1;
 else if(localTargetEnemies(state,u,enemies,st.range).some(e=>currentAttackAccess(state,u,e,st)))counts.readyAlternateOnly=(counts.readyAlternateOnly||0)+1;
}
