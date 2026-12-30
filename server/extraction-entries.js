// A stable entry keeps its identity when nominated, promoted or upgraded.
// Only the account database can supply an arena build to the world worker.
import {activePicks} from './champion-investments.js';
import {randomUUID} from 'node:crypto';
import {makeChassis} from '../src/simulation.js?v=engine-360-r16';

const starter='starter';
export function openExtractionEntries(db){
 db.exec(`CREATE TABLE IF NOT EXISTS extraction_entries(
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  epoch INTEGER NOT NULL, squad_id TEXT NOT NULL, ticket TEXT NOT NULL,
  PRIMARY KEY(account_id,epoch,squad_id)
 );
 CREATE INDEX IF NOT EXISTS extraction_entries_epoch ON extraction_entries(epoch);`);
 db.exec(`CREATE TABLE IF NOT EXISTS extraction_pending_entries(
  account_id TEXT NOT NULL, epoch INTEGER NOT NULL, squad_id TEXT NOT NULL, ticket TEXT NOT NULL,
  PRIMARY KEY(account_id,epoch,squad_id),
  FOREIGN KEY(account_id,epoch,squad_id) REFERENCES extraction_entries(account_id,epoch,squad_id) ON DELETE CASCADE
 )`);
 const rows=db.prepare(`SELECT id,state,squad,outfit FROM champion_stable
  WHERE account_id=? AND state IN ('eligible','entered','candidate')
  ORDER BY state='candidate' DESC,earned_at DESC,id DESC`);
 const won=db.prepare('SELECT 1 FROM champion_stable WHERE account_id=? LIMIT 1');
 const used=db.prepare('SELECT squad_id FROM extraction_entries WHERE account_id=? AND epoch=?');
 const take=db.prepare('INSERT OR IGNORE INTO extraction_entries(account_id,epoch,squad_id,ticket) VALUES(?,?,?,?)');
 const stage=db.prepare('INSERT INTO extraction_pending_entries VALUES(?,?,?,?)');
 const undo=db.prepare('DELETE FROM extraction_entries WHERE account_id=? AND epoch=? AND squad_id=? AND ticket=?');
 const prune=db.prepare('DELETE FROM extraction_entries WHERE epoch<?');
 function choices(key){
  const entries=rows.all(key);
  if(!entries.length)return won.get(key)?[]:[{id:starter,label:'Starter',squad:['bruiser','rogue','ranged'].map(makeChassis)}];
  let slot=0;
  return entries.map(row=>({
   id:row.id,label:row.state==='candidate'?'Latest win':'Champion '+(++slot),
   squad:JSON.parse(row.squad),outfit:row.outfit?JSON.parse(row.outfit):null
  }));
 }
 function list(key,epoch){
  const spent=new Set(used.all(key,epoch).map(r=>r.squad_id));
  return choices(key).map(({id,label,squad})=>({id,label,used:spent.has(id),
   types:squad.map(c=>c.type),modules:activePicks(squad)-(squad.length-1)}));
 }
 function reserve(key,epoch,id,{pending=false}={}){
  db.exec('BEGIN IMMEDIATE');
  try{
   const entry=choices(key).find(e=>e.id===id);
   const ticket=randomUUID();
   const accepted=entry&&take.run(key,epoch,id,ticket).changes;
   if(accepted&&pending)stage.run(key,epoch,id,ticket);
   prune.run(epoch-1);
   db.exec('COMMIT');
   return accepted?{...entry,ticket,epoch}:null;
  }catch(error){db.exec('ROLLBACK');throw error;}
 }
 // Only a rejected admission may release a ticket. Death, reset, reconnect
 // and abandoning a deployed party leave its map entry spent.
 function reject(key,{epoch,id,ticket}){undo.run(key,epoch,id,ticket);}
 const accept=db.prepare('DELETE FROM extraction_pending_entries WHERE account_id=? AND ticket=?');
 const release=db.prepare(`DELETE FROM extraction_entries WHERE EXISTS(SELECT 1 FROM extraction_pending_entries p
  WHERE p.account_id=extraction_entries.account_id AND p.epoch=extraction_entries.epoch AND p.squad_id=extraction_entries.squad_id AND p.ticket=extraction_entries.ticket)`);
 return {list,reserve,reject,accept:(key,ticket)=>{if(accept.run(key,ticket).changes!==1)throw Error('Missing pending Extraction entry');},releasePending:()=>release.run()};
}
