// A single transaction commits world, depletion, entry reservations and
// cumulative receipts. A crash can roll back a world tick, never just loot.
import {maxCheckpointBytes} from './extraction-checkpoint.js';
export function openExtractionCheckpoint(db,bank,entries,stock){
 db.exec('CREATE TABLE IF NOT EXISTS extraction_world(id INTEGER PRIMARY KEY CHECK(id=1), data BLOB NOT NULL)');
 const load=db.prepare('SELECT data FROM extraction_world WHERE id=1');
 const write=db.prepare('INSERT OR REPLACE INTO extraction_world VALUES(1,?)');
 return {
  read:()=>load.get()?.data??null,
  save(bytes,depletion,effects){
   if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>maxCheckpointBytes)throw Error('Invalid Extraction checkpoint');
   db.exec('BEGIN IMMEDIATE');
   try{
    write.run(bytes);stock.save(depletion);
    for(const {key,award,clear,accepted} of effects){
     if(accepted)entries.accept(key,accepted);
     if(clear)bank.clear(key);
     if(award)bank.record(key,award.receipt,award.secured,award.result,true);
    }
    db.exec('COMMIT');
   }catch(error){db.exec('ROLLBACK');throw error;}
  }
 };
}
