// Persistent, idempotent operator reset of the dispatch-attempt allowance only.
export function dispatchResetAt(db,resetId,now=Date.now){
 db.exec('CREATE TABLE IF NOT EXISTS dispatch_budget_resets (id TEXT PRIMARY KEY, at INTEGER NOT NULL)');
 if(resetId){
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(resetId))throw Error('Invalid dispatch reset ID');
  db.prepare('INSERT OR IGNORE INTO dispatch_budget_resets VALUES(?,?)').run(resetId,now());
 }
 return db.prepare('SELECT coalesce(max(at),0) AS at FROM dispatch_budget_resets').get().at;
}
export function dispatchAllowed({recent,recentMatch,account,now,resetAt=0}){
 return recent.get(account,Math.max(now-86400000,resetAt)).n<4&&recentMatch.get(account,now-120000).n===0;
}
