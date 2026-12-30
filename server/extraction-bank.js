// Only worker-confirmed cumulative receipts may change the server-owned bank.
// A replay, duplicate or reordered receipt cannot increase it twice.
export function openExtractionBank(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS extraction_banks (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  crowns INTEGER NOT NULL DEFAULT 0, result TEXT
 );
 CREATE TABLE IF NOT EXISTS extraction_receipts (
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  receipt TEXT NOT NULL, secured INTEGER NOT NULL, updated INTEGER NOT NULL, terminal INTEGER NOT NULL,
  PRIMARY KEY(account_id,receipt)
 );
 CREATE INDEX IF NOT EXISTS extraction_receipts_updated ON extraction_receipts(updated);`);
 db.exec(` CREATE TABLE IF NOT EXISTS crown_log(
  seq INTEGER PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  at INTEGER NOT NULL, kind TEXT NOT NULL, delta INTEGER NOT NULL, balance INTEGER NOT NULL, detail TEXT
 );
 CREATE INDEX IF NOT EXISTS crown_log_owner ON crown_log(account_id,seq);
 CREATE TRIGGER IF NOT EXISTS trim_crown_log AFTER INSERT ON crown_log BEGIN
  DELETE FROM crown_log WHERE account_id=NEW.account_id AND seq<=(
   SELECT seq FROM crown_log WHERE account_id=NEW.account_id ORDER BY seq DESC LIMIT 1 OFFSET 200);
 END;
 CREATE TABLE IF NOT EXISTS crown_economy(
  day INTEGER PRIMARY KEY, runs INTEGER NOT NULL, seconds INTEGER NOT NULL, secured INTEGER NOT NULL
 );`);
 const economy=db.prepare('INSERT INTO crown_economy VALUES(?,1,?,?) ON CONFLICT(day) DO UPDATE SET runs=runs+1,seconds=seconds+excluded.seconds,secured=secured+excluded.secured');
 const stats=db.prepare('SELECT SUM(runs) AS runs,SUM(seconds) AS seconds,SUM(secured) AS secured FROM crown_economy WHERE day>=?');
 const trim=db.prepare('DELETE FROM crown_economy WHERE day<?');
 const lookup=db.prepare('SELECT crowns,result FROM extraction_banks WHERE account_id=?');
 const create=db.prepare('INSERT OR IGNORE INTO extraction_banks(account_id) SELECT id FROM accounts WHERE id=?');
 const exists=db.prepare('SELECT 1 FROM accounts WHERE id=?');
 const prior=db.prepare('SELECT secured,terminal FROM extraction_receipts WHERE account_id=? AND receipt=?');
 const write=db.prepare('INSERT INTO extraction_receipts VALUES(?,?,?,?,?) ON CONFLICT(account_id,receipt) DO UPDATE SET secured=excluded.secured,updated=excluded.updated,terminal=excluded.terminal');
 const credit=db.prepare('UPDATE extraction_banks SET crowns=crowns+? WHERE account_id=?');
 const finish=db.prepare('UPDATE extraction_banks SET result=? WHERE account_id=?');
 const prune=db.prepare('DELETE FROM extraction_receipts WHERE updated<?');
 function read(id){
  const row=lookup.get(id);
  return {total:row?.crowns??0,result:row?.result?JSON.parse(row.result):null};
 }
 function record(id,receipt,secured,result,inTransaction=false){
  if(!Number.isSafeInteger(secured)||secured<0)throw Error('Invalid extraction award');
  if(!inTransaction)db.exec('BEGIN IMMEDIATE');
  try{
   if(!exists.get(id)){if(!inTransaction)db.exec('COMMIT');return read(id);}
   create.run(id);
   const previous=prior.get(id,receipt),current=previous?.secured??0;
   if(!previous?.terminal&&secured>=current){
    write.run(id,receipt,secured,now(),Number(!!result));credit.run(secured-current,id);
    if(secured>current)db.prepare("INSERT INTO crown_log(account_id,at,kind,delta,balance) SELECT account_id,?,'extraction',?,crowns FROM extraction_banks WHERE account_id=?").run(now(),secured-current,id);
    if(result&&Number.isSafeInteger(result.seconds)&&result.seconds>=0){
     const day=Math.floor(now()/86400000);
     economy.run(day,result.seconds,secured);trim.run(day-29);
    }
    if(result)finish.run(JSON.stringify({...result,receipt}),id);
   }
   // Worker receipts cannot replay after their 90-minute world expires.
   prune.run(now()-2*86400000);
   if(!inTransaction)db.exec('COMMIT');
   return read(id);
  }catch(e){if(!inTransaction)db.exec('ROLLBACK');throw e;}
 }
 function report(){
  const {runs,seconds,secured}=stats.get(Math.floor(now()/86400000)-29);
  return {runs:runs??0,seconds:seconds??0,secured:secured??0,perHour:seconds?Math.round(secured*3600/seconds):null};
 }
 return {read,record,report,clear:id=>finish.run(null,id)};
}
