export function weeklyChampionWindow(time,advanceCount){
 const d=new Date(time);if(d.getUTCDay()!==0)return null;
 // Fixed UTC: 03:00 EST snapshot, earliest playback at 06:00 EST.
 d.setUTCHours(8,0,0,0);const batchAt=d.getTime();
 d.setUTCHours(11,0,0,0);const startAt=d.getTime();
 return {id:new Date(startAt).toISOString().slice(0,10),batchAt,startAt,start:new Date(startAt).toISOString(),advanceCount};
}

export function openNominations({db,q,tx,now}){
 // Separate timestamps leave existing nominations valid and follow withdrawal,
 // roster capture and account deletion through the nomination's foreign key.
 db.exec(`CREATE TABLE IF NOT EXISTS champion_nomination_time(
  account_id TEXT PRIMARY KEY REFERENCES champion_nomination(account_id) ON DELETE CASCADE,
  submitted INTEGER NOT NULL)`);
 const set=q('INSERT INTO champion_nomination VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET entry_id=excluded.entry_id');
 const stamp=q('INSERT INTO champion_nomination_time VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET submitted=excluded.submitted');
 const clear=q('DELETE FROM champion_nomination WHERE account_id=?');
 const valid=q("SELECT 1 FROM champion_stable WHERE account_id=? AND id=? AND state='eligible'");
 const nominee=q(`SELECT n.entry_id FROM champion_nomination n JOIN champion_stable s ON s.id=n.entry_id
  WHERE n.account_id=? AND s.account_id=n.account_id AND s.state='eligible'`);
 const eligible=q(`SELECT s.id,s.account_id,s.squad,s.outfit,a.name,COALESCE(SUM(t.matches),0) AS activity
  FROM champion_nomination n JOIN champion_stable s ON s.id=n.entry_id AND s.account_id=n.account_id
  JOIN accounts a ON a.id=s.account_id
  LEFT JOIN champion_nomination_time nt ON nt.account_id=n.account_id
  LEFT JOIN champion_activity t ON t.account_id=a.id AND t.day>=?
  WHERE s.state='eligible' AND COALESCE(nt.submitted,0)<=?
  AND (? OR NOT EXISTS(SELECT 1 FROM champion_rewards r WHERE r.entry_id=s.id AND r.claimed=0))
  GROUP BY s.id HAVING ? OR activity>0
  ORDER BY CASE WHEN a.id LIKE 'agent:%' THEN 1 ELSE 0 END,activity DESC,s.earned_at ASC,s.id ASC LIMIT 100`);
 function nomination(id){return nominee.get(id)?.entry_id||null;}
 function nominate(id,entry){
  return tx(()=>{
   if(entry===null){clear.run(id);return true;}
   if(!valid.get(id,entry))return false;
   if(nomination(id)!==entry){set.run(id,entry);stamp.run(id,now());}
   return true;
  });
 }
 function nominees(cutoff,weekly,externalAgentsEnabled){
  // Weekly activity ranks an explicit nomination, it never disqualifies one.
  const candidates=eligible.all(Math.floor(cutoff/86400000)-29,cutoff,+weekly,+weekly);
  const humans=candidates.filter(e=>!e.account_id.startsWith('agent:'));
  const external=externalAgentsEnabled?candidates.filter(e=>e.account_id.startsWith('agent:')).slice(0,2):[];
  return [...humans,...external].slice(0,100);
 }
 return {nomination,nominate,nominees,clear};
}
