// A private, server-authoritative collection of winning squads. No XP or client-submitted builds.
import {randomUUID} from 'node:crypto';
import {summarizeMatch} from '../src/match-summary.js';
import {validateSeatOutfits} from '../src/armory-outfit.js';
export const STABLE_LIMIT=100;
export const CHAMPION_FORMAT=1;
const TYPES=new Set(['bruiser','rogue','ranged']);
export function openChampions(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS champion_stable(
  id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  source_match TEXT NOT NULL,earned_at INTEGER NOT NULL,format INTEGER NOT NULL,
  ruleset TEXT NOT NULL,squad TEXT,outfit TEXT,rounds INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN('eligible','retired','entered')),
  UNIQUE(account_id,source_match)
 );
 CREATE INDEX IF NOT EXISTS champion_owner_state ON champion_stable(account_id,state,earned_at DESC);
 `);
 const account=db.prepare('SELECT 1 FROM accounts WHERE id=?');
 const list=db.prepare("SELECT id,earned_at,format,ruleset,squad,outfit,rounds FROM champion_stable WHERE account_id=? AND state='eligible' ORDER BY earned_at DESC,id DESC");
 const count=db.prepare("SELECT count(*) AS n FROM champion_stable WHERE account_id=? AND state='eligible'");
 const insert=db.prepare("INSERT OR IGNORE INTO champion_stable VALUES(?,?,?,?,?,?,?,?,?,'eligible')");
 const retire=db.prepare("UPDATE champion_stable SET state='retired',squad=NULL,outfit=NULL WHERE account_id=? AND id=? AND state='eligible'");
 // Match completion is delivered once; retain recent retirement receipts for idempotency.
 const trim=db.prepare("DELETE FROM champion_stable WHERE account_id=? AND state='retired' AND id IN (SELECT id FROM champion_stable WHERE account_id=? AND state='retired' ORDER BY earned_at DESC,id DESC LIMIT -1 OFFSET 200)");
 function read(id){
  return {limit:STABLE_LIMIT,entries:list.all(id).map(r=>({id:r.id,earnedAt:r.earned_at,format:r.format,ruleset:r.ruleset,squad:JSON.parse(r.squad),outfit:r.outfit?JSON.parse(r.outfit):null,rounds:r.rounds}))};
 }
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
   const changed=count.get(id).n<STABLE_LIMIT&&!!insert.run(randomUUID(),id,matchId,now(),CHAMPION_FORMAT,'ability-tags-605',squad,fit?JSON.stringify(fit):null,report.rounds).changes;
   db.exec('COMMIT');return changed;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function discard(id,entryId){
  const changed=!!retire.run(id,entryId).changes;
  if(changed)trim.run(id,id);
  return changed;
 }
 return {read,record,discard};
}
