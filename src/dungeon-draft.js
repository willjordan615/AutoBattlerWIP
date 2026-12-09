// Testbed loadouts and rewards use the actual arena draft assignment API.
// Only the scheduling and selection of offers differ from a match.
import {catalog,createMatch,assign,canEquip} from './headless.js?v=engine-360-r16';
import {rng} from './engine/stats.js?v=engine-360-r16';
export const moduleCards=catalog.filter(c=>c.kind!=='unit');
const slotCard=c=>c.kind==='utility'||c.kind==='passive';
export function applyDraftCard(squad,index,card,slot=0){
 const canonical=catalog.find(c=>c.kind===card.kind&&c.key===card.key);
 if(!canonical)throw Error('Not an arena draft card: '+card.key);
 const match=createMatch(['bruiser'],1);
 match.players[0].squad=squad;
 match.draft={pool:[{...canonical,uid:'expedition'}],order:[0],turn:0,picks:[]};
 return assign(match,0,'expedition',index,slot);
}
export function equipNamedCard(squad,index,key,slot=0){
 const card=moduleCards.find(c=>c.key===key);
 if(!card)throw Error('Unknown arena module '+key);
 return applyDraftCard(squad,index,card,slot);
}
// Select from the full catalog of legal equipment. Prefer filling free
// slots and upgrading existing utilities to replacing useful equipment.
export function drawEquipment(squad,eligible,random){
 const options=[];
 for(const index of eligible){
  const c=squad[index];
  if(!c)continue;
  for(const card of moduleCards){
   if(!canEquip(c,card))continue;
   const replace=slotCard(card)&&c.passives.length>=2&&!c.passives.includes(card.key);
   options.push({index,card,replace});
  }
 }
 if(!options.length)return null;
 const preferred=options.filter(o=>!o.replace);
 const pool=preferred.length&&random()<.85?preferred:options;
 const choice=pool[Math.floor(random()*pool.length)];
 const slot=choice.replace?Math.floor(random()*2):0;
 applyDraftCard(squad,choice.index,choice.card,slot);
 return {...choice,slot};
}
export function expeditionSquad(seed=8127,loadout='drafted'){
 const match=createMatch(['bruiser'],seed),squad=match.players[0].squad;
 for(const type of ['rogue','ranged'])applyDraftCard(squad,0,{kind:'unit',key:type});
 if(loadout==='utility'){
  for(const [i,key] of [[0,'wake'],[0,'followthrough'],[1,'dash'],[1,'backstep'],[2,'dodge']])equipNamedCard(squad,i,key);
 }else if(loadout==='drafted'){
  const random=rng((seed^0x72c491ab)>>>0);
  // Six real equipment picks, two per fighter, in addition to recruitment.
  for(let n=0;n<2;n++)for(let i=0;i<squad.length;i++)drawEquipment(squad,[i],random);
 }else if(loadout!=='bare')throw Error('Unknown expedition loadout '+loadout);
 return squad;
}
