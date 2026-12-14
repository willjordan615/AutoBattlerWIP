import {CHAMPION_LANES} from '../src/champions-match.js';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {validFeedbackToken,validFeedbackBasic} from './feedback.js';
import {createAgentApi} from './agent-api.js';
import {createTrafficGuard,ROBOTS} from './traffic-guard.js';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {createQuickPlay,QuickError,MATCH_INTRO_MS} from './quick-play.js';
import {createGuests} from './guest.js';
import {createPresence} from './presence.js';
import {createSupportSessions} from './agent-support-session.js';
import {startChampionScheduler,startChampionTraining} from './champions-scheduler.js';
import {openHistory} from './history.js';
import {mkdirSync} from 'node:fs';
const gzipAsync=promisify(gzip);
const root=fileURLToPath(new URL('../',import.meta.url));
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.json':'application/json; charset=utf-8','.ogg':'audio/ogg','.wav':'audio/wav'};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
function json(res,status,value){res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));}
// Developer report retrieval is JSON, never HTML. Escape HTML-significant characters
// on the wire as additional protection against accidental embedding in a page.
function feedbackJson(res,value){
 res.writeHead(200,{...headers,'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="feedback.json"'});
 res.end(JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
}
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new QuickError(415,'Expected JSON');
 let n=0,parts=[];
 for await(const chunk of req){n+=chunk.length;if(n>2048)throw new QuickError(413,'Request too large');parts.push(chunk);}
 try{const value=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value;}catch{throw new QuickError(400,'Invalid JSON');}
}
export function createApp({history=openHistory(),service=createQuickPlay({openingMs:MATCH_INTRO_MS,arenaHosting:history.arenaHosting,onFinished:e=>{try{history.championsDay.activity(e.guestId);}catch{console.error('Champions activity write failed');}try{history.champions.record(e.guestId,e.matchId,e.match,e.seat,e.outfit);}catch{console.error('Champions qualification write failed');}return history.record(e.guestId,e.matchId,e.match,e.seat,e.joinedAt);},onMatchFinished:e=>{history.recognition.record(e);history.draftInsights.record(e);history.combatTelemetry.record(e);},onConnection:e=>console.info(JSON.stringify({type:'quick_connection',...e}))}),pulseMs=100,guests=createGuests(),feedbackAdminToken=process.env.FEEDBACK_ADMIN_TOKEN,agentFeedbackToken=process.env.AGENT_FEEDBACK_TOKEN,agentPlayEnabled=process.env.AGENT_PLAY_ENABLED==='1',agentRegistrationOpen=process.env.AGENT_REGISTRATION_OPEN==='1',agentRegistrationToken=process.env.AGENT_REGISTRATION_TOKEN,trustRailwayIngress=process.env.TRUST_RAILWAY_HTTP_INGRESS==='1',blockCrawlers=process.env.BLOCK_CRAWLERS!=='0',supportToken=process.env.AGENT_SUPPORT_TOKEN,supportAccountIds=(process.env.AGENT_SUPPORT_ACCOUNTS||'').split(',').filter(Boolean),supportSessionMode=process.env.AGENT_SUPPORT_SESSION_MODE==='1'}={}){
 let limitStart=Date.now(),guestRequests=0,historyWrites=0,accountWrites=0;
 const accounts=history.accounts,presence=createPresence(),agentPresence=createPresence();
 const traffic=createTrafficGuard({trustRailway:trustRailwayIngress,blockCrawlers});
 const supportAccounts=new Set(supportAccountIds);
 const supportEnabled=typeof supportToken==='string'&&supportToken.length>=32&&![feedbackAdminToken,agentFeedbackToken,agentRegistrationToken].includes(supportToken)&&supportAccounts.size===2&&[...supportAccounts].every(id=>/^agent:[a-f0-9]{32}$/.test(id));
 const supportEligible=id=>supportAccounts.has(id)&&!history.agents.suspended()&&history.agents.list().some(a=>a.id===id&&!a.revoked)&&history.agents.canJoin(id);
 const supportSessions=supportEnabled&&supportSessionMode?createSupportSessions({service,canJoin:supportEligible}):null;
 const agentApi=createAgentApi({history,service,supportSessions,supportAccounts:supportEnabled?supportAccounts:new Set(),enabled:agentPlayEnabled,registrationOpen:agentRegistrationOpen,registrationToken:agentRegistrationToken&&agentRegistrationToken!==feedbackAdminToken&&agentRegistrationToken!==agentFeedbackToken?agentRegistrationToken:null,presence:agentPresence,feedbackQuota:()=>feedbackBudget('agent',10)});
 history.championsDay.setExternalAgentsEnabled(agentPlayEnabled);
 let feedbackWindow=0,feedbackCounts={human:0,agent:0,admin:0,auth:0};
 const feedbackCredentialsDistinct=!agentFeedbackToken||!feedbackAdminToken||agentFeedbackToken!==feedbackAdminToken;
 const viewerEnabled=feedbackCredentialsDistinct&&typeof feedbackAdminToken==='string'&&feedbackAdminToken.length>=32&&feedbackAdminToken.length<=505;
 function feedbackBudget(source,max){const t=Date.now();if(t-feedbackWindow>=60000){feedbackWindow=t;feedbackCounts={human:0,agent:0,admin:0,auth:0};}if(++feedbackCounts[source]>max)throw new QuickError(429,'Feedback is busy. Try again shortly.');}
 async function manageAgents(req,res){
  feedbackBudget('admin',30);
  if(req.method==='GET')return json(res,200,{agents:history.agents.list(),activeSeats:service.activeAgentCount(),presence:agentPresence.count(),suspended:history.agents.suspended(),enabled:agentPlayEnabled});
  if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
  const v=await body(req);
  if(Object.keys(v).length!==1)throw new QuickError(400,'Invalid agent action');
  if(Object.hasOwn(v,'invite')){
   if(typeof v.invite!=='string'||!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(v.invite))throw new QuickError(400,'Use a 3–16 character agent name');
   if(!agentPlayEnabled||history.agents.suspended())throw new QuickError(409,'Agent play unavailable');
   const invite=history.agents.issueInvite(v.invite);if(!invite)throw new QuickError(409,'Invitation or account capacity reached');
   return json(res,201,invite);
  }
  if(typeof v.suspended==='boolean'){agentApi.suspend(v.suspended);return json(res,200,{ok:true,suspended:history.agents.suspended()});}
  if(typeof v.reclaim==='string'){if(!agentApi.reclaim(v.reclaim))throw new QuickError(409,'Agent cannot be reclaimed');return json(res,200,{ok:true});}
  if(!agentApi.revoke(v.revoke))throw new QuickError(404,'Agent unavailable');
  return json(res,200,{ok:true});
 }
 function readFeedbackReports(url,res){
     feedbackBudget('admin',30);
     const source=url.searchParams.get('source'),before=Number(url.searchParams.get('before')??Number.MAX_SAFE_INTEGER),limit=Number(url.searchParams.get('limit')??50);
     const rows=history.feedback.read({source,category:url.searchParams.get('category'),before,limit});
     if(!rows)throw new QuickError(400,'Invalid feedback query');
     return feedbackJson(res,{rows,nextBefore:rows.length===limit?rows.at(-1).id:null});
 }
 // Bounded SSE fanout reuses the existing server pulse. No client queue polling.
 const queueListeners=new Set();let lastQueueCount=service.counts().queued,lastQueuePing=Date.now();
 function writeQueueEvent(res,chunk){if(res.destroyed||res.writableEnded||res.writableLength>4096){res.destroy();queueListeners.delete(res);return;}res.write(chunk);}
 function broadcastQueue(){
  const count=service.counts().queued,t=Date.now(),changed=count!==lastQueueCount;
  if(changed){lastQueueCount=count;for(const res of queueListeners)writeQueueEvent(res,'data: '+JSON.stringify({queued:count})+'\n\n');}
  if(t-lastQueuePing>=25000){lastQueuePing=t;for(const res of queueListeners)writeQueueEvent(res,': keepalive\n\n');}
 }
 function queueStream(req,res,ip){
  // Compatibility snapshot for older clients during rolling deployment.
  if(!req.headers.accept?.includes('text/event-stream'))return json(res,200,{queued:service.counts().queued});
  if(queueListeners.size>=256)return json(res,503,{error:'News stream busy'});
  const release=traffic.openStream(ip);if(!release)return json(res,429,{error:'News stream busy'});
  res.once('close',release);res.once('error',release);
  res.writeHead(200,{...headers,'Content-Type':'text/event-stream; charset=utf-8','X-Accel-Buffering':'no','Connection':'keep-alive'});
  res.flushHeaders();queueListeners.add(res);
  res.on('close',()=>queueListeners.delete(res));res.on('error',()=>queueListeners.delete(res));
  writeQueueEvent(res,'retry: 10000\ndata: '+JSON.stringify({queued:service.counts().queued})+'\n\n');
 }
 const accountFor=req=>accounts.read(req.headers.cookie);
 const identity=req=>{
  const a=accountFor(req);
  if(a)return {...guests.describe(a.id),name:a.name,account:true};
  const guest=guests.read(req.headers.cookie),device=accounts.ensureDevice(guest);
  return device?{...guest,name:device.name,account:false}:null;
 };
 const requireIdle=id=>{if(id&&service.hasActiveGuest?.(id))throw new QuickError(409,'Finish or leave Quick Play before switching profiles.');};
 function budget(kind){const t=Date.now();if(t-limitStart>=60000){limitStart=t;guestRequests=historyWrites=accountWrites=0;}if(kind==='guest'?++guestRequests>120:kind==='account'?++accountWrites>60:++historyWrites>120)throw new QuickError(429,'Try again shortly');}
 const server=createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:10000,keepAliveTimeout:5000},async(req,res)=>{
  try{
   if(typeof req.url!=='string'||req.url.length>2048)return json(res,414,{error:'Request URL too long'});
   const url=new URL(req.url,'http://localhost'),path=url.pathname;
   const admission=traffic.admit(req,path);
   if(admission.robots){res.writeHead(200,{...headers,'Content-Type':'text/plain; charset=utf-8'});return res.end(req.method==='HEAD'?undefined:ROBOTS);}
   if(admission.status!==200){if(admission.status===429)res.setHeader('Retry-After','60');return json(res,admission.status,{error:'Request rejected'});}
   if(path.startsWith('/api/')||path==='/feedback-admin/reports'||path==='/feedback-admin/agents'||path==='/feedback-admin/combat'){
    if(['cross-site','same-site'].includes(req.headers['sec-fetch-site']))throw new QuickError(403,'Cross-origin request rejected');
    if(req.headers.origin){let origin;try{origin=new URL(req.headers.origin);}catch{throw new QuickError(403,'Invalid origin');}if(origin.host!==req.headers.host)throw new QuickError(403,'Cross-origin request rejected');}
   }
   // Never serve the viewer from the public static-file allowlist. Browser authentication
   // is scoped to /feedback-admin/, and disabled entirely if not configured.
   if(path==='/feedback-admin.html'||path==='/feedback-admin'||path.startsWith('/feedback-admin/')){
    if(!viewerEnabled)return json(res,404,{error:'Not found'});
    if(path==='/feedback-admin.html'||path==='/feedback-admin'){
     if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
     res.writeHead(302,{...headers,Location:'/feedback-admin/','X-Robots-Tag':'noindex, nofollow'});return res.end();
    }
    const files={'/feedback-admin/':'feedback-admin.html','/feedback-admin/viewer.js':'feedback-admin-client.js'};
    if(!Object.hasOwn(files,path)&&path!=='/feedback-admin/reports'&&path!=='/feedback-admin/agents'&&path!=='/feedback-admin/combat')return json(res,404,{error:'Not found'});
    if(!validFeedbackBasic(req.headers.authorization,feedbackAdminToken)){
     feedbackBudget('auth',60);
     res.writeHead(401,{...headers,'Content-Type':'text/plain; charset=utf-8','WWW-Authenticate':'Basic realm="Rabble Rumble feedback", charset="UTF-8"','X-Robots-Tag':'noindex, nofollow'});return res.end(req.method==='HEAD'?undefined:'Authentication required');
    }
    if(path==='/feedback-admin/combat'){
     if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
     feedbackBudget('admin',30);return json(res,200,history.combatTelemetry.report());
    }
    if(path==='/feedback-admin/agents'){
     // Basic credentials are ambient in browsers; require a non-simple same-origin write header.
     if(req.method==='POST'&&req.headers['x-rr-admin']!=='1')throw new QuickError(403,'Developer request header required');
     return await manageAgents(req,res);
    }
    if(path==='/feedback-admin/reports'){
     if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
     return readFeedbackReports(url,res);
    }
    if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
    const file=files[path],data=await readFile(new URL('./'+file,import.meta.url));
    res.writeHead(200,{...headers,'Content-Type':MIME[extname(file)],'X-Robots-Tag':'noindex, nofollow','Vary':'Authorization'});
    return res.end(req.method==='HEAD'?undefined:data);
   }
   if(path==='/api/internal/agent-support'||path==='/api/internal/agent-support/session'){
    if(!supportEnabled||!agentPlayEnabled||history.agents.suspended())return json(res,404,{error:'Not found'});
    if(!validFeedbackToken(req.headers.authorization,supportToken))return json(res,401,{error:'Unauthorized'});
    const isSession=path.endsWith('/session');
    if(isSession&&!supportSessions)return json(res,404,{error:'Not found'});
    if(isSession&&req.method==='POST'){
     const v=await body(req);
     if(Object.keys(v).length!==2||typeof v.ticket!=='string'||! /^[a-f0-9]{48}$/.test(v.ticket)||!Array.isArray(v.accounts)||!v.accounts.every(id=>typeof id==='string'&&supportAccounts.has(id)))return json(res,400,{error:'Invalid support session'});
     if(history.agents.suspended())return json(res,409,{error:'Support unavailable'});
     return json(res,200,{granted:supportSessions.grant(v.ticket,v.accounts)});
    }
    if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
    const window=service.supportWindow();
    const accounts=history.agents.list().filter(a=>supportEligible(a.id)&&!service.hasActiveGuest(a.id)).map(a=>a.id);
    const available=window?.joined===0&&service.activeAgentCount()===0&&(isSession?accounts.length>0&&!supportSessions.busy():!supportSessions&&accounts.length===2);
    return json(res,200,{window:available?window:null,accounts});
   }
   if(path.startsWith('/api/agent/v1/')){
    const action=path.slice('/api/agent/v1/'.length);
    const result=await agentApi.handle(action,req,body);
    return json(res,action==='register'?201:200,result);
   }
   if(path==='/api/admin/agents'){
    if(!feedbackCredentialsDistinct||!validFeedbackToken(req.headers.authorization,feedbackAdminToken))throw new QuickError(401,'Developer authorization required');
    return await manageAgents(req,res);
   }
   if(path==='/llms.txt'||path==='/agents'||path==='/agents/'||path==='/agents/SKILL.md'||path==='/agents/openapi.json'||path==='/agents/reference.mjs'){
    if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
    const docs={'/llms.txt':'llms.txt','/agents':'index.html','/agents/':'index.html','/agents/SKILL.md':'SKILL.md','/agents/openapi.json':'openapi.json','/agents/reference.mjs':'reference.mjs'};
    const file=docs[path],data=await readFile(new URL('../agents/'+file,import.meta.url));
    res.writeHead(200,{...headers,'Content-Type':file.endsWith('.html')?MIME['.html']:file.endsWith('.json')?MIME['.json']:'text/plain; charset=utf-8'});return res.end(req.method==='HEAD'?undefined:data);
   }
   if(path==='/api/feedback'||path==='/api/agents/feedback'||path==='/api/admin/feedback'){
    if(path==='/api/admin/feedback'){
     if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
     if(!feedbackCredentialsDistinct||!validFeedbackToken(req.headers.authorization,feedbackAdminToken))throw new QuickError(401,'Developer authorization required');
     return readFeedbackReports(url,res);
    }
    if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
    const source=path==='/api/agents/feedback'?'agent':'human';
    if(source==='agent'&&(!feedbackCredentialsDistinct||!validFeedbackToken(req.headers.authorization,agentFeedbackToken)))throw new QuickError(401,'Agent authorization required');
    feedbackBudget(source,source==='agent'?10:20);
    const v=await body(req);
    const report=history.feedback.submit(source,v);
    if(!report)throw new QuickError(400,'Choose a category and enter a short message (up to 1000 characters and 1500 UTF-8 bytes).');
    return json(res,201,{ok:true});
   }
   if(path==='/api/account'||path.startsWith('/api/account/')){
    if(path==='/api/account'&&req.method==='GET'){const a=accountFor(req);return json(res,200,{account:!!a,...(a?{name:a.name}:{})});}
    if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
    budget('account');const v=await body(req);
    // Authenticate after the asynchronous body read, immediately before writes.
    const account=accountFor(req),guest=identity(req);
    const exact=keys=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
    if(path==='/api/account/create'){
     if(!exact([]))throw new QuickError(400,'Expected an empty request');
     if(account)throw new QuickError(409,'Already signed in');
     if(!guest)throw new QuickError(401,'Guest profile required');
     requireIdle(guest.id);
     const result=accounts.create(guest);if(!result)throw new QuickError(503,'Account capacity reached');
     res.setHeader('Set-Cookie',[result.cookie,guests.clear()]);return json(res,201,{account:true,name:result.account.name,recoveryCode:result.code});
    }
    if(path==='/api/account/sign-in'){
     if(!exact(['code'])||typeof v.code!=='string')throw new QuickError(400,'Expected a recovery code');
     if(account)throw new QuickError(409,'Sign out first');
     requireIdle(guest?.id);
     const result=accounts.signIn(v.code);if(!result)throw new QuickError(401,'Invalid recovery code');
     res.setHeader('Set-Cookie',result.cookie);return json(res,200,{account:true,name:result.account.name});
    }
    if(path==='/api/account/rename'){
     if(!exact(['name'])||typeof v.name!=='string')throw new QuickError(400,'Expected a display name');
     if(!account)throw new QuickError(401,'Sign in first');
     requireIdle(account.id);
     const result=accounts.rename(account.id,v.name);
     if(result.status!==200)throw new QuickError(result.status,result.error);
     return json(res,200,{account:true,name:result.name});
    }
    if(path==='/api/account/sign-out'){
     if(!exact([]))throw new QuickError(400,'Expected an empty request');
     requireIdle(account?.id);res.setHeader('Set-Cookie',accounts.signOut(req.headers.cookie));return json(res,200,{account:false});
    }
    if(path==='/api/account/delete'){
     if(!exact(['code'])||typeof v.code!=='string')throw new QuickError(400,'Expected a recovery code');
     if(!account)throw new QuickError(401,'Sign in first');
     requireIdle(account.id);
     if(!accounts.deleteAccount(account.id,v.code))throw new QuickError(401,'Invalid recovery code');
     res.setHeader('Set-Cookie',accounts.signOut(req.headers.cookie));return json(res,200,{account:false});
    }
    return json(res,404,{error:'Unknown endpoint'});
   }
   // Public aggregate only: no identities, session references or queue deadline.
   if(path==='/api/recognition/queue'&&req.method==='GET')return queueStream(req,res,admission.ip);
   if(path==='/api/recognition/feed'&&req.method==='GET'){presence.touch(identity(req)?.id);return json(res,200,{highlights:history.recognition.feed(),population:presence.count(),agentPopulation:agentPresence.count(),tips:history.draftInsights.tips()});}
   if(path==='/api/recognition/profile'&&req.method==='GET'){
    const value=history.recognition.publicProfile(url.searchParams.get('handle'));
    return value?json(res,200,value):json(res,404,{error:'Profile private or unavailable'});
   }
   if(path==='/api/recognition'||path==='/api/recognition/award'||path==='/api/recognition/privacy'){
    const a=identity(req);
    if(!a)throw new QuickError(401,'Profile required');
    if(path==='/api/recognition'&&req.method==='GET')return json(res,200,history.recognition.read(a.id));
    if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
    budget('account');const v=await body(req);
    if(identity(req)?.id!==a.id)throw new QuickError(401,'Profile session changed');
    if(path==='/api/recognition/privacy'){
     if(Object.keys(v).length!==1||typeof v.private!=='boolean')throw new QuickError(400,'Invalid profile privacy');
     return json(res,200,history.recognition.setPrivate(a.id,v.private));
    }
    if(path==='/api/recognition'){
     if(Object.keys(v).length!==2||typeof v.enabled!=='boolean'||typeof v.publicHighlights!=='boolean')throw new QuickError(400,'Invalid recognition preference');
     return json(res,200,history.recognition.set(a.id,v));
    }
    if(Object.keys(v).length!==2||!Object.hasOwn(v,'kind')||!Object.hasOwn(v,'handle'))throw new QuickError(400,'Invalid commendation');
    const result=history.recognition.award(a.id,v);
    if(result.status!==200)throw new QuickError(result.status,result.error);
    return json(res,200,result.value);
   }
   if(path==='/api/champions/day'&&req.method==='GET'){
    const a=identity(req),raw=url.searchParams.get('lane'),lane=raw===null?null:Number(raw);
    if(lane!==null&&(!Number.isInteger(lane)||lane<0||lane>=CHAMPION_LANES))throw new QuickError(400,'Invalid arena lane');
    const watchRaw=url.searchParams.get('watch'),watch=watchRaw===null?null:Number(watchRaw);
    if(watch!==null&&(!/^\d{1,2}$/.test(watchRaw)||!Number.isInteger(watch)||watch<0||watch>=100))throw new QuickError(400,'Invalid champion seat');
    if(watch!==null&&lane!==null)throw new QuickError(400,'Choose a champion or arena');
    // Explicit development spectator mode: anonymous, fixed upstream, GET only.
    if(url.searchParams.get('live')==='1'&&process.env.RAILWAY_ENVIRONMENT_NAME==='staging'){
     const upstream=new URL('https://quick-play-production-4fff294f.up.railway.app/api/champions/day');
     if(lane!==null)upstream.searchParams.set('lane',String(lane));if(watch!==null)upstream.searchParams.set('watch',String(watch));
     try{const response=await fetch(upstream,{method:'GET',redirect:'error',signal:AbortSignal.timeout(7000),headers:{Accept:'application/json'}});
      if(!response.ok)throw Error('upstream');const value=await response.json();return json(res,200,value);
     }catch{throw new QuickError(503,'Live spectator feed unavailable');}
    }
    return json(res,200,history.championsDay.view(a?.id,lane,watch));
   }
   if(path==='/api/champions'){
    const a=identity(req);if(!a)throw new QuickError(401,'Profile required');
    if(req.method==='GET')return json(res,200,{...history.champions.read(a.id),nomination:history.championsDay.nomination(a.id),lastEvent:history.championsDay.latestCompleted(a.id),rewards:history.championsDay.rewards(a.id)});
    if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
    budget('account');const v=await body(req);
    if(identity(req)?.id!==a.id)throw new QuickError(401,'Profile session changed');
    requireIdle(a.id);
    const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
    if(Object.keys(v).length===5&&validId(v.entryId)&&typeof v.eventId==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.eventId)&&typeof v.module==='string'&&Number.isInteger(v.slot)&&Number.isInteger(v.passiveSlot)){
     if(!history.championsDay.claim(a.id,v.eventId,v.entryId,v.module,v.slot,v.passiveSlot))throw new QuickError(409,'Reward or module unavailable; reopen the stable.');
    }else if(Object.keys(v).length===1&&Object.hasOwn(v,'nominate')&&(v.nominate===null||validId(v.nominate))){
     if(!history.championsDay.nominate(a.id,v.nominate))throw new QuickError(404,'Eligible squad unavailable');
    }else if(Object.keys(v).length===1&&validId(v.retire)){
     if(!history.champions.discard(a.id,v.retire))throw new QuickError(404,'Eligible squad unavailable');
    }else if(Object.keys(v).length===2&&validId(v.candidate)&&(v.replace===null||validId(v.replace))){
     const result=history.champions.accept(a.id,v.candidate,v.replace);
     if(result!==200)throw new QuickError(result,result===409?'Stable full; choose a squad to replace.':'Squad unavailable; reopen the stable.');
    }else throw new QuickError(400,'Invalid stable action');
    return json(res,200,{...history.champions.read(a.id),nomination:history.championsDay.nomination(a.id),lastEvent:history.championsDay.latestCompleted(a.id),rewards:history.championsDay.rewards(a.id)});
   }
   if(path==='/api/history'){
    const guest=identity(req);if(!guest)throw new QuickError(401,'Guest profile required');
    if(req.method==='GET')return json(res,200,history.read(guest.id));
    if(req.method==='POST'){
     budget('history');const v=await body(req);if(Object.keys(v).length!==1||typeof v.enabled!=='boolean')throw new QuickError(400,'Expected a history preference');
     if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');
     const result=history.set(guest.id,v.enabled);if(!result)throw new QuickError(503,'History capacity reached');return json(res,200,result);
    }return json(res,405,{error:'Method not allowed'});
   }
   if(path==='/api/guest'&&req.method==='POST'){
    budget('guest');
    if(req.headers['sec-fetch-site']==='cross-site')throw new QuickError(403,'Cross-site request rejected');
    await body(req);
    const account=accountFor(req);if(account){presence.touch(account.id);return json(res,200,{name:account.name,account:true});}
    const previous=guests.read(req.headers.cookie);
    const existing=accounts.ensureDevice(previous,{renew:true});
    const {profile,cookie}=guests.issue(existing?previous:null);
    if(!existing&&!accounts.ensureDevice(profile,{renew:true}))throw new QuickError(503,'Profile capacity reached');
    presence.touch(profile.id);res.setHeader('Set-Cookie',cookie);return json(res,200,{name:existing?.name||profile.name});
   }
   if(path==='/api/playtest/performance'&&req.method==='POST'){
    const status=history.performanceTelemetry.record(await body(req));return json(res,status,{ok:status===200});
   }
   if(path==='/api/playtest/activity'&&req.method==='POST'){
    const status=history.activityTelemetry.record(await body(req));return json(res,status,{ok:status===200});
   }
   // Old profile-linked collection has been retired; stale clients fail closed.
   if((path==='/api/playtest'||path==='/api/playtest/guest')&&req.method==='POST')return json(res,410,{ok:false});
   if(path.startsWith('/api/quick/')){
    if(req.headers['sec-fetch-site']==='cross-site')throw new QuickError(403,'Cross-site request rejected');
    const guest=identity(req);
    if(!guest)throw new QuickError(401,'Guest profile required. Reload the game and allow first-party cookies.');
    presence.touch(guest.id);
    const auth=req.headers.authorization||'',id=auth.startsWith('Bearer ')?auth.slice(7):'';
    if(path==='/api/quick/join'&&req.method==='POST'){const v=await body(req);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');if(v.shareDraftStats!==undefined&&typeof v.shareDraftStats!=='boolean')throw new QuickError(400,'Invalid draft statistics preference');return json(res,200,service.join(v.type,guest,v.outfit??null,v.shareDraftStats===true,v.arena??null));}
    if(path==='/api/quick/combat-logs'&&req.method==='GET')return json(res,200,service.combatLogList(guest.id));
    if(path==='/api/quick/combat-log'&&req.method==='GET'){const m=url.searchParams.get('matchId'),r=Number(url.searchParams.get('round'));if(!m||m.length>128||!Number.isInteger(r)||r<1||r>128)throw new QuickError(400,'Invalid round reference');const v=service.combatLogRead(guest.id,m,r);if(!v)throw new QuickError(404,'Round log unavailable or expired');return json(res,200,v);}
    if(path==='/api/quick/recover'&&req.method==='GET')return json(res,200,service.recover(guest.id));
    if(path==='/api/quick/connection'&&req.method==='POST'){const v=await body(req);return json(res,200,service.connection(id,v,guest.id));}
    if(path==='/api/quick/state'&&req.method==='GET')return json(res,200,service.get(id,url.searchParams.has('revision')?Number(url.searchParams.get('revision')):undefined,guest.id));
    if(path==='/api/quick/profiles'&&req.method==='GET')return json(res,200,service.profiles(id,guest.id,accountId=>history.recognition.publicProfileHandle(accountId)));
    if(path==='/api/quick/ready'&&req.method==='POST'){const v=await body(req);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');return json(res,200,service.ready(id,v,guest.id));}
    if(path==='/api/quick/stage'&&req.method==='POST'){const v=await body(req);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');return json(res,200,service.stage(id,v,guest.id));}
    if(path==='/api/quick/pick'&&req.method==='POST'){const v=await body(req);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');return json(res,200,service.pick(id,v,guest.id));}
    if(path==='/api/quick/leave'&&req.method==='POST')return json(res,200,service.leave(id,guest.id));
    return json(res,404,{error:'Unknown endpoint'});
   }
   if(path==='/health'&&req.method==='GET'){presence.touch(identity(req)?.id);return json(res,200,{ok:true});}
   if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Method not allowed'});
   const p=decodeURIComponent(path==='/'?'/index.html':path);
   if(!/^\/(?:index\.html|arena-review\.html|dungeon-lab\.html|armory\.html|glossary\.html|glossary\.css|codex-carousel\.css|style\.css|presentation\.css|game-shell\.css|interface-polish\.css|armory-layout\.css|assets\/art\/(?:(?:keep|grain|arena-surround|bruiser|rogue|ranged|armory-body-(?:withered|skeletal|furry|spectral|construct))\.svg|(?:miniature-frames|courtyard-spike|armory-(?:base|head|armor|outer))\.webp|(?:miniature-fabric|armory-(?:head|armor|outer)-mask|armory-face-(?:hair|eyes|mouth|beard|crew))\.png)|assets\/art\/champions-medals\/(?:gold|silver|bronze|participant)\.webp|assets\/art\/loader\/(?:title|empty|full|fill|fill-left|fill-middle|fill-right)\.webp|assets\/art\/(?:glassmire|arena-skins\/[a-z0-9-]+)\/(?:[a-z0-9-]+\.webp|manifest\.json)|build\.json|src\/[a-zA-Z0-9_/-]+\.js|assets\/audio\/(?:(?:hazard|guard|click|confirm|start|finish)\.wav|(?:heavy|light|pluck|miss|impact|utility|music)\.ogg))$/.test(p))return json(res,404,{error:'Not found'});
   const file=resolve(root,'.'+p);if(!file.startsWith(root.endsWith(sep)?root:root+sep))return json(res,404,{error:'Not found'});
   let data;try{data=await readFile(file);}catch{return json(res,404,{error:'Not found'});}
   const ext=extname(file),compressible=['.js','.css','.svg','.html','.json'].includes(ext);
   const acceptsGzip=String(req.headers['accept-encoding']||'').split(',').some(part=>/^\s*gzip\s*(?:;\s*q=(?:1(?:\.0*)?|0\.[0-9]*[1-9][0-9]*))?\s*$/i.test(part));
   const compressed=compressible&&data.length>=1024&&acceptsGzip;
   const etag='"'+createHash('sha256').update(data).digest('hex')+(compressed?'-gzip':'')+'"';
   const staticHeaders={...headers,'Cache-Control':'no-cache','Content-Type':MIME[ext],ETag:etag};
   if(compressible)staticHeaders.Vary='Accept-Encoding';
   if(compressed)staticHeaders['Content-Encoding']='gzip';
   if(String(req.headers['if-none-match']||'').split(',').some(tag=>tag.trim().replace(/^W\//,'')===etag||tag.trim()==='*')){res.writeHead(304,staticHeaders);return res.end();}
   if(compressed)data=await gzipAsync(data);
   res.writeHead(200,{...staticHeaders,'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);
  }catch(e){if(e instanceof QuickError)return json(res,e.status,{error:e.message});console.error('Request processing failed');json(res,500,{error:'Service temporarily unavailable'});}
 });
 let lastChampionSettlement=0;
 const timer=setInterval(()=>{try{service.pump();broadcastQueue();if(Date.now()-lastChampionSettlement>=60000){lastChampionSettlement=Date.now();history.championsDay.settleDue();}}catch(e){console.error(e);}},pulseMs);timer.unref();
 // Bound aggregate retention even when no new playtest reports arrive.
 let lastPerformanceReview='';
 const maintenance=setInterval(()=>{try{
  history.feedback.cleanup();history.performanceTelemetry.cleanup();history.activityTelemetry.cleanup();history.draftInsights.cleanup();history.combatTelemetry.cleanup();
  const rows=history.performanceTelemetry.report(1).filter(r=>r.reports>=10).sort((a,b)=>b.frames-a.frames).slice(0,12);
  const activity=history.activityTelemetry.report(1).filter(r=>r.reports>=10);
  const signature=JSON.stringify([rows,activity]);
  if((rows.length||activity.length)&&signature!==lastPerformanceReview){lastPerformanceReview=signature;console.info(JSON.stringify({type:'beta_performance_daily',rows,activity}));}
 }catch{console.error('Performance retention cleanup failed');}},6*3600000);maintenance.unref();
 server.on('close',()=>{clearInterval(timer);clearInterval(maintenance);history.close();});
 server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=5000;server.maxRequestsPerSocket=1000;
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){if(process.env.RAILWAY_ENVIRONMENT_ID&&!process.env.GUEST_SIGNING_KEY)throw Error('Configure GUEST_SIGNING_KEY before starting Railway');const dir=process.env.RAILWAY_VOLUME_MOUNT_PATH||process.env.HISTORY_DATA_DIR;if(process.env.RAILWAY_ENVIRONMENT_ID&&!dir)throw Error('Persistent history volume required');if(dir)mkdirSync(dir,{recursive:true});const history=openHistory(dir?resolve(dir,'history.sqlite'):':memory:');const port=Number(process.env.PORT||3000);const server=createApp({history});const stopChampions=startChampionScheduler(history.championsDay);const stopTraining=startChampionTraining(history.championsDay);server.once('close',()=>{stopChampions();stopTraining();});server.listen(port,'0.0.0.0',()=>console.log('Quick Play listening on '+port));}
