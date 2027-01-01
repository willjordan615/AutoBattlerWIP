import {UTILITY_MODULES} from '../src/headless.js';

// The Crown floor covers the first ten active picks. Six further picks
// double it; logarithmic growth continues in 250-Crown increments.
export function drawCost(picks){
 const base=5000,increment=250;
 if(picks<=10)return base;
 return increment*Math.round(base/increment*(1+Math.log2(1+(picks-10)/6)));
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
