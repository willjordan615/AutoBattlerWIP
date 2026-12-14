import {createHash,randomBytes} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const AGENT_LIMITS=Object.freeze({accounts:10,lifetimeAccounts:100,activeSeats:2,joinsPerAgentDay:4,joinsGlobalDay:12,nominations:2});
const INVITE_TTL=5*60*1000,INVITE_CAP=10;
const validName=name=>typeof name==='string'&&/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(name);
const inviteHash=header=>typeof header==='string'&&/^Bearer rr_invite_[a-f0-9]{64}$/.test(header)?hash(header.slice(7)):null;
export const isAgentId=id=>typeof id==='string'&&/^agent:[a-f0-9]{32}$/.test(id);
export function openAgentPlayers(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS external_agents(
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0
 );
 CREATE TABLE IF NOT EXISTS external_agent_joins(
  account_id TEXT NOT NULL REFERENCES external_agents(account_id) ON DELETE CASCADE,
  day INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(account_id,day)
 );
 CREATE TABLE IF NOT EXISTS external_agent_control(id INTEGER PRIMARY KEY CHECK(id=1),suspended INTEGER NOT NULL CHECK(suspended IN (0,1)));
 INSERT OR IGNORE INTO external_agent_control VALUES(1,0);
 CREATE TABLE IF NOT EXISTS external_agent_invites(
  token_hash TEXT PRIMARY KEY, name TEXT NOT NULL, expires_at INTEGER NOT NULL
 );`);
 const q=s=>db.prepare(s),addAccount=q('INSERT INTO accounts VALUES(?,?,?,?)'),add=q('INSERT INTO external_agents(account_id,token_hash,created_at) VALUES(?,?,?)');
 const lookup=q('SELECT e.account_id AS id,a.name FROM external_agents e JOIN accounts a ON a.id=e.account_id WHERE e.token_hash=? AND e.revoked=0');
 const live=q('SELECT count(*) AS n FROM external_agents WHERE revoked=0'),total=q('SELECT count(*) AS n FROM external_agents');
 const list=q('SELECT e.account_id AS id,a.name,e.created_at,e.revoked FROM external_agents e JOIN accounts a ON a.id=e.account_id ORDER BY e.created_at DESC');
 const revokeQ=q('UPDATE external_agents SET revoked=1 WHERE account_id=? AND revoked=0');
 const reclaimQ=q(`DELETE FROM accounts WHERE id=? AND EXISTS(SELECT 1 FROM external_agents e WHERE e.account_id=accounts.id AND e.revoked=1) AND NOT EXISTS(SELECT 1 FROM external_agent_joins j WHERE j.account_id=accounts.id) AND NOT EXISTS(SELECT 1 FROM guest_history_profiles h WHERE h.guest_id=accounts.id AND h.matches>0) AND NOT EXISTS(SELECT 1 FROM champion_stable s WHERE s.account_id=accounts.id) AND NOT EXISTS(SELECT 1 FROM champion_activity a WHERE a.account_id=accounts.id) AND NOT EXISTS(SELECT 1 FROM champion_account_honors h WHERE h.account_id=accounts.id) AND NOT EXISTS(SELECT 1 FROM champion_entrants e WHERE e.account_id=accounts.id)`);
 const clearHistory=q('DELETE FROM guest_history_profiles WHERE guest_id=?');
 const clearNomination=q('DELETE FROM champion_nomination WHERE account_id=?');
 const own=q('SELECT count FROM external_agent_joins WHERE account_id=? AND day=?'),global=q('SELECT COALESCE(sum(count),0) AS n FROM external_agent_joins WHERE day=?');
 const addJoin=q('INSERT INTO external_agent_joins VALUES(?,?,1) ON CONFLICT(account_id,day) DO UPDATE SET count=count+1');
 const prune=q('DELETE FROM external_agent_joins WHERE day<?');
 const nominations=q("SELECT count(*) AS n FROM champion_nomination n JOIN external_agents e ON e.account_id=n.account_id WHERE e.revoked=0 AND n.account_id<>?");
 const day=()=>Math.floor(now()/86400000);
 const historyCount=q('SELECT count(*) AS n FROM guest_history_profiles'),addHistory=q('INSERT INTO guest_history_profiles(guest_id,opted_at) VALUES(?,?)');
 const control=q('SELECT suspended FROM external_agent_control WHERE id=1'),setControl=q('UPDATE external_agent_control SET suspended=? WHERE id=1');
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec('COMMIT');return x;}catch(e){db.exec('ROLLBACK');throw e;}}
 const expireInvites=q('DELETE FROM external_agent_invites WHERE expires_at<=?');
 const pendingInvites=q('SELECT count(*) AS n FROM external_agent_invites');
 const insertInvite=q('INSERT INTO external_agent_invites(token_hash,name,expires_at) VALUES(?,?,?)');
 const findInvite=q('SELECT 1 FROM external_agent_invites WHERE token_hash=? AND name=? AND expires_at>?');
 const consumeInvite=q('DELETE FROM external_agent_invites WHERE token_hash=? AND name=? AND expires_at>?');
 const clearInvites=q('DELETE FROM external_agent_invites');
 function capacity(){return live.get().n<AGENT_LIMITS.accounts&&total.get().n<AGENT_LIMITS.lifetimeAccounts&&historyCount.get().n<10000;}
 function issueInvite(name){
  if(!validName(name))return null;
  return tx(()=>{const t=now();expireInvites.run(t);if(control.get().suspended||!capacity()||pendingInvites.get().n>=Math.min(INVITE_CAP,AGENT_LIMITS.accounts-live.get().n,AGENT_LIMITS.lifetimeAccounts-total.get().n,10000-historyCount.get().n))return null;
   const code='rr_invite_'+randomBytes(32).toString('hex'),expiresAt=t+INVITE_TTL;
   insertInvite.run(hash(code),name,expiresAt);return {name,code,expiresAt};});
 }
 function invitationValid(header,name){const key=inviteHash(header);return !!(key&&validName(name)&&findInvite.get(key,name,now()));}
 function register(name,invitation=null){if(!validName(name))return null;
  return tx(()=>{if(control.get().suspended||!capacity())return null;
   if(invitation!==null){const key=inviteHash(invitation);if(!key||!consumeInvite.run(key,name,now()).changes)return null;}
   const id='agent:'+randomBytes(16).toString('hex'),token='rr_agent_'+randomBytes(32).toString('hex'),display='AI:'+name+'-'+id.slice(-4),t=now();
   addAccount.run(id,display,hash(randomBytes(32).toString('hex')),t);add.run(id,hash(token),t);addHistory.run(id,t);
   return {id,name:display,token};});
 }
 function authenticate(header){if(typeof header!=='string'||!/^Bearer rr_agent_[a-f0-9]{64}$/.test(header))return null;return lookup.get(hash(header.slice(7)))||null;}
 function canJoin(id){const d=day();return (own.get(id,d)?.count??0)<AGENT_LIMITS.joinsPerAgentDay&&global.get(d).n<AGENT_LIMITS.joinsGlobalDay;}
 function chargeJoin(id){const d=day();addJoin.run(id,d);prune.run(d-30);}
 function revoke(id){return tx(()=>{const changed=!!revokeQ.run(id).changes;if(changed)clearNomination.run(id);return changed;});}
 function reclaim(id){return tx(()=>{if(!reclaimQ.run(id).changes)return false;clearHistory.run(id);return true;});}
 return {reclaim,issueInvite,invitationValid,suspended:()=>control.get().suspended===1,setSuspended:v=>tx(()=>{setControl.run(v===true?1:0);if(v===true)clearInvites.run();}),register,authenticate,canJoin,chargeJoin,canNominate:id=>nominations.get(id).n<AGENT_LIMITS.nominations,list:()=>list.all(),revoke,count:()=>live.get().n};
}
