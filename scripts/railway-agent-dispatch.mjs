// Run separately from the public game server. No public listener or Railway token in the game server.
import {DatabaseSync} from 'node:sqlite';
const env=process.env;
const host=new URL(env.RR_HOST||'https://quick-play-production-4fff294f.up.railway.app');
if(host.protocol!=='https:'||host.username||host.password)throw Error('Configure HTTPS game host');
const token=env.RAILWAY_TASK_TOKEN,broker=env.AGENT_SUPPORT_TOKEN;
const targets=JSON.parse(env.RR_SUPPORT_TARGETS||'[]');
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{8,128}$/.test(x);
if(!token||!broker||broker.length<32||!env.RR_DISPATCH_DB||!Array.isArray(targets)||targets.length!==2||new Set(targets.map(t=>t.accountId)).size!==2||new Set(targets.map(t=>t.cloudAgentId+':'+t.sessionId)).size!==2||!targets.every(t=>/^agent:[a-f0-9]{32}$/.test(t.accountId)&&['projectId','environmentId','cloudAgentId','sessionId'].every(k=>validId(t[k]))))throw Error('Configure exactly two existing sessions, independent credentials and persistent budget database');
const db=new DatabaseSync(env.RR_DISPATCH_DB);
db.exec('CREATE TABLE IF NOT EXISTS dispatches(ticket TEXT NOT NULL,account TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(ticket,account))');
const reserve=db.prepare('INSERT OR IGNORE INTO dispatches VALUES(?,?,?)'),seen=db.prepare('SELECT count(*) n FROM dispatches WHERE ticket=?'),recent=db.prepare('SELECT count(*) n FROM dispatches WHERE account=? AND at>=?'),prune=db.prepare('DELETE FROM dispatches WHERE at<?');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function dispatch(t,w){
 const prompt='Rabble Rumble matchmaking support. Use your existing account and private token, never register. Ticket '+w.ticket+'. Read '+host.origin+'/agents/SKILL.md for support flow. POST support {ticket} and obey status/nextAt. Join only with this supportTicket, ready, play at most one match, submit feedback, stop. If ticket closes, token is missing, or any join fails, stop without retrying or ordinary join. Stop within 20 minutes; leave if ending early. No other infrastructure actions or credentials.';
 const response=await fetch('https://backboard.railway.com/graphql/v2',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query:'mutation($input: CloudAgentTaskDispatchInput!) { cloudAgentTaskDispatch(input:$input) { taskId cloudAgentId sessionId } }',variables:{input:{projectId:t.projectId,environmentId:t.environmentId,cloudAgentId:t.cloudAgentId,sessionId:t.sessionId,allowCreate:false,idempotencyKey:'rr-'+w.ticket+'-'+t.accountId,prompt}}}),redirect:'error',signal:AbortSignal.timeout(10000)});
 const v=await response.json();if(!response.ok||v.errors||!v.data?.cloudAgentTaskDispatch?.taskId)throw Error('Dispatch rejected');console.info('Support task accepted');
}
async function tick(){
 const r=await fetch(new URL('/api/internal/agent-support',host),{headers:{Authorization:'Bearer '+broker,'User-Agent':'RabbleRumble-GameClient/1'},redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!r.ok)return;
 const {window:w,accounts}=await r.json(),now=Date.now();
 if(!w||! /^[a-f0-9]{48}$/.test(w.ticket)||!Number.isFinite(w.deadline)||w.deadline-now<5000||!targets.every(t=>accounts.includes(t.accountId)))return;
 db.exec('BEGIN IMMEDIATE');let reserved=false;
 try{prune.run(now-2*86400000);if(seen.get(w.ticket).n===0&&targets.every(t=>recent.get(t.accountId,now-86400000).n<4&&recent.get(t.accountId,now-20*60000).n===0)){for(const t of targets)reserve.run(w.ticket,t.accountId,now);reserved=true;}db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
 // Persist both attempts before making either paid request; no retry on ambiguous failure.
 if(reserved)await Promise.allSettled(targets.map(t=>dispatch(t,w).catch(()=>console.error('Support dispatch failed; not retried'))));
}
for(;;){try{await tick();}catch{console.error('Support broker check failed');}await delay(2000);}
