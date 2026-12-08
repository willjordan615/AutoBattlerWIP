import {randomBytes} from 'node:crypto';
import {summarizeMatch} from '../src/match-summary.js';

export const HONORS=Object.freeze(['well-played','clever-build','worthy-rival','looking-sharp']);
const DAY=86400000;
const empty=()=>Object.fromEntries(HONORS.map(kind=>[kind,0]));
// Device profiles and recoverable accounts; recognition is independent of private match history.
export const QUICK_VICTORY_ROUNDS=8,ROUND_STREAK_MIN=5;
export function openRecognition(db,{now=Date.now}={}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS recognition_preferences(
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),
  public_highlights INTEGER NOT NULL CHECK(public_highlights IN(0,1)),
  changed_at INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS recognition_totals(
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN('well-played','clever-build','worthy-rival','looking-sharp')),
  count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(account_id,kind)
 );
 CREATE TABLE IF NOT EXISTS recognition_recent(
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  match_id TEXT NOT NULL, completed_at INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS recognition_opponents(
  handle TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES recognition_recent(account_id) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT CHECK(kind IN('well-played','clever-build','worthy-rival','looking-sharp')),
  UNIQUE(sender,recipient), CHECK(sender<>recipient)
 );
 CREATE TABLE IF NOT EXISTS recognition_cooldowns(
  sender TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  awarded_at INTEGER NOT NULL, PRIMARY KEY(sender,recipient)
 );
 CREATE INDEX IF NOT EXISTS recognition_cooldown_time ON recognition_cooldowns(awarded_at);
 CREATE TABLE IF NOT EXISTS recognition_highlights(
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN('victory','close-victory','round-streak')),
  value INTEGER NOT NULL, achieved_at INTEGER NOT NULL,
  PRIMARY KEY(account_id,kind)
 );
 CREATE INDEX IF NOT EXISTS recognition_highlights_time ON recognition_highlights(achieved_at);
 `);
 const q=s=>db.prepare(s);
 const profile=q('SELECT COALESCE(p.enabled,1) AS enabled,COALESCE(p.public_highlights,1) AS public_highlights,COALESCE(p.changed_at,0) AS changed_at FROM accounts a LEFT JOIN recognition_preferences p ON a.id=p.account_id WHERE a.id=?');
 const pref=q('INSERT INTO recognition_preferences VALUES(?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET enabled=excluded.enabled,public_highlights=excluded.public_highlights,changed_at=excluded.changed_at');
 const clearHighlights=q('DELETE FROM recognition_highlights WHERE account_id=?');
 const clearTotals=q('DELETE FROM recognition_totals WHERE account_id=?');
 const clearIncoming=q('DELETE FROM recognition_opponents WHERE recipient=?');
 const totals=q('SELECT kind,count FROM recognition_totals WHERE account_id=?');
 const last=q('SELECT match_id,completed_at FROM recognition_recent WHERE account_id=?');
 const clearRecent=q('DELETE FROM recognition_recent WHERE account_id=?');
 const setRecent=q('INSERT INTO recognition_recent VALUES(?,?,?)');
 const addOpponent=q('INSERT INTO recognition_opponents(handle,sender,recipient) VALUES(?,?,?)');
 const opponents=q('SELECT o.handle,a.name,o.kind FROM recognition_opponents o JOIN accounts a ON a.id=o.recipient WHERE o.sender=? ORDER BY a.name,o.handle');
 const eligible=q('SELECT o.recipient,o.kind FROM recognition_opponents o WHERE o.handle=? AND o.sender=?');
 const cooldown=q('SELECT awarded_at FROM recognition_cooldowns WHERE sender=? AND recipient=?');
 const setCooldown=q('INSERT INTO recognition_cooldowns VALUES(?,?,?) ON CONFLICT(sender,recipient) DO UPDATE SET awarded_at=excluded.awarded_at');
 const senderCount=q('SELECT count(*) AS n FROM recognition_cooldowns WHERE sender=? AND awarded_at>?');
 const setKind=q('UPDATE recognition_opponents SET kind=? WHERE handle=? AND kind IS NULL');
 const increment=q('INSERT INTO recognition_totals VALUES(?,?,1) ON CONFLICT(account_id,kind) DO UPDATE SET count=count+1');
 const addHighlight=q('INSERT INTO recognition_highlights VALUES(?,?,?,?) ON CONFLICT(account_id,kind) DO UPDATE SET value=excluded.value,achieved_at=excluded.achieved_at');
 const highlights=q(`SELECT a.name,h.kind,h.value FROM recognition_highlights h JOIN accounts a ON a.id=h.account_id LEFT JOIN recognition_preferences p ON p.account_id=h.account_id WHERE COALESCE(p.enabled,1)=1 AND COALESCE(p.public_highlights,1)=1 AND h.achieved_at>? AND ((h.kind='victory' AND h.value BETWEEN 1 AND ${QUICK_VICTORY_ROUNDS}) OR (h.kind='close-victory' AND h.value=1) OR (h.kind='round-streak' AND h.value>=${ROUND_STREAK_MIN})) ORDER BY h.achieved_at DESC,h.account_id,h.kind LIMIT 60`);
 const oldRecent=q('DELETE FROM recognition_recent WHERE completed_at<=?');
 const oldCooldown=q('DELETE FROM recognition_cooldowns WHERE awarded_at<=?');
 const oldHighlights=q('DELETE FROM recognition_highlights WHERE achieved_at<=?');
 function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const value=fn();db.exec('COMMIT');return value;}catch(e){db.exec('ROLLBACK');throw e;}}
 function prune(t){oldRecent.run(t-DAY);oldCooldown.run(t-DAY);oldHighlights.run(t-DAY);}
 function read(id){
  const p=profile.get(id),t=now(),counts=empty(),r=last.get(id);
  if(p?.enabled)for(const row of totals.all(id))counts[row.kind]=row.count;
  const recent=p?.enabled&&r&&r.completed_at>t-DAY?opponents.all(id).map(o=>({handle:o.handle,name:o.name,kind:o.kind})): [];
  return {account:!!p,enabled:!!p?.enabled,publicHighlights:!!p?.enabled&&!!p?.public_highlights,honors:counts,recent};
 }
 function set(id,{enabled,publicHighlights}){
  if(!profile.get(id))return null;
  return transaction(()=>{
   const p=profile.get(id);
   pref.run(id,Number(enabled),Number(enabled&&publicHighlights),p.enabled===Number(enabled)&&p.public_highlights===Number(enabled&&publicHighlights)?p.changed_at:now());
   if(!enabled){clearTotals.run(id);clearRecent.run(id);clearIncoming.run(id);}
   if(!enabled||!publicHighlights)clearHighlights.run(id);
   return read(id);
  });
 }
 function record({matchId,match,participants}){
  if(match.phase!=='finished')return false;
  const t=now();
  return transaction(()=>{
   prune(t);
   const people=participants.filter(p=>{const r=profile.get(p.id);return r?.enabled&&r.changed_at<=p.joinedAt;});
   for(const person of people){
    if(last.get(person.id)?.match_id===matchId)continue;
    clearRecent.run(person.id);setRecent.run(person.id,matchId,t);
    for(const other of people)if(other.id!==person.id)addOpponent.run(randomBytes(16).toString('hex'),person.id,other.id);
    if(!profile.get(person.id).public_highlights)continue;
    const report=summarizeMatch(match,person.seat);
    if(report.placement===1&&report.totalRounds>0){
     if(report.totalRounds<=QUICK_VICTORY_ROUNDS)addHighlight.run(person.id,'victory',report.totalRounds,t);
     if(match.players[person.seat].hp===1)addHighlight.run(person.id,'close-victory',1,t);
    }
    let streak=0,best=0;
    for(const round of match.history||[]){streak=round.ranking[0]===person.seat?streak+1:0;best=Math.max(streak,best);}
    if(best>=ROUND_STREAK_MIN)addHighlight.run(person.id,'round-streak',best,t);
   }
   return true;
  });
 }
 function award(id,{handle,kind}){
  if(typeof handle!=='string'||!/^[a-f0-9]{32}$/.test(handle)||!HONORS.includes(kind))return {status:400,error:'Invalid commendation'};
  const t=now();
  return transaction(()=>{
   prune(t);
   const row=eligible.get(handle,id);
   if(!profile.get(id)?.enabled||!row||!profile.get(row.recipient)?.enabled)return {status:404,error:'Opponent is no longer eligible'};
   if(row.kind)return {status:409,error:'Already commended'};
   if(cooldown.get(id,row.recipient)||senderCount.get(id,t-DAY).n>=20)return {status:429,error:'Commendation limit reached for today'};
   if(!setKind.run(kind,handle).changes)return {status:409,error:'Already commended'};
   setCooldown.run(id,row.recipient,t);increment.run(row.recipient,kind);
   return {status:200,value:read(id)};
  });
 }
 function feed(){
  // One entry per alias per refresh, to avoid crowding the feed with prolific players.
  const seen=new Set();
  return highlights.all(now()-DAY).filter(h=>{if(seen.has(h.name))return false;seen.add(h.name);return true;}).slice(0,12);
 }
 return {read,set,record,award,feed};
}
