import {randomBytes} from 'node:crypto';
import {ACHIEVEMENT_KINDS,QUICK_VICTORY_ROUNDS,ROUND_STREAK_MIN,compositionKey,matchAchievements} from './achievement-rules.js';

export const HONORS=Object.freeze(['well-played','clever-build','worthy-rival','looking-sharp']);
const DAY=86400000;
const empty=()=>Object.fromEntries(HONORS.map(kind=>[kind,0]));
// Device profiles and recoverable accounts; recognition is independent of private match history.
const kinds=ACHIEVEMENT_KINDS.map(k=>"'"+k+"'").join(',');
const highlightTable=`CREATE TABLE recognition_highlights(account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,kind TEXT NOT NULL CHECK(kind IN(${kinds})),value INTEGER NOT NULL,achieved_at INTEGER NOT NULL,PRIMARY KEY(account_id,kind));`;
export function openRecognition(db,{now=Date.now,championHonors=()=>null,latestChampionPlacement=()=>null}={}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS recognition_preferences(
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),
  public_highlights INTEGER NOT NULL CHECK(public_highlights IN(0,1)),
  changed_at INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS recognition_public_profiles(
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  handle TEXT NOT NULL UNIQUE
 );
 CREATE TABLE IF NOT EXISTS recognition_attribution(
  sender TEXT NOT NULL REFERENCES recognition_public_profiles(account_id) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN('well-played','clever-build','worthy-rival','looking-sharp')),
  awarded_at INTEGER NOT NULL,
  PRIMARY KEY(sender,recipient,kind)
 );
 CREATE INDEX IF NOT EXISTS recognition_attribution_recipient ON recognition_attribution(recipient,kind,awarded_at);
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
  kind TEXT NOT NULL CHECK(kind IN(${kinds})),
  value INTEGER NOT NULL, achieved_at INTEGER NOT NULL,
  PRIMARY KEY(account_id,kind)
 );
 CREATE TABLE IF NOT EXISTS recognition_compositions(
  day INTEGER NOT NULL, composition TEXT NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY(day,composition)
 );
 CREATE TABLE IF NOT EXISTS recognition_public_props(
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN('well-played','clever-build','worthy-rival','looking-sharp')),
  count INTEGER NOT NULL, achieved_at INTEGER NOT NULL,
  PRIMARY KEY(account_id,kind)
 );
 `);
 // Widen the legacy CHECK constraint, retaining existing events.
 const schema=db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='recognition_highlights'").get().sql;
 if(!schema.includes("'solo-victory'")){
  db.exec('BEGIN IMMEDIATE');
  try{
   db.exec('ALTER TABLE recognition_highlights RENAME TO recognition_highlights_legacy;'+highlightTable+
    'INSERT INTO recognition_highlights SELECT * FROM recognition_highlights_legacy;DROP TABLE recognition_highlights_legacy;COMMIT;');
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 db.exec('CREATE INDEX IF NOT EXISTS recognition_highlights_time ON recognition_highlights(achieved_at);CREATE INDEX IF NOT EXISTS recognition_public_props_time ON recognition_public_props(achieved_at)');
 const q=s=>db.prepare(s);
 const profile=q('SELECT COALESCE(p.enabled,1) AS enabled,COALESCE(p.public_highlights,1) AS public_highlights,COALESCE(p.changed_at,0) AS changed_at FROM accounts a LEFT JOIN recognition_preferences p ON a.id=p.account_id WHERE a.id=?');
 const pref=q('INSERT INTO recognition_preferences VALUES(?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET enabled=excluded.enabled,public_highlights=excluded.public_highlights,changed_at=excluded.changed_at');
 const publicHandle=q('SELECT handle FROM recognition_public_profiles WHERE account_id=?');
 const enablePublic=q('INSERT OR IGNORE INTO recognition_public_profiles VALUES(?,?)');
 const disablePublic=q('DELETE FROM recognition_public_profiles WHERE account_id=?');
 const clearAttribution=q('DELETE FROM recognition_attribution WHERE recipient=?');
 const oldAttribution=q('DELETE FROM recognition_attribution WHERE awarded_at<=?');
 const addAttribution=q('INSERT OR REPLACE INTO recognition_attribution VALUES(?,?,?,?)');
 const publicAccount=q('SELECT a.id,a.name FROM recognition_public_profiles p JOIN accounts a ON a.id=p.account_id WHERE p.handle=?');
 const attribution=q('SELECT a.id,a.name,p.handle FROM recognition_attribution e JOIN accounts a ON a.id=e.sender JOIN recognition_public_profiles p ON p.account_id=e.sender WHERE e.recipient=? AND e.kind=? AND e.awarded_at>? AND e.awarded_at>=? ORDER BY e.awarded_at,e.sender LIMIT 20');
 const clearHighlights=q('DELETE FROM recognition_highlights WHERE account_id=?');
 const clearProps=q('DELETE FROM recognition_public_props WHERE account_id=?');
 const addProps=q('INSERT INTO recognition_public_props VALUES(?,?,1,?) ON CONFLICT(account_id,kind) DO UPDATE SET count=CASE WHEN CAST(achieved_at/86400000 AS INTEGER)=CAST(excluded.achieved_at/86400000 AS INTEGER) THEN count+1 ELSE 1 END,achieved_at=excluded.achieved_at');
 const oldProps=q('DELETE FROM recognition_public_props WHERE achieved_at<=?');
 const publicProps=q("SELECT a.id,a.name,'props-'||h.kind AS kind,h.count AS value,h.achieved_at FROM recognition_public_props h JOIN accounts a ON a.id=h.account_id LEFT JOIN recognition_preferences p ON a.id=p.account_id WHERE COALESCE(p.enabled,1)=1 AND COALESCE(p.public_highlights,1)=1 AND h.achieved_at>? ORDER BY h.achieved_at DESC LIMIT 60");
 const compositionCounts=q('SELECT composition,SUM(count) AS count FROM recognition_compositions WHERE day>=? GROUP BY composition');
 const incrementComposition=q('INSERT INTO recognition_compositions VALUES(?,?,1) ON CONFLICT(day,composition) DO UPDATE SET count=count+1');
 const oldCompositions=q('DELETE FROM recognition_compositions WHERE day<?');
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
 const highlights=q(`SELECT a.id,a.name,h.kind,h.value,h.achieved_at FROM recognition_highlights h JOIN accounts a ON a.id=h.account_id LEFT JOIN recognition_preferences p ON p.account_id=h.account_id WHERE COALESCE(p.enabled,1)=1 AND COALESCE(p.public_highlights,1)=1 AND h.achieved_at>? AND ((h.kind='victory' AND h.value BETWEEN 1 AND ${QUICK_VICTORY_ROUNDS}) OR (h.kind='close-victory' AND h.value=1) OR (h.kind='round-streak' AND h.value>=${ROUND_STREAK_MIN}) OR h.kind NOT IN('victory','close-victory','round-streak')) ORDER BY h.achieved_at DESC,h.account_id,h.kind LIMIT 60`);
 const oldRecent=q('DELETE FROM recognition_recent WHERE completed_at<=?');
 const oldCooldown=q('DELETE FROM recognition_cooldowns WHERE awarded_at<=?');
 const oldHighlights=q('DELETE FROM recognition_highlights WHERE achieved_at<=?');
 function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const value=fn();db.exec('COMMIT');return value;}catch(e){db.exec('ROLLBACK');throw e;}}
 function prune(t){oldRecent.run(t-DAY);oldCooldown.run(t-DAY);oldHighlights.run(t-DAY);oldProps.run(t-DAY);oldAttribution.run(t-DAY);oldCompositions.run(Math.floor(t/DAY)-29);}
 function read(id){
  const p=profile.get(id),t=now(),counts=empty(),r=last.get(id);
  if(p?.enabled)for(const row of totals.all(id))counts[row.kind]=row.count;
  const recent=p?.enabled&&r&&r.completed_at>t-DAY?opponents.all(id).map(o=>({handle:o.handle,name:o.name,kind:o.kind})): [];
  const champions=p?championHonors(id):null;
  return {...(champions?{championHonors:champions}:{}),account:!!p,enabled:!!p?.enabled,publicHighlights:!!p?.enabled&&!!p?.public_highlights,honors:counts,recent,recentMatchId:p?.enabled&&r&&r.completed_at>t-DAY?r.match_id:null,private:!publicHandle.get(id)};
 }
 function setPrivate(id,isPrivate){
  if(!profile.get(id))return null;
  return transaction(()=>{
   if(isPrivate)disablePublic.run(id);
   else enablePublic.run(id,randomBytes(16).toString('hex'));
   return read(id);
  });
 }
 function publicProfileHandle(id){return profile.get(id)?.enabled?publicHandle.get(id)?.handle||null:null;}
 function publicProfile(handle){
  if(typeof handle!=='string'||!/^[a-f0-9]{32}$/.test(handle))return null;
  const a=publicAccount.get(handle);
  if(!a||!profile.get(a.id)?.enabled)return null;
  const data=read(a.id);return {name:a.name,honors:data.honors,...(data.championHonors?{championHonors:data.championHonors}:{})};
 }
 function set(id,{enabled,publicHighlights}){
  if(!profile.get(id))return null;
  return transaction(()=>{
   const p=profile.get(id);
   pref.run(id,Number(enabled),Number(enabled&&publicHighlights),p.enabled===Number(enabled)&&p.public_highlights===Number(enabled&&publicHighlights)?p.changed_at:now());
   if(!enabled){clearTotals.run(id);clearRecent.run(id);clearIncoming.run(id);disablePublic.run(id);}
   if(!enabled||!publicHighlights){clearHighlights.run(id);clearProps.run(id);clearAttribution.run(id);}
   return read(id);
  });
 }
 function record({matchId,match,participants}){
  if(match.phase!=='finished')return false;
  const t=now();
  return transaction(()=>{
   prune(t);
   const people=participants.filter(p=>{const r=profile.get(p.id);return r?.enabled&&r.changed_at<=p.joinedAt;});
   const day=Math.floor(t/DAY),counts=compositionCounts.all(day-29),sample=counts.reduce((sum,row)=>sum+row.count,0);
   const frequency=new Map(counts.map(row=>[row.composition,row.count]));
   for(const person of people){
    if(last.get(person.id)?.match_id===matchId)continue;
    clearRecent.run(person.id);setRecent.run(person.id,matchId,t);
    for(const other of people)if(other.id!==person.id)addOpponent.run(randomBytes(16).toString('hex'),person.id,other.id);
    if(!profile.get(person.id).public_highlights)continue;
    const composition=compositionKey(match.players[person.seat]?.squad);
    const uncommon=!!composition&&sample>=100&&(frequency.get(composition)||0)/sample<=.03;
    for(const event of matchAchievements(match,person.seat,{uncommon}))addHighlight.run(person.id,event.kind,event.value,t);
    if(composition)incrementComposition.run(day,composition);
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
   if(profile.get(row.recipient).public_highlights){
    addProps.run(row.recipient,kind,t);
    if(publicHandle.get(id))addAttribution.run(id,row.recipient,kind,t);
   }
   return {status:200,value:read(id)};
  });
 }
 function feed(){
  // Stack repeated honors by recipient and kind; mix with distinct match feats.
  const cutoff=now()-DAY;
  const entries=[...publicProps.all(cutoff),...highlights.all(cutoff)].sort((a,b)=>b.achieved_at-a.achieved_at);
  const seen=new Set(),perAlias=new Map();
  return entries.filter(h=>{
   const key=h.name+'|'+h.kind,n=perAlias.get(h.name)||0;
   if(seen.has(key)||n>=4)return false;
   seen.add(key);perAlias.set(h.name,n+1);return true;
  }).slice(0,20).map(({id,name,kind,value,achieved_at})=>{
   const entry={name,kind,value},handle=publicHandle.get(id)?.handle;
   if(handle)entry.profile=handle;
   const placement=latestChampionPlacement(id);if(placement)entry.championPlacement=placement;
   if(kind.startsWith('props-')){
    const senders=attribution.all(id,kind.slice(6),cutoff,Math.floor(achieved_at/DAY)*DAY).slice(0,value);
    if(senders.length)entry.senders=senders.map(({id:sender,name,handle})=>{const prefs=profile.get(sender),placement=prefs?.enabled&&prefs.public_highlights?latestChampionPlacement(sender):null;return {name,profile:handle,...(placement?{championPlacement:placement}:{})};});
   }
   return entry;
  });
 }
 return {read,set,setPrivate,publicProfile,publicProfileHandle,record,award,feed};
}
