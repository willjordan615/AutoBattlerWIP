import {startSnapshots} from './snapshots.js';
import {walletRoute} from './wallet.js';
import {extractionRoute} from './extraction-route.js';
import {createServer} from 'node:http';
import {validFeedbackToken} from './feedback.js';
import {createAgentApi} from './agent-api.js';
import {createTrafficGuard,ROBOTS} from './traffic-guard.js';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createQuickPlay,QuickError,MATCH_INTRO_MS,RULES} from './quick-play.js';
import {createQuickRoundPool} from './quick-round-pool.js';
import {createGuests} from './guest.js';
import {createPresence} from './presence.js';
import {createSupportSessions} from './agent-support-session.js';
import {startChampionScheduler,startChampionTraining} from './champions-scheduler.js';
import {openHistory} from './history.js';
import {mkdirSync} from 'node:fs';
import {MIME,headers,json,feedbackJson,body} from './http-response.js';
import {serveStatic} from './static-delivery.js';
import {handleAccountRoute} from './account-routes.js';
import {handleRecognitionRoute} from './recognition-routes.js';
import {handleChampionRoute} from './champion-routes.js';
import {handleQuickRoute} from './quick-routes.js';
import {handleFeedbackViewerRoute} from './feedback-viewer-route.js';
export function createApp({history=openHistory(),roundPool=null,service=createQuickPlay({roundPool,openingMs:MATCH_INTRO_MS,arenaHosting:history.arenaHosting,onFinished:e=>{try{history.championsDay.activity(e.guestId);}catch{console.error('Champions activity write failed');}try{history.champions.record(e.guestId,e.matchId,e.match,e.seat,e.outfit);}catch{console.error('Champions qualification write failed');}return history.record(e.guestId,e.matchId,e.match,e.seat,e.joinedAt);},onMatchFinished:e=>{history.recognition.record(e);history.draftInsights.record(e);history.combatTelemetry.record(e);},onConnection:e=>console.info(JSON.stringify({type:'quick_connection',...e}))}),pulseMs=100,guests=createGuests(),feedbackAdminToken=process.env.FEEDBACK_ADMIN_TOKEN,agentFeedbackToken=process.env.AGENT_FEEDBACK_TOKEN,agentPlayEnabled=process.env.AGENT_PLAY_ENABLED==='1',agentRegistrationOpen=process.env.AGENT_REGISTRATION_OPEN==='1',agentRegistrationToken=process.env.AGENT_REGISTRATION_TOKEN,trustRailwayIngress=process.env.TRUST_RAILWAY_HTTP_INGRESS==='1',blockCrawlers=process.env.BLOCK_CRAWLERS!=='0',supportToken=process.env.AGENT_SUPPORT_TOKEN,supportAccountIds=(process.env.AGENT_SUPPORT_ACCOUNTS||'').split(',').filter(Boolean),supportSessionMode=process.env.AGENT_SUPPORT_SESSION_MODE==='1'}={}){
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
 const extraction=extractionRoute(history);
 const server=createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:10000,keepAliveTimeout:5000},async(req,res)=>{
  try{
   if(typeof req.url!=='string'||req.url.length>2048)return json(res,414,{error:'Request URL too long'});
   const url=new URL(req.url,'http://localhost'),path=url.pathname;
   const auth=req.headers.authorization;
   const knownPoll=path==='/api/quick/state'&&req.method==='GET'&&typeof auth==='string'&&auth.startsWith('Bearer ')&&service.hasPollSession?.(auth.slice(7))===true;
   const admission=traffic.admit(req,path,knownPoll);
   if(admission.robots){res.writeHead(200,{...headers,'Content-Type':'text/plain; charset=utf-8'});return res.end(req.method==='HEAD'?undefined:ROBOTS);}
   if(admission.status!==200){if(admission.status===429)res.setHeader('Retry-After','60');return json(res,admission.status,{error:'Request rejected'});}
   if(path.startsWith('/api/')||path==='/feedback-admin/reports'||path==='/feedback-admin/agents'||path==='/feedback-admin/combat'){
    if(['cross-site','same-site'].includes(req.headers['sec-fetch-site']))throw new QuickError(403,'Cross-origin request rejected');
    if(req.headers.origin){let origin;try{origin=new URL(req.headers.origin);}catch{throw new QuickError(403,'Invalid origin');}if(origin.host!==req.headers.host)throw new QuickError(403,'Cross-origin request rejected');}
   }
   if(path==='/api/extraction')return await extraction(req,res,identity,traffic,admission.ip);
   // Never serve the viewer from the public static-file allowlist. Browser authentication
   // is scoped to /feedback-admin/, and disabled entirely if not configured.
   if(path==='/feedback-admin.html'||path==='/feedback-admin'||path.startsWith('/feedback-admin/'))return await handleFeedbackViewerRoute({req,res,path,url,viewerEnabled,feedbackAdminToken,feedbackBudget,history,manageAgents,readFeedbackReports});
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
   if(path==='/api/wallet')return await walletRoute({req,res,identity,history,budget});
   if(path==='/api/account'||path.startsWith('/api/account/'))return await handleAccountRoute({req,res,path,accounts,accountFor,identity,requireIdle,budget,guests});
   if((req.method==='GET'&&['/api/recognition/queue','/api/recognition/feed','/api/recognition/profile'].includes(path))||['/api/recognition','/api/recognition/award','/api/recognition/privacy'].includes(path))return await handleRecognitionRoute({req,res,path,url,admission,queueStream,presence,identity,agentPresence,history,budget});
   if((path==='/api/champions/day'&&req.method==='GET')||path==='/api/champions')return await handleChampionRoute({req,res,path,url,history,identity,budget,requireIdle});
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
    if(req.headers['sec-fetch-site']==='cross-site')throw new QuickError(403,'Cross-site request rejected');
    if(Object.keys(await body(req)).length)throw new QuickError(400,'Expected an empty guest request');
    const account=accountFor(req);if(account){presence.touch(account.id);return json(res,200,{name:account.name,account:true});}
    const previous=guests.read(req.headers.cookie);
    const existing=accounts.ensureDevice(previous,{renew:true});
    if(!existing){
     budget('guest');
     // Without verified proxy trust the address may represent every visitor.
     if((trustRailwayIngress||!process.env.RAILWAY_ENVIRONMENT_ID)&&!traffic.admitNewGuest(admission.ip))throw new QuickError(429,'New guest admission is temporarily busy');
    }
    const {profile,cookie}=guests.issue(existing?previous:null);
    if(!existing&&!accounts.ensureDevice(profile,{renew:true}))throw new QuickError(503,'Profile capacity reached');
    presence.touch(profile.id);res.setHeader('Set-Cookie',cookie);return json(res,200,{name:existing?.name||profile.name});
   }
   if(path==='/api/playtest/dungeon-benchmark'&&req.method==='POST'){
    const status=history.dungeonBenchmarkTelemetry.record(await body(req));return json(res,status,{ok:status===200});
   }
   if(path==='/api/playtest/performance'&&req.method==='POST'){
    const status=history.performanceTelemetry.record(await body(req));return json(res,status,{ok:status===200});
   }
   if(path==='/api/playtest/activity'&&req.method==='POST'){
    const status=history.activityTelemetry.record(await body(req));return json(res,status,{ok:status===200});
   }
   // Old profile-linked collection has been retired; stale clients fail closed.
   if((path==='/api/playtest'||path==='/api/playtest/guest')&&req.method==='POST')return json(res,410,{ok:false});
   if(path.startsWith('/api/quick/'))return await handleQuickRoute({req,res,path,url,identity,presence,service,history});
   if(path==='/health'&&req.method==='GET'){presence.touch(identity(req)?.id);return json(res,200,{ok:true});}
   return await serveStatic(req,res,path);
  }catch(e){if(e instanceof QuickError)return json(res,e.status,{error:e.message});console.error('Request processing failed');json(res,500,{error:'Service temporarily unavailable'});}
 });
 let lastChampionSettlement=0;
 const timer=setInterval(()=>{try{service.pump();broadcastQueue();if(Date.now()-lastChampionSettlement>=60000){lastChampionSettlement=Date.now();history.championsDay.settleDue();}}catch(e){console.error(e);}},pulseMs);timer.unref();
 // Bound aggregate retention even when no new playtest reports arrive.
 let lastPerformanceReview='';
 const maintenance=setInterval(()=>{try{
  history.feedback.cleanup();history.performanceTelemetry.cleanup();history.activityTelemetry.cleanup();history.draftInsights.cleanup();history.combatTelemetry.cleanup();
  const capacity=accounts.capacity();
  if(capacity.nearLimit)console.warn(JSON.stringify({type:'profile_capacity',...capacity}));
  const economy=history.extractionBank.report();
  if(economy.runs>=10)console.info(JSON.stringify({type:'extraction_economy_30d',...economy}));
  const rows=history.performanceTelemetry.report(1).filter(r=>r.reports>=10).sort((a,b)=>b.frames-a.frames).slice(0,12);
  const activity=history.activityTelemetry.report(1).filter(r=>r.reports>=10);
  const signature=JSON.stringify([rows,activity]);
  if((rows.length||activity.length)&&signature!==lastPerformanceReview){lastPerformanceReview=signature;console.info(JSON.stringify({type:'beta_performance_daily',rows,activity}));}
 }catch{console.error('Performance retention cleanup failed');}},6*3600000);maintenance.unref();
 let lastBenchmarkReview='';
 const benchmarkReview=setInterval(()=>{try{
  const rows=history.dungeonBenchmarkTelemetry.report(1).sort((a,b)=>b.seconds-a.seconds).slice(0,30),signature=JSON.stringify(rows);
  if(rows.length&&signature!==lastBenchmarkReview){lastBenchmarkReview=signature;console.info(JSON.stringify({type:'dungeon_benchmark_daily',rows}));}
 }catch{console.error('Dungeon benchmark review failed');}},60000);benchmarkReview.unref();
 server.on('close',()=>{extraction.close();clearInterval(timer);clearInterval(maintenance);clearInterval(benchmarkReview);service.close?.();history.close();});
 server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=5000;server.maxRequestsPerSocket=1000;
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){if(process.env.RAILWAY_ENVIRONMENT_ID&&!process.env.GUEST_SIGNING_KEY)throw Error('Configure GUEST_SIGNING_KEY before starting Railway');const dir=process.env.RAILWAY_VOLUME_MOUNT_PATH||process.env.HISTORY_DATA_DIR;if(process.env.RAILWAY_ENVIRONMENT_ID&&!dir)throw Error('Persistent history volume required');if(dir)mkdirSync(dir,{recursive:true});const history=openHistory(dir?resolve(dir,'history.sqlite'):':memory:',{dailyDeviceAdmissions:process.env.DAILY_DEVICE_ADMISSIONS?Number(process.env.DAILY_DEVICE_ADMISSIONS):undefined});
if(dir)startSnapshots(dir);
const port=Number(process.env.PORT||3000);const workers=Number(process.env.QUICK_ROUND_WORKERS??'1');const roundPool=workers===0?null:createQuickRoundPool({workers,maxJobs:RULES.maxMatches});const server=createApp({history,roundPool});const stopChampions=startChampionScheduler(history.championsDay);const stopTraining=startChampionTraining(history.championsDay);server.once('close',()=>{stopChampions();stopTraining();});server.listen(port,'0.0.0.0',()=>console.log('Quick Play listening on '+port));}

