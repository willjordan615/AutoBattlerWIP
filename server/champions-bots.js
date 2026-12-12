// Persistent competitors, separate from player accounts, activity and presence.
import {constructChampionBuild,COMPUTER_DRAFT_MAX} from './champions-builds.js';
import {BOT_STYLES,BOT_SKILLS} from '../src/bot-profiles.js';
import {generatedArmoryOutfit} from '../src/armory-outfit.js';
const PREFIX=['Amber','Ash','Azure','Birch','Bronze','Cinder','Copper','Dusk','Ember','Frost','Glass','Iron','Jade','Moon','Silver','Stone'];
const SUFFIX=['Heron','Fox','Owl','Wolf','Stag','Rook','Lynx','Hare'];
const TYPES=['bruiser','rogue','ranged'];
export const AI_POOL_SIZE=128,AI_READY_TARGET=110;
export function championBot(id){
 if(!Number.isInteger(id)||id<0||id>=AI_POOL_SIZE)throw Error('Unknown computer champion');
 return {id,name:PREFIX[Math.floor(id/8)]+SUFFIX[id%8],style:BOT_STYLES[id%BOT_STYLES.length].id,skill:BOT_SKILLS[Math.floor(id/8)%BOT_SKILLS.length].id,type:TYPES[id%3],outfit:Object.fromEntries(TYPES.map(type=>[type,generatedArmoryOutfit(91023+id*7919,0,type)]))};
}
export function openChampionBots(db,{now=Date.now,generate=constructChampionBuild}={}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS champion_ai_entries(id TEXT PRIMARY KEY,bot_id INTEGER NOT NULL CHECK(bot_id BETWEEN 0 AND 127),squad TEXT NOT NULL,rounds INTEGER NOT NULL,earned_at INTEGER NOT NULL,state TEXT NOT NULL CHECK(state IN('eligible','entered')),advanced INTEGER NOT NULL DEFAULT 0);
 CREATE INDEX IF NOT EXISTS champion_ai_owner ON champion_ai_entries(bot_id,state,advanced DESC,earned_at DESC);
 CREATE TABLE IF NOT EXISTS champion_ai_training(singleton INTEGER PRIMARY KEY CHECK(singleton=1),sequence INTEGER NOT NULL);
 INSERT OR IGNORE INTO champion_ai_training VALUES(1,0);
 `);
 db.exec("CREATE TABLE IF NOT EXISTS champion_ai_build_version(singleton INTEGER PRIMARY KEY CHECK(singleton=1),version INTEGER NOT NULL)");
 const migration=db.prepare('SELECT version FROM champion_ai_build_version WHERE singleton=1').get();
 if(!migration||migration.version<3){
  db.exec('BEGIN IMMEDIATE');
  try{
   const version=db.prepare('SELECT version FROM champion_ai_build_version WHERE singleton=1').get()?.version||0;
   if(version<3){
    // No production tournament has run yet. Refresh unentered legacy builds only.
    db.prepare("DELETE FROM champion_ai_entries WHERE state='eligible' AND (?=0 OR rounds>? OR (advanced=0 AND json_array_length(squad)<>CASE WHEN (bot_id*7)%10=0 THEN 1 WHEN (bot_id*7)%10>=8 THEN 3 ELSE 2 END))").run(version,COMPUTER_DRAFT_MAX);
    db.exec("INSERT INTO champion_ai_build_version VALUES(1,3) ON CONFLICT(singleton) DO UPDATE SET version=3");
   }
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 const q=s=>db.prepare(s),seq=q('SELECT sequence FROM champion_ai_training WHERE singleton=1');
 const counts=q('SELECT bot_id,count(*) AS n FROM champion_ai_entries GROUP BY bot_id');
 const advanceSeq=q('UPDATE champion_ai_training SET sequence=sequence+1 WHERE singleton=1 AND sequence=?');
 const add=q("INSERT INTO champion_ai_entries VALUES(?,?,?,?,?,'eligible',0)");
 const ready=q("SELECT count(DISTINCT bot_id) AS n FROM champion_ai_entries WHERE state='eligible'");
 const available=q("SELECT * FROM champion_ai_entries WHERE state='eligible' ORDER BY advanced DESC,earned_at ASC,bot_id ASC,id ASC");
 const mark=q("UPDATE champion_ai_entries SET state='entered' WHERE id=? AND state='eligible'");
 const release=q("UPDATE champion_ai_entries SET state='eligible',advanced=advanced+? WHERE id=? AND state='entered'");
 const remove=q("DELETE FROM champion_ai_entries WHERE id=? AND state='entered'");
 function stats(){return {ready:ready.get().n,entries:counts.all().reduce((n,r)=>n+r.n,0),generatedBuilds:seq.get().sequence};}
 function trainOne(){
  const sequence=seq.get().sequence,countsById=new Map(counts.all().map(r=>[r.bot_id,r.n]));
  const order=Array.from({length:AI_POOL_SIZE},(_,i)=>(i+sequence*7)%AI_POOL_SIZE).sort((a,b)=>(countsById.get(a)||0)-(countsById.get(b)||0));
  if((countsById.get(order[0])||0)>=3)return {trained:false,reason:'full',...stats()};
  const botId=order[0],seed=(0xc01d1234+Math.imul(sequence+1,2654435761))>>>0;
  const built=generate(championBot(botId),seed);
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!advanceSeq.run(sequence).changes){db.exec('ROLLBACK');return {trained:false,reason:'concurrent trainer',...stats()};}
   let saved=false;
   if(built&&built.botId===botId&&(countsById.get(botId)||0)<3){
    add.run(sequence+':'+botId,botId,JSON.stringify(built.squad),built.rounds,now());saved=true;
   }
   db.exec('COMMIT');return {trained:true,saved,botId:saved?botId:null,...stats()};
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function select(limit){
  const seen=new Set(),candidates=[];
  for(const e of available.all()){
   if(seen.has(e.bot_id))continue;
   seen.add(e.bot_id);candidates.push({...e,size:JSON.parse(e.squad).length});
  }
  const n=Math.min(Math.max(0,limit),candidates.length);
  // Largest-remainder rounding keeps the desired proportions even for small fields.
  const quotas=[.1,.7,.2].map((weight,i)=>({size:i+1,raw:n*weight,count:Math.floor(n*weight)}));
  let remaining=n-quotas.reduce((sum,q)=>sum+q.count,0);
  for(const q of quotas.slice().sort((a,b)=>(b.raw-b.count)-(a.raw-a.count)||b.raw-a.raw))if(remaining>0){q.count++;remaining--;}
  const selected=new Set();
  for(const q of quotas)for(const e of candidates.filter(e=>e.size===q.size).slice(0,q.count))selected.add(e.id);
  // Fill any shortages with available unique identities rather than shrink the tournament.
  for(const e of candidates){if(selected.size>=n)break;selected.add(e.id);}
  return candidates.filter(e=>selected.has(e.id)).map(e=>{const b=championBot(e.bot_id);return {...e,name:b.name,outfit:JSON.stringify(b.outfit)};});
 }
 // AI settlement preserves the original squad byte-for-byte, never grants augment modules.
 function enter(id){return !!mark.run(id).changes;}
 function settle(id,advanced){return !!(advanced?release.run(1,id):remove.run(id)).changes;}
 function abort(id){return !!release.run(0,id).changes;}
 return {stats,trainOne,select,enter,settle,abort};
}
