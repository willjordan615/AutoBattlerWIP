// Presentation-only interpretation of the shared assign() rules. Never changes a draft.
import {canEquip} from '../src/headless.js';
export const visibleSquad=squad=>squad.map((u,slot)=>({slot,type:u.type,mods:u.mods,passives:u.passives,modules:u.modules,tactics:u.tactics}));
export function draftTarget(squad,card,slot=0,passiveSlot=0){
 if(!card)return {action:'skip',fighterSlot:null,utilitySlot:null,replaced:null};
 if(card.kind==='unit')return {action:'recruit',fighterSlot:squad.length,utilitySlot:null,replaced:null};
 const u=squad[slot];let action='equip',utilitySlot=null,replaced=null;
 if(card.kind==='utility'||card.kind==='passive'){
  const existing=card.kind==='utility'?u.passives.indexOf(card.key):-1;
  if(existing>=0){action='upgrade';utilitySlot=existing;}
  else{utilitySlot=u.passives.length<2?u.passives.length:passiveSlot;replaced=u.passives[utilitySlot]??null;if(replaced!==null)action='replace';}
 }else if(card.kind==='morphology'){
  const previous=card.key==='growth'?'shrink':'growth';if(u.mods[previous]){action='replace';replaced=previous;}
 }else if(u.modules.some(m=>m.kind===card.kind&&m.key===card.key))action='stack';
 return {action,fighterSlot:slot,utilitySlot,replaced};
}
export function draftOptions(squad,card){
 if(card.kind==='unit')return [{slot:0,passiveSlot:0,...draftTarget(squad,card)}];
 return squad.flatMap((u,slot)=>{
  if(!canEquip(u,card))return [];
  const both=(card.kind==='utility'||card.kind==='passive')&&u.passives.length>=2&&!(card.kind==='utility'&&u.passives.includes(card.key));
  return (both?[0,1]:[0]).map(passiveSlot=>({slot,passiveSlot,...draftTarget(squad,card,slot,passiveSlot)}));
 });
}
