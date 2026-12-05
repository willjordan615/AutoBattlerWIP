// Offline-trained draft evaluator. No combat simulation in runtime scoring.
import {stats} from './engine/stats.js?v=engine-360-r13';
import {rosterFeatures,predictDraft} from './draft-empirical.js?v=engine-360-r13';
import {projectDraft} from './draft-coherence.js?v=engine-360-r13';
export const HORIZON_POLICIES=['horizon','horizonBlend','horizonGuard','immediateBlend'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function capacity(player){
 const n=player.squad.length;
 return player.squad.reduce((a,chassis)=>{
  const st=stats({type:chassis.type,chassis,squadSize:n,livingAllies:n-1});
  a.hp+=st.hp;a.dps+=st.damage/st.rate;a.slots+=Math.max(0,2-chassis.passives.length);
  return a;
 },{hp:0,dps:0,slots:0});
}
export function draftStructure(player,card,slot=0,passiveSlot=0){
 const u=player.squad[slot];
 const old=u?.passives?.length>=2?u.passives[passiveSlot]:null;
 return {recruit:card.kind==='unit',replace:Boolean((card.kind==='passive'||card.kind==='utility')&&old&&old!==card.key&&!(card.kind==='utility'&&u.passives.includes(card.key)))};
}
export function horizonFeatures(player,card,slot=0,passiveSlot=0,context={}){
 const next=projectDraft(player,card,slot,passiveSlot);if(!next)return null;
 const a=rosterFeatures(player,context),b=rosterFeatures(next,context),f={};
 const add=(k,v)=>{if(Math.abs(v)>1e-8)f[k]=v;};
 for(const k of new Set([...Object.keys(a),...Object.keys(b)]))add(k,(b[k]||0)-(a[k]||0));
 const before=capacity(player),after=capacity(next),structure=draftStructure(player,card,slot,passiveSlot);
 add('capacity:hp',2*(after.hp-before.hp)/Math.max(1,before.hp));
 add('capacity:dps',2*(after.dps-before.dps)/Math.max(1,before.dps));
 add('capacity:freeSlots',(after.slots-before.slots)/2);
 if(structure.recruit){
  add('investment:recruit:'+player.squad.length,1);
  add('investment:recruit:early',clamp((8-(context.round||1))/7,0,1));
  add('investment:recruit:health',clamp(player.hp/100,0,1));
 }
 if(structure.replace)add('investment:slotReplacement',1);
 return f;
}
export function horizonParts({mode,profile,neutral,features,structure,models,confidence=1}){
 const model=mode==='immediateBlend'?models?.immediate:models?.horizon;
 const predicted=predictDraft(features,model);
 if(predicted===null||!Number.isFinite(predicted))return profile.parts;
 if(mode==='horizon'){
  const taste=clamp((profile.score-neutral.score)*.4,-3,3);
  return [{reason:'Measured multi-round value',points:21+40*predicted},...(taste?[{reason:'Persistent personality preference',points:taste}]:[])];
 }
 // Preserve the established profile score and test the learned signal as
 // an additive bounded correction, not a replacement for persistent investment.
 const limit=mode==='horizonGuard'&&(structure.recruit||structure.replace)?2:7;
 const correction=clamp(predicted*50,-limit,limit)*clamp(confidence,0,1);
 return [...profile.parts,{reason:mode==='immediateBlend'?'Measured immediate correction':'Measured multi-round correction',points:Number(correction.toFixed(3))}];
}
