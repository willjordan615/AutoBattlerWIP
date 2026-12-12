// Experimental capability policy. Legacy and the initial single-gate pilot
// remain exact controls. Shared access never modifies personal preferences.
import {BASE_WEIGHTS,METRICS} from './config.js?v=engine-360-r16';
const definitions={
 hazardousGroundPlacement:['combatsense'],
 offensiveAssessment:['combatsense','opener','persistence'],
 allyAssessment:['vanguard','coordinator','sentinel'],
 rangeAssessment:['skirmish','combatsense'],
 dangerAssessment:['skirmish','vanguard','sentinel','adaptability'],
 rivalAssessment:['opportunist'],
 strategicAssessment:['combatsense','opportunist'],
 routeRefinement:['pathfinder'],
 recoveryAssessment:['recuperation'],
 mobilityOpportunity:['pathfinder','combatsense','skirmish','opener'],
 reactionAssessment:['vanguard','skirmish','combatsense','sentinel'],
 positionOpportunity:['coordinator','opener','combatsense']
};
export const REASONING_CAPABILITIES=Object.freeze(Object.fromEntries(Object.entries(definitions).map(([k,v])=>[k,Object.freeze(v)])));
export const capabilityPolicy=s=>['capability-personal','capability-shared'].includes(s.reasoningPolicy);
const keys=Object.keys(definitions);
const bits=Object.fromEntries(keys.map((k,i)=>[k,1<<i]));
const all=(1<<keys.length)-1;
const tacticBits={};
for(const k of keys)for(const t of definitions[k])tacticBits[t]=(tacticBits[t]||0)|bits[k];
const ownMask=(state,u)=>{
 let mask=0;
 for(const [key,count] of Object.entries(u.chassis.tactics||{}))if(count>0){
  let grant=tacticBits[key]||0;
  // Audit-only filter on this Tactic's own grants, never other carriers.
  const audit=state.combatSenseAudit;
  if(key==='combatsense'&&audit?.owner===u.owner){
   if(audit.allow)grant&=audit.allow.reduce((n,k)=>n|(bits[k]||0),0);
   if(audit.extra)grant|=audit.extra.reduce((n,k)=>n|(bits[k]||0),0);
  }
  mask|=grant;
 }
 return mask;
};
// Live masks are small, deterministic, bounded by squad size. No mutable
// cached grants survive a carrier death, and no perception is shared.
export function reasoningMask(state,u){
 const mode=state.reasoningPolicy??'legacy';
 if(mode==='legacy')return all;
 if(u.hp<=0)return 0;
 let mask=ownMask(state,u);
 if(mode==='shared'||mode==='capability-shared')for(const a of state.units)if(a!==u&&a.hp>0&&a.owner===u.owner)mask|=ownMask(state,a);
 return capabilityPolicy(state)?mask:(all&~bits.hazardousGroundPlacement)|(mask&bits.hazardousGroundPlacement);
}
export function hasReasoning(state,u,capability,mask=undefined){
 if(!(capability in bits))throw Error('Unknown reasoning capability: '+capability);
 return !!((mask??reasoningMask(state,u))&bits[capability]);
}
// Keep every authored/drafted delta, including legacy targeting cards.
// Chassis defaults contribute only when the corresponding skill is unlocked.
const featureCapability={
 kill:'offensiveAssessment',damage:'offensiveAssessment',threat:'dangerAssessment',
 allyProximity:'allyAssessment',safety:'dangerAssessment',protection:'allyAssessment',
 ability:'offensiveAssessment',isolation:'rivalAssessment',preferredRange:'rangeAssessment',
 coordinated:'allyAssessment',independent:'allyAssessment',opportunist:'rivalAssessment',
 pursuer:'offensiveAssessment',challenger:'strategicAssessment',
 matchElimination:'strategicAssessment',roundElimination:'strategicAssessment',underdog:'strategicAssessment'
};
export function reasoningWeights(state,u,mask){
 if(!capabilityPolicy(state))return u.chassis.weights;
 const base=BASE_WEIGHTS[u.type],w=u.chassis.weights,result={};
 for(let i=0;i<METRICS.length;i++){
  const k=METRICS[i],n=base[i]||0,delta=(w[k]||0)-n;
  const allowed=k!=='distance'&&hasReasoning(state,u,featureCapability[k],mask);
  result[k]=delta+(allowed?n:0);
 }
 return result;
}
export function hasDraftedWeights(u,metrics=METRICS){
 const base=BASE_WEIGHTS[u.type],w=u.chassis.weights;
 return metrics.some(k=>Math.abs((w[k]||0)-(base[METRICS.indexOf(k)]||0))>1e-8);
}
export const detailedTargetMask=mask=>!!(mask&(bits.offensiveAssessment|bits.allyAssessment|bits.rangeAssessment|bits.dangerAssessment|bits.rivalAssessment|bits.strategicAssessment));
export const detailedPositionMask=mask=>!!(mask&(bits.offensiveAssessment|bits.allyAssessment|bits.rangeAssessment|bits.dangerAssessment|bits.rivalAssessment));
