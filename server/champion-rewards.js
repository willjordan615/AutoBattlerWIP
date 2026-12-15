import {catalog,assign,canEquip,COOPERATIVE_KEYS} from '../src/headless.js';
import {rng} from '../src/simulation.js';
export function createChampionRewards({q,tx,hash}){
 const pendingRewards=q("SELECT r.event_id,r.entry_id,r.offers,s.squad,s.state FROM champion_rewards r JOIN champion_stable s ON s.id=r.entry_id WHERE s.account_id=? AND s.state IN('eligible','entered') AND r.claimed=0 ORDER BY r.event_id,r.entry_id");
 const rewardQ=q("SELECT r.*,s.squad,s.state FROM champion_rewards r JOIN champion_stable s ON s.id=r.entry_id WHERE r.event_id=? AND r.entry_id=? AND s.account_id=? AND r.claimed=0");
 const claimQ=q('UPDATE champion_rewards SET claimed=1 WHERE event_id=? AND entry_id=? AND claimed=0');
 const upgradeQ=q("UPDATE champion_stable SET squad=? WHERE id=? AND account_id=? AND state='eligible'");
 const moduleCards=catalog.filter(c=>c.kind!=='unit'),cardByKey=new Map(moduleCards.map(c=>[c.key,c]));
 function optionsFor(squad,keys){
  return keys.flatMap(key=>{
   const card=cardByKey.get(key);if(!card||(squad.length===1&&COOPERATIVE_KEYS.has(key)))return [];
   const targets=squad.flatMap((u,slot)=>!canEquip(u,card)?[]:((card.kind==='utility'||card.kind==='passive')&&u.passives.length>=2&&!u.passives.includes(key)?[0,1]:[0]).map(passiveSlot=>({slot,passiveSlot,replaces:(card.kind==='utility'||card.kind==='passive')&&u.passives.length>=2&&!u.passives.includes(key)?u.passives[passiveSlot]:null})));
   return targets.length?[{key,name:card.name,targets}]:[];
  });
 }
 function rewardOffers(squad,eventId,seat){
  const random=rng(hash(eventId,seat)),keys=optionsFor(squad,moduleCards.map(c=>c.key)).map(x=>({key:x.key,roll:random()}));
  return keys.sort((a,b)=>a.roll-b.roll).slice(0,6).map(x=>x.key);
 }
 function rewards(id){return pendingRewards.all(id).map(r=>({eventId:r.event_id,entryId:r.entry_id,locked:r.state!=='eligible',offers:optionsFor(JSON.parse(r.squad),JSON.parse(r.offers))}));}
 function claim(id,eventId,entryId,key,slot,passiveSlot){return tx(()=>{
  const row=rewardQ.get(eventId,entryId,id);if(!row||row.state!=='eligible')return false;
  // Multiple rewards are claimed oldest first to preserve each fixed offer board.
  if(pendingRewards.all(id).find(r=>r.entry_id===entryId)?.event_id!==eventId)return false;
  const squad=JSON.parse(row.squad),offer=optionsFor(squad,JSON.parse(row.offers)).find(c=>c.key===key);
  if(!offer?.targets.some(t=>t.slot===slot&&t.passiveSlot===passiveSlot))return false;
  const pick={...cardByKey.get(key),uid:'reward'};
  const m={players:[{hp:100,squad}],phase:'draft',draft:{pool:[pick],originalPool:[pick],order:[0],turn:0,picks:[]}};
  assign(m,0,pick.uid,slot,passiveSlot);
  if(!upgradeQ.run(JSON.stringify(squad),entryId,id).changes||!claimQ.run(eventId,entryId).changes)throw Error('Reward changed');
  return true;
 });}
 return {rewards,claim,rewardOffers};
}
