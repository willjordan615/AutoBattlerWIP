// One shared map per server. Replace the entire small depletion record
// atomically, so an old wave or map cannot leak claims into a fresh one.
export function openExtractionStock(db){
 db.exec('CREATE TABLE IF NOT EXISTS extraction_stock(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)');
 const load=db.prepare('SELECT data FROM extraction_stock WHERE id=1');
 const write=db.prepare('INSERT OR REPLACE INTO extraction_stock VALUES(1,?)');
 return {
  read:()=>JSON.parse(load.get()?.data??'null'),
  save:record=>write.run(JSON.stringify(record))
 };
}
