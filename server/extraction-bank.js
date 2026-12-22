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
 function record(id,receipt,secured,result){
  if(!Number.isSafeInteger(secured)||secured<0)throw Error('Invalid extraction award');
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!exists.get(id)){db.exec('COMMIT');return read(id);}
   create.run(id);
   const previous=prior.get(id,receipt),current=previous?.secured??0;
   if(!previous?.terminal&&secured>=current){
    write.run(id,receipt,secured,now(),Number(!!result));credit.run(secured-current,id);
    if(result)finish.run(JSON.stringify({...result,receipt}),id);
   }
   // Worker receipts cannot replay after their 90-minute world expires.
   prune.run(now()-2*86400000);
   db.exec('COMMIT');
   return read(id);
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 return {read,record,clear:id=>finish.run(null,id)};
}
