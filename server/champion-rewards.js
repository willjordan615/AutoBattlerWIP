import {randomInt,randomUUID} from 'node:crypto';
import {activePicks,drawCost,draftRevision} from './champion-investments.js';
import {catalog,assign,canEquip,COOPERATIVE_KEYS} from '../src/headless.js';
import {rng} from '../src/simulation.js';
export function createChampionRewards({q,tx,hash}){
 const pendingRewards=q("SELECT r.event_id,r.entry_id,r.offers,s.squad,s.state FROM champion_rewards r JOIN champion_stable s ON s.id=r.entry_id WHERE s.account_id=? AND s.state IN('eligible','entered') AND r.claimed=0 ORDER BY (r.event_id GLOB 'draw-*') DESC,r.event_id,r.entry_id");
 const rewardQ=q("SELECT r.*,s.squad,s.state FROM champion_rewards r JOIN champion_stable s ON s.id=r.entry_id WHERE r.event_id=? AND r.entry_id=? AND s.account_id=? AND r.claimed=0");
 const claimQ=q('UPDATE champion_rewards SET claimed=1 WHERE event_id=? AND entry_id=? AND claimed=0');
 const upgradeQ=q("UPDATE champion_stable SET squad=? WHERE id=? AND account_id=? AND state='eligible'");
 const eligible=q(`SELECT s.squad,${draftRevision} AS draftRevision FROM champion_stable s
  WHERE s.account_id=? AND s.id=? AND s.state='eligible'
  AND NOT EXISTS(SELECT 1 FROM champion_rewards WHERE entry_id=s.id AND claimed=0)`);
 const spend=q('UPDATE extraction_banks SET crowns=crowns-? WHERE account_id=? AND crowns>=?');
 const save=q('INSERT INTO champion_rewards(event_id,entry_id,offers) VALUES(?,?,?)');
 const cardByKey=new Map(catalog.map(c=>[c.key,c]));
 function optionsFor(squad,keys){
  return keys.flatMap(key=>{
   const card=cardByKey.get(key);if(!card||(squad.length===1&&COOPERATIVE_KEYS.has(key)))return [];
   if(card.kind==='unit')return [{key,name:card.name,targets:[{slot:0,passiveSlot:0,replaces:null}]}];
   const targets=squad.flatMap((u,slot)=>!canEquip(u,card)?[]:((card.kind==='utility'||card.kind==='passive')&&u.passives.length>=2&&!u.passives.includes(key)?[0,1]:[0]).map(passiveSlot=>({slot,passiveSlot,replaces:(card.kind==='utility'||card.kind==='passive')&&u.passives.length>=2&&!u.passives.includes(key)?u.passives[passiveSlot]:null})));
   return targets.length?[{key,name:card.name,targets}]:[];
  });
 }
 function rewardOffers(squad,eventId,seat){
  const random=rng(hash(eventId,seat)),keys=optionsFor(squad,catalog.map(c=>c.key)).map(x=>({key:x.key,roll:random()}));
  return keys.sort((a,b)=>a.roll-b.roll).slice(0,6).map(x=>x.key);
 }
 // A quote is valid for exactly one squad revision. Charge and save the
 // four offers together so retries, disconnects and restarts cannot reroll.
 function buyDraw(id,entryId,revision,quote){return tx(()=>{
  const row=eligible.get(id,entryId);
  if(!row||row.draftRevision!==revision)return false;
  const squad=JSON.parse(row.squad);
  if(drawCost(activePicks(squad))!==quote)return false;
  const pool=optionsFor(squad,catalog.map(c=>c.key));
  if(pool.length<4)return false;
  const keys=[];
  while(keys.length<4)keys.push(pool.splice(randomInt(pool.length),1)[0].key);
  if(!spend.run(quote,id,quote).changes)return false;
  q("INSERT INTO crown_log(account_id,at,kind,delta,balance,detail) SELECT account_id,?,'draft',?,crowns,? FROM extraction_banks WHERE account_id=?").run(Date.now(),-quote,entryId,id);
  save.run('draw-'+randomUUID(),entryId,JSON.stringify(keys));
  return true;
 });}
 function rewards(id){return pendingRewards.all(id).map(r=>({eventId:r.event_id,paid:r.event_id.startsWith('draw-'),entryId:r.entry_id,locked:r.state!=='eligible',offers:optionsFor(JSON.parse(r.squad),JSON.parse(r.offers))}));}
 function claim(id,eventId,entryId,key,slot,passiveSlot){return tx(()=>{
  const row=rewardQ.get(eventId,entryId,id);if(!row||row.state!=='eligible')return false;
  // Finish any already-paid draw before a subsequently awarded Sunday pick.
  if(pendingRewards.all(id).find(r=>r.entry_id===entryId)?.event_id!==eventId)return false;
  const squad=JSON.parse(row.squad),offer=optionsFor(squad,JSON.parse(row.offers)).find(c=>c.key===key);
  if(!offer?.targets.some(t=>t.slot===slot&&t.passiveSlot===passiveSlot))return false;
  const pick={...cardByKey.get(key),uid:'reward'};
  const m={players:[{hp:100,squad,stableDraft:true}],phase:'draft',draft:{pool:[pick],originalPool:[pick],order:[0],turn:0,picks:[]}};
  assign(m,0,pick.uid,slot,passiveSlot);
  if(!upgradeQ.run(JSON.stringify(squad),entryId,id).changes||!claimQ.run(eventId,entryId).changes)throw Error('Reward changed');
  return true;
 });}
 return {rewards,claim,rewardOffers,buyDraw};
}
