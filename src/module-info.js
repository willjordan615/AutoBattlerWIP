import {ATTACK_STAGES} from './engine/module-registry.js?v=engine-360-r16';
import {CAST_UTILITIES,castCooldown,ABILITY_PROFILES,compatibleModifiers} from './engine/cast-definitions.js?v=engine-360-r16';

// Player-facing catalog copy. Keep the original key order and dynamic cast entries.
import {details as attackDetails,summaries as attackSummaries} from './module-info/attack-copy.js?v=2026-12-18-movement-efficiency-6114';
import {details as targetingDetails,summaries as targetingSummaries} from './module-info/targeting-copy.js?v=2026-12-18-movement-efficiency-6114';
import {details as utilityDetails,summaries as utilitySummaries} from './module-info/utility-copy.js?v=2026-12-18-movement-efficiency-6114';
import {details as passiveDetails,summaries as passiveSummaries} from './module-info/passive-copy.js?v=2026-12-18-movement-efficiency-6114';
import {details as recruitmentDetails,summaries as recruitmentSummaries} from './module-info/recruitment-copy.js?v=2026-12-18-movement-efficiency-6114';
import {details as morphologyDetails,summaries as morphologySummaries} from './module-info/morphology-copy.js?v=2026-12-18-movement-efficiency-6114';
const keyOrder=["morphology:growth","morphology:shrink","attack:velocity","attack:rally","attack:resonance","attack:fortify","attack:siphon","attack:steadfast","attack:patience","attack:resolve","attack:ricochet","passive:aegis","passive:inspiration","passive:anchor","passive:wake","passive:repulsion","utility:coordinated","target:opportunist","target:recuperation","target:pursuer","target:challenger","target:underdog","unit:bruiser","unit:rogue","unit:ranged","utility:dash","utility:dodge","utility:backstep","utility:flank","utility:intercept","attack:projectiles","attack:piercing","attack:area","attack:knockback","attack:taunt","attack:range","attack:sunder","attack:precision","attack:expose","attack:disruption","attack:momentum","attack:chain","attack:burning","attack:hazardous","attack:restless","attack:followthrough","attack:disengage","target:sentinel","target:opener","target:persistence","target:pathfinder","target:adaptability","target:vanguard","target:coordinator","target:skirmish","target:combatsense","target:executioner","target:guardian","target:skirmisher","target:coward","target:duelist","target:hunter","target:aggressor","passive:regen","passive:bulwark","passive:haste","passive:focus","passive:retaliation"];
const details={...attackDetails,...targetingDetails,...utilityDetails,...passiveDetails,...recruitmentDetails,...morphologyDetails};
const summaries={...attackSummaries,...targetingSummaries,...utilitySummaries,...passiveSummaries,...recruitmentSummaries,...morphologySummaries};
export const DETAILS={
 ...Object.fromEntries(Object.entries(CAST_UTILITIES).map(([key,d])=>['utility:'+key,d.description+' Cast '+d.cast+'s · cooldown '+d.cooldown+'s (two copies: '+castCooldown(key,2).toFixed(1)+'s). Uses one utility slot. Tags: '+ABILITY_PROFILES[key].tags.join(', ')+'. Compatible modifiers: '+(compatibleModifiers(key).join(', ')||'none')+'.'+(key==='echo'?' Delivery inherits the original attack; Velocity affects projectiles only.':'')+(ABILITY_PROFILES[key].proc>0?' Hit-effect strength: '+(100*ABILITY_PROFILES[key].proc)+'%.':'')])),
 ...Object.fromEntries(keyOrder.map(key=>[key,details[key]]))
};
export const SUMMARIES={
 ...Object.fromEntries(Object.entries(CAST_UTILITIES).map(([key,d])=>['utility:'+key,d.name+' · '+d.cast+'s cast · '+d.cooldown+'s cooldown'])),
 ...Object.fromEntries(keyOrder.map(key=>[key,summaries[key]]))
};
export function cardDetail(card){
 const key=card.kind+':'+card.key;
 const detail=DETAILS[key]||card.name;
 if(card.kind==='unit')return detail+' Catch-up: if the previous round winner has more fighters than the lowest-placing surviving player, the next draft guarantees a random recruit. That player drafts first, but recruiting still costs one pick.';
 return (['coordinated','intercept'].includes(card.key)||Object.hasOwn(CAST_UTILITIES,card.key))&&card.kind==='utility'?detail:card.kind==='utility'?detail+' A second copy on the same fighter halves the cooldown without using another slot (maximum two copies).':
  card.kind==='attack'&&ATTACK_STAGES[card.key]?detail+' Category: '+ATTACK_STAGES[card.key].stage+'.':detail;
}
export function cardSummary(card){
 const key=card.kind+':'+card.key;
 const summary=SUMMARIES[key]||card.name;
 return card.kind==='utility'?'Utility · one of 2 slots · '+summary+(card.key==='intercept'?' · second copy +50% range, 3s cooldown':card.key==='summon'?' · second copy raises cap to 4, same cooldown':Object.hasOwn(CAST_UTILITIES,card.key)?' · second copy '+castCooldown(card.key,2).toFixed(1)+'s cooldown':summary.includes('cooldown')?' · second copy halves cooldown':''):
  card.kind==='passive'?'Utility · '+summary.replace(/^Utility slot · /,''):
  card.kind==='target'?'Tactics · '+summary:
  card.kind==='attack'?'Attack · '+(ATTACK_STAGES[card.key]?.stage||'effect')+' · '+summary:summary;
}
