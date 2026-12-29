import {UTILITY_MODULES} from '../src/headless.js';

// Prices are quoted in whole Crowns. Above ten picks the first six extra
// drafts double the price, with smaller increases as the squad grows.
export function drawCost(picks){
 if(picks<=10)return 4000*Math.max(1,picks);
 return 1000*Math.round(40*(1+Math.log2(1+(picks-10)/6)));
}

// The first fighter is free. Utility stacks occupy one slot and their
// module label represents the entire stack. Do not count that label twice.
export function activePicks(squad){
 let count=squad.length-1;
 for(const unit of squad){
  count+=unit.modules.filter(m=>!m.passiveSlot&&m.kind!=='utility'&&m.kind!=='passive').length;
  for(const key of unit.passives)count+=UTILITY_MODULES.includes(key)?Math.max(1,unit.mods[key]||0):1;
 }
 return count;
}

// A slot swap can leave the price unchanged. Bind a quote to its revision
// so a delayed confirmation can never pay for another board.
export const draftRevision='(SELECT COUNT(*) FROM champion_rewards WHERE entry_id=s.id AND claimed=1)';
