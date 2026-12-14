import {createHash,timingSafeEqual} from 'node:crypto';
export const FEEDBACK_CATEGORIES=Object.freeze(['general','balance','strategy','clarity','art','bug','performance','documentation']);
const DAY=86400000, RETENTION=90*DAY, MAX_ROWS=10000;
export function validFeedbackToken(header,secret){
 if(typeof secret!=='string'||secret.length<32||typeof header!=='string'||header.length>512||!header.startsWith('Bearer '))return false;
 const hash=x=>createHash('sha256').update(x).digest();
 return timingSafeEqual(hash(header.slice(7)),hash(secret));
}
export function validFeedbackBasic(header,secret){
 if(typeof header!=='string'||header.length>1024||!/^Basic [A-Za-z0-9+/]+={0,2}$/.test(header))return false;
 const raw=header.slice(6),decoded=Buffer.from(raw,'base64');
 if(decoded.toString('base64')!==raw)return false;
 const value=decoded.toString('utf8');
 if(!value.startsWith('admin:'))return false;
 return validFeedbackToken('Bearer '+value.slice(6),secret);
}
export function openFeedback(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS playtest_feedback (
 id INTEGER PRIMARY KEY AUTOINCREMENT, submitted_at INTEGER NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('human','agent')), category TEXT NOT NULL,
 message TEXT NOT NULL, build TEXT NOT NULL, agent_name TEXT
 );`);
 // Additive migration; old reports and human anonymity are preserved.
 if(!db.prepare('PRAGMA table_info(playtest_feedback)').all().some(c=>c.name==='agent_name'))db.exec('ALTER TABLE playtest_feedback ADD COLUMN agent_name TEXT');
 const insert=db.prepare('INSERT INTO playtest_feedback(submitted_at,source,category,message,build,agent_name) VALUES(?,?,?,?,?,?)');
 const expire=db.prepare('DELETE FROM playtest_feedback WHERE submitted_at<?');
 const trim=db.prepare('DELETE FROM playtest_feedback WHERE id IN (SELECT id FROM playtest_feedback ORDER BY id DESC LIMIT -1 OFFSET ?)');
 const list=db.prepare('SELECT id,submitted_at,source,category,message,build,agent_name FROM playtest_feedback WHERE id<? AND (? IS NULL OR source=?) AND (? IS NULL OR category=?) ORDER BY id DESC LIMIT ?');
 const cleanup=()=>{expire.run(now()-RETENTION);trim.run(MAX_ROWS);};
 function submit(source,input,authenticatedAgentName=null){
  // Only the authenticated gameplay route supplies this server-side metadata.
  // The payload remains strictly anonymous; a sender cannot choose its attribution.
  const agentName=source==='agent'&&typeof authenticatedAgentName==='string'?(/^AI:([A-Za-z][A-Za-z0-9_]{2,15})-[a-f0-9]{4}$/.exec(authenticatedAgentName)?.[1]??null):null;
  if(!['human','agent'].includes(source)||!input||Object.getPrototypeOf(input)!==Object.prototype||!Object.hasOwn(input,'category')||!Object.hasOwn(input,'message')||Object.keys(input).some(k=>!['category','message','build'].includes(k))||!FEEDBACK_CATEGORIES.includes(input.category)||typeof input.message!=='string')return null;
   // Treat the body as data only. Do not interpret or strip HTML or programming syntax.
  // Reject invisible control characters that can forge terminal output or disguise text.
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(input.message))return null;
  const message=input.message.replace(/\r\n?/g,'\n').trim(),build=Object.hasOwn(input,'build')?input.build:'';
  if(!message||message.length>1000||Buffer.byteLength(message,'utf8')>1500||typeof build!=='string'||!/^[a-zA-Z0-9._-]{0,64}$/.test(build))return null;
  cleanup();
  const r=insert.run(now(),source,input.category,message,build,agentName);trim.run(MAX_ROWS);
  return {id:Number(r.lastInsertRowid)};
 }
 function read({source=null,category=null,before=Number.MAX_SAFE_INTEGER,limit=50}={}){
  if((source!==null&&!['human','agent'].includes(source))||(category!==null&&!FEEDBACK_CATEGORIES.includes(category))||!Number.isSafeInteger(before)||before<1||!Number.isSafeInteger(limit)||limit<1||limit>100)return null;
  cleanup();return list.all(before,source,source,category,category,limit).map(({agent_name,...row})=>agent_name?{...row,agent_name}:row);
 }
 return {submit,read,cleanup};
}
