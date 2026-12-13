import {createHash,timingSafeEqual} from 'node:crypto';
export const FEEDBACK_CATEGORIES=Object.freeze(['general','balance','strategy','clarity','art','bug','performance','documentation']);
const DAY=86400000, RETENTION=90*DAY, MAX_ROWS=10000;
export function validFeedbackToken(header,secret){
 if(typeof secret!=='string'||secret.length<32||typeof header!=='string'||header.length>512||!header.startsWith('Bearer '))return false;
 const hash=x=>createHash('sha256').update(x).digest();
 return timingSafeEqual(hash(header.slice(7)),hash(secret));
}
export function openFeedback(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS playtest_feedback (
 id INTEGER PRIMARY KEY AUTOINCREMENT, submitted_at INTEGER NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('human','agent')), category TEXT NOT NULL,
 message TEXT NOT NULL, build TEXT NOT NULL
 );`);
 const insert=db.prepare('INSERT INTO playtest_feedback(submitted_at,source,category,message,build) VALUES(?,?,?,?,?)');
 const expire=db.prepare('DELETE FROM playtest_feedback WHERE submitted_at<?');
 const trim=db.prepare('DELETE FROM playtest_feedback WHERE id IN (SELECT id FROM playtest_feedback ORDER BY id DESC LIMIT -1 OFFSET ?)');
 const list=db.prepare('SELECT id,submitted_at,source,category,message,build FROM playtest_feedback WHERE id<? AND (? IS NULL OR source=?) ORDER BY id DESC LIMIT ?');
 const cleanup=()=>{expire.run(now()-RETENTION);trim.run(MAX_ROWS);};
 function submit(source,input){
  if(!['human','agent'].includes(source)||!input||Object.keys(input).some(k=>!['category','message','build'].includes(k))||!FEEDBACK_CATEGORIES.includes(input.category)||typeof input.message!=='string')return null;
  const message=input.message.trim(),build=input.build??'';
  if(!message||message.length>1000||Buffer.byteLength(message,'utf8')>1500||typeof build!=='string'||!/^[a-zA-Z0-9._-]{0,64}$/.test(build))return null;
  cleanup();
  const r=insert.run(now(),source,input.category,message,build);trim.run(MAX_ROWS);
  return {id:Number(r.lastInsertRowid)};
 }
 function read({source=null,before=Number.MAX_SAFE_INTEGER,limit=50}={}){
  if((source!==null&&!['human','agent'].includes(source))||!Number.isSafeInteger(before)||before<1||!Number.isSafeInteger(limit)||limit<1||limit>100)return null;
  cleanup();return list.all(before,source,source,limit);
 }
 return {submit,read,cleanup};
}
