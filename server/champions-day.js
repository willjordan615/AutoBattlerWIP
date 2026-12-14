import {createHash} from 'node:crypto';
import {catalog,assign,canEquip,COOPERATIVE_KEYS} from '../src/headless.js';
import {rng} from '../src/simulation.js';
import {openChampionBots} from './champions-bots.js';
import {CHAMPION_RULESET,roundRobin,simulateChampionSeries,ROUND_SLOT_MS,SERIES_SLOT_MS,CHAMPION_LANES} from '../src/champions-match.js';
const DAY=86400000;
const hash=(id,index)=>createHash('sha256').update(id+':'+index).digest().readUInt32LE(0);
export function openChampionsDay(db,{now=Date.now}={}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS champion_activity(account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,day INTEGER NOT NULL,matches INTEGER NOT NULL,PRIMARY KEY(account_id,day));
 CREATE INDEX IF NOT EXISTS champion_activity_day ON champion_activity(day);
 CREATE TABLE IF NOT EXISTS champion_nomination(account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,entry_id TEXT NOT NULL REFERENCES champion_stable(id) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS champion_events(id TEXT PRIMARY KEY,starts INTEGER NOT NULL,ends INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN('building','ready','settled')),ruleset TEXT NOT NULL,advance_count INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS champion_entrants(event_id TEXT NOT NULL REFERENCES champion_events(id) ON DELETE CASCADE,seat INTEGER NOT NULL,account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,entry_id TEXT REFERENCES champion_stable(id) ON DELETE SET NULL,name TEXT NOT NULL,squad TEXT NOT NULL,outfit TEXT,PRIMARY KEY(event_id,seat));
 CREATE TABLE IF NOT EXISTS champion_series(event_id TEXT NOT NULL REFERENCES champion_events(id) ON DELETE CASCADE,idx INTEGER NOT NULL,stage INTEGER NOT NULL,lane INTEGER NOT NULL,offset_ms INTEGER NOT NULL,a INTEGER NOT NULL,b INTEGER NOT NULL,result TEXT,PRIMARY KEY(event_id,idx));
 CREATE INDEX IF NOT EXISTS champion_series_clock ON champion_series(event_id,offset_ms,lane);
 -- Account honors have their own lifetime, independent of squads and expiring replay records.
 CREATE TABLE IF NOT EXISTS champion_honor_events(event_id TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS champion_account_honors(account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,event_id TEXT NOT NULL REFERENCES champion_honor_events(event_id),placement INTEGER NOT NULL CHECK(placement>=1),wins INTEGER CHECK(wins>=0),played INTEGER CHECK(played>=wins),PRIMARY KEY(account_id,event_id));
 CREATE TABLE IF NOT EXISTS champion_rewards(event_id TEXT NOT NULL,entry_id TEXT NOT NULL REFERENCES champion_stable(id) ON DELETE CASCADE,offers TEXT NOT NULL,claimed INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(event_id,entry_id));
 `);
 const columns=db.prepare('PRAGMA table_info(champion_entrants)').all().map(c=>c.name);
 if(!columns.includes('bot_id'))db.exec('ALTER TABLE champion_entrants ADD COLUMN bot_id INTEGER');
 if(!columns.includes('bot_entry'))db.exec('ALTER TABLE champion_entrants ADD COLUMN bot_entry TEXT');
 const honorColumns=db.prepare('PRAGMA table_info(champion_account_honors)').all().map(c=>c.name);
 if(!honorColumns.includes('wins'))db.exec('ALTER TABLE champion_account_honors ADD COLUMN wins INTEGER CHECK(wins>=0)');
 if(!honorColumns.includes('played'))db.exec('ALTER TABLE champion_account_honors ADD COLUMN played INTEGER CHECK(played>=wins)');
 const bots=openChampionBots(db,{now});
 const q=s=>db.prepare(s);
 const addActivity=q('INSERT INTO champion_activity VALUES(?,?,1) ON CONFLICT(account_id,day) DO UPDATE SET matches=matches+1');
 const prune=q('DELETE FROM champion_activity WHERE day<?');
 const nominateQ=q('INSERT INTO champion_nomination VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET entry_id=excluded.entry_id');
 const clear=q('DELETE FROM champion_nomination WHERE account_id=?');
 const nominee=q("SELECT n.entry_id FROM champion_nomination n JOIN champion_stable s ON s.id=n.entry_id WHERE n.account_id=? AND s.account_id=n.account_id AND s.state='eligible'");
 const eligible=q("SELECT s.id,s.account_id,s.squad,s.outfit,a.name,COALESCE(SUM(t.matches),0) AS activity FROM champion_nomination n JOIN champion_stable s ON s.id=n.entry_id AND s.account_id=n.account_id JOIN accounts a ON a.id=s.account_id LEFT JOIN champion_activity t ON t.account_id=a.id AND t.day>=? WHERE s.state='eligible' AND NOT EXISTS(SELECT 1 FROM champion_rewards r WHERE r.entry_id=s.id AND r.claimed=0) GROUP BY s.id HAVING activity>0 ORDER BY CASE WHEN a.id LIKE 'agent:%' THEN 1 ELSE 0 END,activity DESC,s.earned_at ASC,s.id ASC LIMIT 100");
 const getEvent=q('SELECT * FROM champion_events WHERE id=?');
 const current=q("SELECT * FROM champion_events WHERE status IN('ready','settled') AND starts<=? AND ends>? ORDER BY starts DESC LIMIT 1");
 const unfinished=q("SELECT id FROM champion_events WHERE status IN('building','ready') LIMIT 1");
 const insertEvent=q("INSERT INTO champion_events VALUES(?,?,?,'building',?,?)");
 const enter=q("UPDATE champion_stable SET state='entered' WHERE id=? AND account_id=? AND state='eligible'");
 const insertEntrant=q('INSERT INTO champion_entrants(event_id,seat,account_id,entry_id,name,squad,outfit,bot_id,bot_entry) VALUES(?,?,?,?,?,?,?,?,?)');
 const insertSeries=q('INSERT INTO champion_series VALUES(?,?,?,?,?,?,?,NULL)');
 const entrantsQ=q('SELECT * FROM champion_entrants WHERE event_id=? ORDER BY seat');
 const fieldMeta=q('SELECT seat,account_id,name,bot_id FROM champion_entrants WHERE event_id=? ORDER BY seat');
 const entrantQ=q('SELECT * FROM champion_entrants WHERE event_id=? AND seat=?');
 const seriesQ=q('SELECT * FROM champion_series WHERE event_id=? ORDER BY idx');
 const liveQ=q('SELECT * FROM champion_series WHERE event_id=? AND offset_ms<=? AND offset_ms>? ORDER BY lane');
 const completedQ=q('SELECT * FROM champion_series WHERE event_id=? AND offset_ms<=? ORDER BY idx');
 const nextOwnQ=q('SELECT offset_ms FROM champion_series WHERE event_id=? AND offset_ms>? AND (a=? OR b=?) ORDER BY offset_ms LIMIT 1');
 let standingsCache=null,finalCache=null,externalAgentsEnabled=false;
 const lastEvent=q("SELECT * FROM champion_events WHERE status='settled' AND ends>? ORDER BY ends DESC LIMIT 1");
 const nextQ=q('SELECT * FROM champion_series WHERE event_id=? AND result IS NULL ORDER BY idx LIMIT 1');
 const setResult=q('UPDATE champion_series SET result=? WHERE event_id=? AND idx=? AND result IS NULL');
 const markReady=q("UPDATE champion_events SET status='ready' WHERE id=? AND status='building'");
 const markSettled=q("UPDATE champion_events SET status='settled' WHERE id=? AND status='ready'");
 const release=q("UPDATE champion_stable SET state='eligible' WHERE id=? AND state='entered'");
 const saveHonorEvent=q('INSERT OR IGNORE INTO champion_honor_events VALUES(?)');
 const saveAccountHonor=q('INSERT INTO champion_account_honors(account_id,event_id,placement,wins,played) VALUES(?,?,?,?,?) ON CONFLICT(account_id,event_id) DO UPDATE SET wins=excluded.wins,played=excluded.played WHERE champion_account_honors.wins IS NULL OR champion_account_honors.played IS NULL');
 const accountHonorCounts=q('SELECT CASE WHEN placement<=3 THEN placement ELSE 4 END AS tier,count(*) AS n FROM champion_account_honors WHERE account_id=? GROUP BY tier');
 const accountLastHonor=q('SELECT event_id AS eventId,placement FROM champion_account_honors WHERE account_id=? ORDER BY event_id DESC LIMIT 1');
 const accountHonorRecords=q('SELECT event_id AS eventId,placement,wins,played FROM champion_account_honors WHERE account_id=? ORDER BY event_id DESC');
 const latestContestHonor=q('SELECT placement FROM champion_account_honors WHERE account_id=? AND event_id=(SELECT MAX(event_id) FROM champion_honor_events)');
 const saveBadge=q('INSERT INTO champion_contest_badges(entry_id,event_id,wins,played,placement) VALUES(?,?,?,?,?) ON CONFLICT(entry_id,event_id) DO UPDATE SET placement=excluded.placement WHERE champion_contest_badges.placement IS NULL');
 const missingBadgeEvents=q("SELECT DISTINCT e.id FROM champion_events e JOIN champion_entrants c ON c.event_id=e.id WHERE e.status='settled' AND c.account_id IS NOT NULL AND ((c.entry_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM champion_contest_badges b WHERE b.entry_id=c.entry_id AND b.event_id=e.id AND b.placement IS NOT NULL)) OR NOT EXISTS(SELECT 1 FROM champion_account_honors h WHERE h.account_id=c.account_id AND h.event_id=e.id AND h.wins IS NOT NULL AND h.played IS NOT NULL))");
 const saveReward=q('INSERT OR IGNORE INTO champion_rewards(event_id,entry_id,offers) VALUES(?,?,?)');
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
 const expireEvents=q("DELETE FROM champion_events WHERE status='settled' AND ends<?");
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}}
 function activity(id){const day=Math.floor(now()/DAY);addActivity.run(id,day);prune.run(day-29);}
 function nomination(id){return nominee.get(id)?.entry_id||null;}
 function nominate(id,entry){return tx(()=>{if(entry===null){clear.run(id);return true;}if(!q("SELECT 1 FROM champion_stable WHERE account_id=? AND id=? AND state='eligible'").get(id,entry))return false;nominateQ.run(id,entry);return true;});}
 function prepare(id,starts,advanceCount,{fieldSize=null}={}){
  if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(id)||!Number.isSafeInteger(starts)||starts<=now()||!Number.isInteger(advanceCount)||advanceCount<1||advanceCount>100)throw Error('Invalid event configuration');
  return tx(()=>{
   const old=getEvent.get(id);if(old){if(old.status!=='building'||old.starts!==starts||old.advance_count!==advanceCount||old.ruleset!==CHAMPION_RULESET)throw Error('Existing event configuration differs');return old;}
   if(unfinished.get())throw Error('An event is already pending or active');
   const candidates=eligible.all(Math.floor(now()/DAY)-29),humans=candidates.filter(e=>!e.account_id.startsWith('agent:')),external=externalAgentsEnabled?candidates.filter(e=>e.account_id.startsWith('agent:')).slice(0,2):[],field=[...humans,...external].slice(0,100);
   if(fieldSize!==null){
    if(!Number.isInteger(fieldSize)||fieldSize<2||fieldSize>100)throw Error('Invalid target field size');
    for(const b of bots.select(Math.max(0,fieldSize-field.length)))field.push({...b,account_id:null});
   }
   if(field.length<2)throw Error('At least two qualified champions are required');
   const schedule=roundRobin(field.length);
   // A smaller field can still award its configured top placements.
   insertEvent.run(id,starts,starts+schedule.durationMs,CHAMPION_RULESET,advanceCount);
   for(const [seat,e] of field.entries()){
    if(e.bot_id!=null){
     if(!bots.enter(e.id))throw Error('Computer entry changed');
     insertEntrant.run(id,seat,null,null,e.name,e.squad,e.outfit,e.bot_id,e.id);
    }else{
     if(!enter.run(e.id,e.account_id).changes)throw Error('Entry changed');
     insertEntrant.run(id,seat,e.account_id,e.id,e.name,e.squad,e.outfit,null,null);clear.run(e.account_id);
    }
   }
   for(const s of schedule.series)insertSeries.run(id,s.index,s.round,s.lane,s.offsetMs,s.a,s.b);
   return getEvent.get(id);
  });
 }
 const displayName=e=>e.account_id||e.bot_id!=null?e.name:'Former champion';
 const decode=e=>({seat:e.seat,name:displayName(e),squad:JSON.parse(e.squad),outfit:e.outfit?JSON.parse(e.outfit):null});
 function batch(id,{limit=Infinity}={}){
  const event=getEvent.get(id);if(!event||event.status!=='building'||event.ruleset!==CHAMPION_RULESET)throw Error('No compatible pending event');
  const field=entrantsQ.all(id).map(decode);let simulated=0,s;
  while(simulated<limit&&(s=nextQ.get(id))){
   const result=simulateChampionSeries([field[s.a],field[s.b]],hash(id,s.idx));
   setResult.run(JSON.stringify(result),id,s.idx);simulated++;
  }
  const complete=!nextQ.get(id);
  // Fail closed if the precompute missed its planned publication time.
  if(complete&&now()<event.starts)markReady.run(id);
  return {simulated,complete,published:complete&&getEvent.get(id).status==='ready'};
 }
 function ranked(field,series,elapsed){
  const rows=field.map(e=>({seat:e.seat,name:displayName(e),played:0,wins:0,roundWins:0,roundLosses:0}));
  for(const s of series){
   if(!s.result||s.offset_ms+SERIES_SLOT_MS>elapsed)continue;
   const r=JSON.parse(s.result);rows[s.a].played++;rows[s.b].played++;rows[r.winner===0?s.a:s.b].wins++;
   rows[s.a].roundWins+=r.wins[0];rows[s.a].roundLosses+=r.wins[1];rows[s.b].roundWins+=r.wins[1];rows[s.b].roundLosses+=r.wins[0];
  }
  return rows.sort((a,b)=>b.wins-a.wins||(b.roundWins-b.roundLosses)-(a.roundWins-a.roundLosses)||a.seat-b.seat);
 }
 function view(id,lane=null,watch=null){
  const t=now(),event=current.get(t,t);if(!event||event.ruleset!==CHAMPION_RULESET)return {active:false,serverNow:t};
  const field=fieldMeta.all(event.id),own=field.find(e=>e.account_id!==null&&e.account_id===id)?.seat??null,elapsed=t-event.starts;
  const live=liveQ.all(event.id,elapsed,elapsed-SERIES_SLOT_MS);
  const stamp=event.id+':'+Math.floor(elapsed/SERIES_SLOT_MS)+':'+field.filter(e=>e.account_id===null&&e.bot_id==null).length;
  if(standingsCache?.stamp!==stamp)standingsCache={stamp,rows:ranked(field,completedQ.all(event.id,elapsed-SERIES_SLOT_MS),elapsed)};
  // Only advertise a series as finished after its final combat has played.
  const finishAt=s=>{const r=JSON.parse(s.result),last=r.rounds.at(-1);return s.offset_ms+(r.rounds.length-1)*ROUND_SLOT_MS+Math.ceil(last.ticks*1000/30)+1500;};
  const running=live.filter(s=>elapsed<finishAt(s));
  const followed=watch??own;
  const ownLive=running.find(s=>s.a===followed||s.b===followed);
  const positions=new Map(standingsCache.rows.map((r,i)=>[r.seat,i]));
  const featured=(running.length?running:live).slice().sort((x,y)=>Math.min(positions.get(x.a),positions.get(x.b))-Math.min(positions.get(y.a),positions.get(y.b))||Math.max(positions.get(x.a),positions.get(x.b))-Math.max(positions.get(y.a),positions.get(y.b))||x.lane-y.lane)[0];
  const chosen=(lane===null?ownLive:running.find(s=>s.lane===lane))||featured;
  const next=own===null?null:nextOwnQ.get(event.id,elapsed,own,own);
  const nextFollow=followed===null?null:nextOwnQ.get(event.id,elapsed,followed,followed);
  const liveMatches=live.map(s=>({lane:s.lane,seats:[s.a,s.b],names:[displayName(field[s.a]),displayName(field[s.b])],finished:elapsed>=finishAt(s)}));
  let playback=null;
  if(chosen){
   const r=JSON.parse(chosen.result),slot=Math.floor((elapsed-chosen.offset_ms)/ROUND_SLOT_MS),round=r.rounds[Math.min(slot,r.rounds.length-1)];
   playback={index:chosen.idx,lane:chosen.lane,stage:chosen.stage,starts:event.starts+chosen.offset_ms,teams:[decode(entrantQ.get(event.id,chosen.a)),decode(entrantQ.get(event.id,chosen.b))],round:round?{number:round.number,arena:round.arena,seed:round.seed,previousSlots:round.previousSlots,tieSeat:round.tieSeat}:null,roundStarts:event.starts+chosen.offset_ms+Math.min(slot,r.rounds.length-1)*ROUND_SLOT_MS,score:[0,1].map(seat=>r.rounds.slice(0,slot).filter(x=>x.winner===seat).length)};
  }
  return {active:true,eventId:event.id,serverNow:t,ends:event.ends,own,nextOwnAt:next?event.starts+next.offset_ms:null,lanes:(running.length?running:live).map(s=>s.lane),liveMatches,followed,nextFollowAt:nextFollow?event.starts+nextFollow.offset_ms:null,playback,standings:standingsCache.rows};
 }
 function recordBadges(id,field,rows){
  const bySeat=new Map(rows.map((r,i)=>[r.seat,{...r,placement:i+1}]));
  saveHonorEvent.run(id);
  for(const e of field){const r=bySeat.get(e.seat);if(!e.account_id||!r)continue;saveAccountHonor.run(e.account_id,id,r.placement,r.wins,r.played);if(e.entry_id)saveBadge.run(e.entry_id,id,r.wins,r.played,r.placement);}
 }
 // Backfill already-settled contests before replay retention can remove them.
 // Startup and repeated settlement are idempotent via the composite primary key.
 function backfillBadges(){
  // Recover account honors even if the original replay already expired but the squad receipt remains.
  // The entrant/results backfill below also handles retired/deleted squad receipts while replays survive.
  tx(()=>{db.exec(`INSERT OR IGNORE INTO champion_honor_events SELECT DISTINCT event_id FROM champion_contest_badges WHERE placement IS NOT NULL;
   INSERT OR IGNORE INTO champion_honor_events SELECT id FROM champion_events WHERE status='settled';
   INSERT INTO champion_account_honors(account_id,event_id,placement,wins,played)
    SELECT s.account_id,b.event_id,b.placement,b.wins,b.played FROM champion_contest_badges b JOIN champion_stable s ON s.id=b.entry_id WHERE b.placement IS NOT NULL ORDER BY b.placement ASC,s.id ASC
    ON CONFLICT(account_id,event_id) DO UPDATE SET wins=excluded.wins,played=excluded.played WHERE (champion_account_honors.wins IS NULL OR champion_account_honors.played IS NULL) AND champion_account_honors.placement=excluded.placement;`);});
  const missing=missingBadgeEvents.all();if(!missing.length)return;tx(()=>{for(const {id} of missing){const field=entrantsQ.all(id),series=seriesQ.all(id);if(series.some(s=>!s.result))continue;recordBadges(id,field,ranked(field,series,Infinity));}});}
 function settle(id){return tx(()=>{
  const event=getEvent.get(id);if(!event||event.status!=='ready'||now()<event.ends)return false;
  const field=entrantsQ.all(id),series=seriesQ.all(id);if(series.some(s=>!s.result))throw Error('Incomplete event');
  const rows=ranked(field,series,Infinity),winners=new Set(rows.slice(0,event.advance_count).map(r=>r.seat));
  recordBadges(id,field,rows);
  for(const e of field){
   if(e.bot_entry)bots.settle(e.bot_entry,winners.has(e.seat));
   else if(e.entry_id){
    release.run(e.entry_id);
    if(winners.has(e.seat)&&e.account_id)saveReward.run(id,e.entry_id,JSON.stringify(rewardOffers(JSON.parse(e.squad),id,e.seat)));
   }
  }
  markSettled.run(id);expireEvents.run(now()-7*DAY);return true;
 });}
 function settleDue(){expireEvents.run(now()-7*DAY);const e=q("SELECT id FROM champion_events WHERE status='ready' AND ends<=? ORDER BY ends LIMIT 1").get(now());return e?settle(e.id):false;}
 // Operator recovery: abort unpublished batch and return its reserved entries, even after a missed start.
 function abort(id){return tx(()=>{const e=getEvent.get(id);if(!e||e.status!=='building')return false;for(const row of entrantsQ.all(id)){if(row.bot_entry)bots.abort(row.bot_entry);else if(row.entry_id)release.run(row.entry_id);}q('DELETE FROM champion_events WHERE id=?').run(id);return true;});}
 function latestCompleted(id){
  const event=lastEvent.get(now()-7*DAY);if(!event)return null;
  const field=fieldMeta.all(event.id),own=field.find(e=>e.account_id!==null&&e.account_id===id)?.seat??null;
  const stamp=event.id+':'+field.filter(e=>e.account_id===null&&e.bot_id==null).length;
  if(finalCache?.stamp!==stamp)finalCache={stamp,rows:ranked(field,seriesQ.all(event.id),Infinity)};
  const place=own===null?0:finalCache.rows.findIndex(r=>r.seat===own)+1;
  return {id:event.id,ends:event.ends,advanceCount:event.advance_count,placement:place||null,rewarded:place?place<=event.advance_count:null,standings:finalCache.rows};
 }
 function accountHonors(id){const latest=accountLastHonor.get(id);if(!latest)return null;const totals={gold:0,silver:0,bronze:0,participant:0};for(const {tier,n} of accountHonorCounts.all(id))totals[['','gold','silver','bronze','participant'][tier]]=n;return {latest:{...latest},totals,records:accountHonorRecords.all(id).map(r=>({...r}))};}
 function latestContestPlacement(id){return latestContestHonor.get(id)?.placement||null;}
 backfillBadges();
 return {setExternalAgentsEnabled:v=>{externalAgentsEnabled=v===true;},accountHonors,latestContestPlacement,activity,nomination,nominate,prepare,batch,view,settle,settleDue,abort,latestCompleted,rewards,claim,bots,status:id=>getEvent.get(id)?.status||null};
}
