// A private, server-authoritative collection of winning squads. No XP or client-submitted builds.
import {activePicks,drawCost,draftRevision} from './champion-investments.js';
import {randomUUID} from 'node:crypto';
import {summarizeMatch} from '../src/match-summary.js';
import {validateSeatOutfits} from '../src/armory-outfit.js';
export const STABLE_LIMIT=3;
export const CHAMPION_FORMAT=1;
const TYPES=new Set(['bruiser','rogue','ranged']);
export function openChampions(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS champion_stable(
  id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  source_match TEXT NOT NULL,earned_at INTEGER NOT NULL,format INTEGER NOT NULL,
  ruleset TEXT NOT NULL,squad TEXT,outfit TEXT,rounds INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN('eligible','retired','entered','candidate')),
  UNIQUE(account_id,source_match)
 );
 CREATE TABLE IF NOT EXISTS champion_rewards(event_id TEXT NOT NULL,entry_id TEXT NOT NULL REFERENCES champion_stable(id) ON DELETE CASCADE,offers TEXT NOT NULL,claimed INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(event_id,entry_id));
 CREATE INDEX IF NOT EXISTS champion_reward_entry ON champion_rewards(entry_id,claimed);
 CREATE UNIQUE INDEX IF NOT EXISTS champion_one_candidate ON champion_stable(account_id) WHERE state='candidate';
 CREATE INDEX IF NOT EXISTS champion_owner_state ON champion_stable(account_id,state,earned_at DESC);
 -- Contest badges outlive the replay and follow the saved squad, not its stable slot.
 CREATE TABLE IF NOT EXISTS champion_contest_badges(entry_id TEXT NOT NULL REFERENCES champion_stable(id) ON DELETE CASCADE,event_id TEXT NOT NULL,wins INTEGER NOT NULL,played INTEGER NOT NULL,placement INTEGER CHECK(placement IS NULL OR placement>=1),PRIMARY KEY(entry_id,event_id),CHECK(wins>=0 AND wins<=played));

 `);
 if(!db.prepare('PRAGMA table_info(champion_contest_badges)').all().some(c=>c.name==='placement'))db.exec('ALTER TABLE champion_contest_badges ADD COLUMN placement INTEGER CHECK(placement IS NULL OR placement>=1)');
 const account=db.prepare('SELECT 1 FROM accounts WHERE id=?');
 const list=db.prepare(`SELECT id,earned_at,format,ruleset,squad,outfit,rounds,state,
  ${draftRevision} AS draftRevision FROM champion_stable s
  WHERE account_id=? AND state IN('eligible','entered') ORDER BY earned_at DESC,id DESC`);
 const pending=db.prepare("SELECT id,earned_at,format,ruleset,squad,outfit,rounds FROM champion_stable WHERE account_id=? AND state='candidate'");
 const receipt=db.prepare('SELECT 1 FROM champion_stable WHERE account_id=? AND source_match=?');
 const retirePending=db.prepare("UPDATE champion_stable SET state='retired',squad=NULL,outfit=NULL WHERE account_id=? AND state='candidate'");
 const promote=db.prepare("UPDATE champion_stable SET state='eligible' WHERE account_id=? AND id=? AND state='candidate'");
 const count=db.prepare("SELECT count(*) AS n FROM champion_stable WHERE account_id=? AND state IN('eligible','entered')");
 const insert=db.prepare("INSERT OR IGNORE INTO champion_stable VALUES(?,?,?,?,?,?,?,?,?,?)");
 // A paid, unclaimed draw must survive both retirement and slot replacement.
 const retire=db.prepare(`UPDATE champion_stable SET state='retired',squad=NULL,outfit=NULL
  WHERE account_id=? AND id=? AND state='eligible' AND NOT EXISTS(
   SELECT 1 FROM champion_rewards WHERE entry_id=champion_stable.id AND claimed=0 AND event_id GLOB 'draw-*')`);
 // Match completion is delivered once; retain recent retirement receipts for idempotency.
 const trim=db.prepare("DELETE FROM champion_stable WHERE account_id=? AND state='retired' AND id IN (SELECT id FROM champion_stable WHERE account_id=? AND state='retired' ORDER BY earned_at DESC,id DESC LIMIT -1 OFFSET 200)");
 const badges=db.prepare('SELECT event_id AS eventId,wins,played,placement FROM champion_contest_badges WHERE entry_id=? ORDER BY event_id ASC');
 function decode(r){
  if(!r)return null;
  const squad=JSON.parse(r.squad),draftCount=activePicks(squad);
  return {id:r.id,earnedAt:r.earned_at,format:r.format,ruleset:r.ruleset,squad,
   draftCount,drawCost:drawCost(draftCount),draftRevision:r.draftRevision,
   outfit:r.outfit?JSON.parse(r.outfit):null,rounds:r.rounds,state:r.state||'candidate',
   contestBadges:badges.all(r.id).map(b=>({...b}))};
 }
 function read(id){return {limit:STABLE_LIMIT,entries:list.all(id).map(decode),candidate:decode(pending.get(id))};}
 function record(id,matchId,match,seat,outfit=null){
  if(!account.get(id)||typeof matchId!=='string'||!matchId||match.phase!=='finished'||!Number.isInteger(seat))return false;
  const player=match.players?.[seat];
  if(!player||player.hp<=0||match.players.filter(p=>p.hp>0).length!==1||!match.history?.length)return false;
  const report=summarizeMatch(match,seat);
  if(report.placement!==1||report.rounds<1||!Array.isArray(player.squad)||player.squad.length<1||player.squad.length>3||player.squad.some(c=>!TYPES.has(c?.type)))return false;
  const squad=JSON.stringify(player.squad),fit=outfit?validateSeatOutfits(outfit):null;
  if(squad.length>32768)return false;
  db.exec('BEGIN IMMEDIATE');
  try{
   if(receipt.get(id,matchId)){db.exec('COMMIT');return false;}
   retirePending.run(id);
   const state=count.get(id).n<STABLE_LIMIT?'eligible':'candidate';
   const changed=!!insert.run(randomUUID(),id,matchId,now(),CHAMPION_FORMAT,'ability-tags-605',squad,fit?JSON.stringify(fit):null,report.rounds,state).changes;
   trim.run(id,id);
   db.exec('COMMIT');return changed;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function discard(id,entryId){
  const changed=!!retire.run(id,entryId).changes;
  if(changed)trim.run(id,id);
  return changed;
 }
 function accept(id,candidateId,replaceId=null){
  db.exec('BEGIN IMMEDIATE');
  try{
   if(pending.get(id)?.id!==candidateId){db.exec('COMMIT');return 404;}
   if(replaceId!==null&&!retire.run(id,replaceId).changes){db.exec('COMMIT');return 404;}
   if(count.get(id).n>=STABLE_LIMIT){db.exec('ROLLBACK');return 409;}
   if(!promote.run(id,candidateId).changes)throw Error('Candidate changed');
   trim.run(id,id);db.exec('COMMIT');return 200;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 return {read,record,discard,accept};
}
