import {createHash,randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import {validateDisplayName,RENAME_INTERVAL} from './display-names.js';
const COOKIE='ab_account',TTL=30*86400,MAX_ACCOUNTS=10000,MAX_DEVICES=100000,MAX_SESSIONS=8,DEVICE_TTL=365*86400000;
const CODE=/^ab1_[A-Za-z0-9_-]{43}$/;
const TOKEN=/^[a-f0-9]{64}$/;
const digest=value=>createHash('sha256').update(value).digest('hex');
const cookieValue=header=>header?.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
export const DEFAULT_DAILY_DEVICE_ADMISSIONS=240;
export function openAccounts(db,{now=Date.now,secure=!!process.env.RAILWAY_ENVIRONMENT_ID,dailyDeviceAdmissions=DEFAULT_DAILY_DEVICE_ADMISSIONS}={}){
 if(!Number.isSafeInteger(dailyDeviceAdmissions)||dailyDeviceAdmissions<1||dailyDeviceAdmissions>MAX_DEVICES)throw RangeError('Invalid device admission budget');
 db.exec(`CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, recovery_hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS device_profiles (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  last_seen INTEGER NOT NULL
 );
 CREATE INDEX IF NOT EXISTS device_profiles_seen ON device_profiles(last_seen);
 CREATE TABLE IF NOT EXISTS device_admissions (day INTEGER PRIMARY KEY, creations INTEGER NOT NULL CHECK(creations>=0));
 CREATE TABLE IF NOT EXISTS account_sessions (
  token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
 );
 CREATE INDEX IF NOT EXISTS account_sessions_owner ON account_sessions(account_id,created_at);
 CREATE TABLE IF NOT EXISTS replacement_codes(
  token_hash TEXT PRIMARY KEY REFERENCES account_sessions(token_hash) ON DELETE CASCADE,
  code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL
 );
 CREATE INDEX IF NOT EXISTS account_sessions_expiry ON account_sessions(expires_at);
 CREATE TABLE IF NOT EXISTS account_display_tags (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  tag INTEGER NOT NULL UNIQUE CHECK(tag BETWEEN 0 AND 9999),
  changed_at INTEGER NOT NULL
 );`);
 const byId=db.prepare('SELECT id,name,recovery_hash FROM accounts WHERE id=?');
 const byCode=db.prepare('SELECT id,name FROM accounts WHERE recovery_hash=? AND NOT EXISTS(SELECT 1 FROM device_profiles WHERE account_id=accounts.id)');
 const bySession=db.prepare('SELECT a.id,a.name FROM account_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?');
 const tagFor=db.prepare('SELECT tag,changed_at FROM account_display_tags WHERE account_id=?');
 const tagOwner=db.prepare('SELECT 1 FROM account_display_tags WHERE tag=?');
 const insertTag=db.prepare('INSERT INTO account_display_tags VALUES(?,?,?)');
 const touchTag=db.prepare('UPDATE account_display_tags SET changed_at=? WHERE account_id=?');
 const updateName=db.prepare('UPDATE accounts SET name=? WHERE id=?');
 const insertAccount=db.prepare('INSERT INTO accounts VALUES(?,?,?,?)');
 const insertSession=db.prepare('INSERT INTO account_sessions VALUES(?,?,?,?)');
 const clean=db.prepare('DELETE FROM account_sessions WHERE expires_at<=?');
 const trim=db.prepare('DELETE FROM account_sessions WHERE account_id=? AND token_hash IN (SELECT token_hash FROM account_sessions WHERE account_id=? ORDER BY created_at DESC,token_hash DESC LIMIT -1 OFFSET ?)');
 const revoke=db.prepare('DELETE FROM account_sessions WHERE token_hash=?');
 const remove=db.prepare('DELETE FROM accounts WHERE id=?');
 const count=db.prepare('SELECT count(*) AS n FROM accounts WHERE NOT EXISTS(SELECT 1 FROM device_profiles WHERE account_id=accounts.id)');
 const countDevices=db.prepare('SELECT count(*) AS n FROM device_profiles');
 const admissionCount=db.prepare('SELECT creations FROM device_admissions WHERE day=?');
 const admissionCharge=db.prepare('INSERT INTO device_admissions VALUES(?,1) ON CONFLICT(day) DO UPDATE SET creations=creations+1');
 const pruneAdmissions=db.prepare('DELETE FROM device_admissions WHERE day<?');
 const device=db.prepare('SELECT last_seen FROM device_profiles WHERE account_id=?');
 const addDevice=db.prepare('INSERT INTO device_profiles VALUES(?,?)');
 const touchDevice=db.prepare('UPDATE device_profiles SET last_seen=? WHERE account_id=?');
 const promoteDevice=db.prepare('DELETE FROM device_profiles WHERE account_id=?');
 const setRecovery=db.prepare('UPDATE accounts SET recovery_hash=? WHERE id=?');
 const staleDevices=db.prepare('SELECT account_id FROM device_profiles WHERE last_seen<=? LIMIT 1000');
 const deleteHistory=db.prepare('DELETE FROM guest_history_profiles WHERE guest_id=?');
 const cookie=(token,age=TTL)=>COOKIE+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'');
 function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}}
 function session(account){
  const t=now(),token=randomBytes(32).toString('hex'),hash=digest(token);
  clean.run(t);trim.run(account.id,account.id,MAX_SESSIONS-1);
  insertSession.run(hash,account.id,t+TTL*1000,t);
  return {account:{id:account.id,name:account.name},cookie:cookie(token)};
 }
 function read(header){const token=cookieValue(header);return TOKEN.test(token||'')?bySession.get(digest(token),now())||null:null;}
 // Only a valid signed guest credential can reach ensureDevice from HTTP.
 // The same id owns all persistent data; upgrading revokes guest-cookie access.
 function ensureDevice(guest,{renew=false}={}){
  if(!guest)return null;
  const existing=byId.get(guest.id),marker=device.get(guest.id),t=now();
  if(existing){
   if(!marker)return null;
   if(renew||t-marker.last_seen>=86400000)touchDevice.run(t,guest.id);
   return {id:guest.id,name:existing.name};
  }
  return transaction(()=>{
   // Count only newly persisted profiles; renewals and account upgrades are free.
   // Persist aggregate admission counts across process restarts, without IPs or IDs.
   const day=Math.floor(t/86400000);
   if((admissionCount.get(day)?.creations??0)>=dailyDeviceAdmissions)return null;
   for(const row of staleDevices.all(t-DEVICE_TTL)){deleteHistory.run(row.account_id);remove.run(row.account_id);}
   if(countDevices.get().n>=MAX_DEVICES)return null;
   insertAccount.run(guest.id,guest.name,digest(randomBytes(32).toString('hex')),t);
   addDevice.run(guest.id,t);
   pruneAdmissions.run(day);admissionCharge.run(day);
   return {id:guest.id,name:guest.name};
  });
 }
 function create(guest){
  const existing=ensureDevice(guest);
  if(!existing)return null;
  return transaction(()=>{
   if(count.get().n>=MAX_ACCOUNTS||!device.get(existing.id))return null;
   const code='ab1_'+randomBytes(32).toString('base64url');
   setRecovery.run(digest(code),existing.id);promoteDevice.run(existing.id);
   return {...session(existing),code};
  });
 }
 function signIn(code){if(typeof code!=='string'||!CODE.test(code))return null;return transaction(()=>{const a=byCode.get(digest(code));return a?session(a):null;});}
 // Stage a replacement without invalidating the only working credential.
 function replacement(header,code){
  return transaction(()=>{
   const a=read(header);
   if(!a)return null;
   const token=digest(cookieValue(header));
   if(code===undefined){
    const next='ab1_'+randomBytes(32).toString('base64url');
    db.prepare('INSERT OR REPLACE INTO replacement_codes VALUES(?,?,?)').run(token,digest(next),now()+600000);
    return {pendingCode:next};
   }
   if(typeof code!=='string'||!CODE.test(code))return null;
   const hash=digest(code);
   if(!db.prepare('DELETE FROM replacement_codes WHERE token_hash=? AND code_hash=? AND expires_at>?').run(token,hash,now()).changes)return null;
   setRecovery.run(hash,a.id);
   db.prepare('DELETE FROM account_sessions WHERE account_id=?').run(a.id);
   return session(a);
  });
 }
 function signOut(header){const token=cookieValue(header);if(TOKEN.test(token||''))revoke.run(digest(token));return cookie('',0);}
 function deleteAccount(id,code){if(typeof code!=='string'||!CODE.test(code))return false;return transaction(()=>{const a=byId.get(id);if(!a||!timingSafeEqual(Buffer.from(a.recovery_hash,'hex'),Buffer.from(digest(code),'hex')))return false;deleteHistory.run(id);remove.run(id);return true;});}
 function rename(id,value){
  const validation=validateDisplayName(value);if(!validation.ok)return {status:400,error:validation.error};
  return transaction(()=>{
   const a=byId.get(id);if(!a||device.get(id))return {status:401,error:'Sign in first'};
   const prior=tagFor.get(id),t=now();
   if(prior&&a.name===validation.name+'#'+String(prior.tag).padStart(4,'0'))return {status:200,name:a.name};
   if(prior&&t-prior.changed_at<RENAME_INTERVAL)return {status:429,error:'You can change your name once every 24 hours.'};
   let tag=prior?.tag;
   if(tag===undefined){
    const start=randomInt(10000);
    for(let i=0;i<10000;i++){const candidate=(start+i)%10000;if(!tagOwner.get(candidate)){tag=candidate;break;}}
    if(tag===undefined)return {status:503,error:'Name capacity reached'};
    insertTag.run(id,tag,t);
   }else touchTag.run(t,id);
   const name=validation.name+'#'+String(tag).padStart(4,'0');
   updateName.run(name,id);return {status:200,name};
  });
 }
 function capacity(){
  const profiles=countDevices.get().n,accounts=count.get().n,today=admissionCount.get(Math.floor(now()/86400000))?.creations??0;
  return {profiles,accounts,today,dailyDeviceAdmissions,accountLimit:MAX_ACCOUNTS,deviceLimit:MAX_DEVICES,
   nearLimit:profiles>=.8*MAX_DEVICES||accounts>=.8*MAX_ACCOUNTS||today>=.8*dailyDeviceAdmissions};
 }
 return {capacity,read,ensureDevice,create,signIn,signOut,replacement,deleteAccount,rename};
}
