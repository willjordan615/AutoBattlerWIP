import {CHASSIS,squadStatMultiplier} from './simulation.js?v=engine-360-r16';
import {legal,canEquip,assign} from './headless.js?v=engine-360-r16';
import {stats} from './engine/stats.js?v=engine-360-r16';
import {CAST_UTILITIES,castCooldown} from './engine/cast-definitions.js?v=engine-360-r16';
// Preview the authoritative assignment on an isolated, one-turn copy. Never
// mutate the live match, consume its RNG, or run a combat simulation.
const PREVIEW_STATS={hp:'HP',damage:'DMG',defense:'DEF',speed:'Speed',range:'Range',rate:'Interval',radius:'Size',projectiles:'Shots',piercing:'Pierce',area:'Area',knockback:'Knockback'};
export const cleanName=name=>name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,'');
const number=value=>String(Math.round(value*100)/100);
const unitStats=(unit,size)=>stats({type:unit.type,chassis:unit,squadSize:size,livingAllies:size-1,hp:1,stateTime:0});
export function previewDraftAssignment(player,card,index=0,passive=0){
 if(!card||!legal(player,card)||card.kind!=='unit'&&(!player.squad[index]||!canEquip(player.squad[index],card)))return null;
 const copy=JSON.parse(JSON.stringify(player)),offer={...card,uid:'preview'};
 const sandbox={phase:'draft',players:[copy],draft:{order:[0],turn:0,pool:[offer],picks:[]}};
 try{assign(sandbox,0,offer.uid,index,passive);}catch{return null;}
 if(card.kind==='unit'){
  const next=unitStats(copy.squad.at(-1),copy.squad.length);
  return {recipient:CHASSIS[card.key].name,changes:['Squad '+player.squad.length+' → '+copy.squad.length,'New fighter: '+number(next.hp)+' HP · '+number(next.damage)+' DMG','Team base HP and damage '+number(squadStatMultiplier(player.squad.length)*100)+'% → '+number(squadStatMultiplier(copy.squad.length)*100)+'%'],statsAfter:next,squadSize:copy.squad.length,squadStatsBefore:player.squad.map(u=>unitStats(u,player.squad.length)),squadStatsAfter:copy.squad.map(u=>unitStats(u,copy.squad.length)),condition:null,visual:{type:'recruit',beforeCount:player.squad.length,afterCount:copy.squad.length,beforePercent:number(squadStatMultiplier(player.squad.length)*100),afterPercent:number(squadStatMultiplier(copy.squad.length)*100)}};
 }
 const condition=player.squad.length===1?(['coordinated','exchange','enlarge'].includes(card.key)?'Requires a drafted teammate · inactive while solo':['intercept','aegis','inspiration'].includes(card.key)?'Requires an eligible ally · none in current squad':null):null;
 const before=player.squad[index],after=copy.squad[index],a=unitStats(before,player.squad.length),b=unitStats(after,copy.squad.length),changes=[];
 let visual=null;
 for(const [key,label] of Object.entries(PREVIEW_STATS))if(number(a[key])!==number(b[key]))changes.push(label+' '+number(a[key])+' → '+number(b[key])+(key==='rate'?'s':''));
 if(card.kind==='utility'||card.kind==='passive'){
  const i=after.passives.indexOf(card.key),old=before.passives[i];
  visual={type:'slot',index:i,before:[before.passives[0]??null,before.passives[1]??null],after:[after.passives[0]??null,after.passives[1]??null]};
  if(old&&old!==card.key)changes.push('Replaces '+cleanName(before.modules.find(m=>m.passiveSlot===i+1)?.name||old));
  const count=after.mods[card.key]||0,prev=before.mods[card.key]||0;
  changes.push(card.kind==='utility'&&count>prev?cleanName(card.name)+' ×'+count:'Utility slot '+(i+1)+' · '+cleanName(card.name));
 }else if(card.kind==='target'||card.kind==='attack'){
  const count=after.modules.filter(m=>m.kind===card.kind&&(m.key===card.key||m.name===card.name)).length;
  if(count)changes.push(cleanName(card.name)+' ×'+count);
 }else if(card.kind==='morphology'&&!changes.length)changes.push(cleanName(card.name));
 if(!changes.length)changes.push(cleanName(card.name));
 const cooldown=card.kind==='utility'&&Object.hasOwn(CAST_UTILITIES,card.key)?castCooldown(card.key,after.mods[card.key]||1):null;
 if(cooldown!==null)changes.splice(Math.min(changes.length,1),0,'Cast cooldown '+number(cooldown)+'s');
 if(condition)changes.unshift(condition);
 return {recipient:(index+1)+'. '+CHASSIS[before.type].name,changes,statsBefore:a,statsAfter:b,squadSize:player.squad.length,condition,cooldown,visual};
}
