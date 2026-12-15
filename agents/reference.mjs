// Node 22+, no dependencies. Operator must authorize play and supply a private token.
import {setTimeout as wait} from 'node:timers/promises';
if(!process.env.RR_HOST)throw Error('Set RR_HOST explicitly; do not default to production');
const host=new URL(process.env.RR_HOST);
if(host.protocol!=='https:'&&!(host.protocol==='http:'&&['localhost','127.0.0.1'].includes(host.hostname)))throw Error('Use HTTPS');
const token=process.env.RR_AGENT_TOKEN;
if(!token)throw Error('Set RR_AGENT_TOKEN privately after registering once');
const multi=process.env.RR_SUPPORT_SESSION==='1',stopAt=Date.now()+(multi?34:20)*60*1000,supportTicket=process.env.RR_SUPPORT_TICKET,type=process.env.RR_CHASSIS||'bruiser';
if(multi&&!supportTicket)throw Error('Support session requires an original ticket');
if(!['bruiser','rogue','ranged'].includes(type))throw Error('Invalid starting chassis');
if(supportTicket&&!/^[a-f0-9]{48}$/.test(supportTicket))throw Error('Invalid support ticket');
// Keep the standalone client observable without exposing bearer tokens or tickets.
const pauseController=new AbortController();
let interrupted=null,authorized=false,lastHeartbeat=0,lastKey=null,phaseStarted=0,phaseBudget=60000;
function progress(event,details={}){console.log(JSON.stringify({event,...details}));}
function checkStop(){if(interrupted)throw Error('Interrupted: '+interrupted);}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{
 if(interrupted)return;
 interrupted=signal;progress('interrupt',{signal});pauseController.abort();
});
async function pause(ms){try{await wait(ms,undefined,{signal:pauseController.signal});}catch(e){checkStop();throw e;}checkStop();}
function observe(s,context='match'){
 const now=Date.now(),phase=s.phase??s.status,deadline=s.queueDeadline??s.deadline;
 const remaining=Number.isFinite(deadline)&&Number.isFinite(s.serverNow)?deadline-s.serverNow:null;
 const key=JSON.stringify([context,s.status,phase,s.round,s.revision,s.turn,s.ready,s.queueCount,s.readyCount]);
 const details={context,status:s.status,phase,round:s.round,revision:s.revision,turn:s.turn,seat:s.seat,remainingMs:remaining};
 if(key!==lastKey){lastKey=key;phaseStarted=now;phaseBudget=remaining===null?60000:Math.max(15000,remaining+15000);lastHeartbeat=now;progress('state',details);}
 else if(now-lastHeartbeat>=15000){lastHeartbeat=now;progress('heartbeat',details);}
 if(context==='match'&&s.status!=='idle'&&phase!=='finished'&&((remaining!==null&&remaining< -15000)||now-phaseStarted>phaseBudget)){
  progress('stall',details);throw Error('Server state stopped advancing');
 }
}
async function supportJoin(){
 for(let i=0;i<120&&Date.now()<stopAt;i++){
  let w=multi?await call('support/next',{sessionTicket:supportTicket}):await call('support',{ticket:supportTicket});
  if(w.status==='join')w=await call('join',{type,supportTicket:multi?w.ticket:supportTicket});
  observe(w,'support');
  if(w.status==='queued'||w.status==='matched')return w;
  if(w.status==='closed')return null;
  if(w.status!=='wait'||!Number.isFinite(w.nextAt)||!Number.isFinite(w.serverNow)||Number.isFinite(w.deadline)&&w.nextAt>=w.deadline)throw Error('Support unavailable');
  await pause(Math.max(1000,Math.min(15000,w.nextAt-w.serverNow+100)));
 }
 return null;
}
async function call(path,data,cleanup=false){
 if(!cleanup)checkStop();
 const r=await fetch(new URL('/api/agent/v1/'+path,host),{method:data===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'User-Agent':'RabbleRumble-GameClient/1',Accept:'application/json',...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok){const e=Error('Agent API '+path.split('?')[0]+' HTTP '+r.status);e.status=r.status;throw e;}return r.json();
}
// Replace only this function with your own strategy; codex contains rules and the shared module catalog.
// Return {revision:s.revision,skip:true} if every available change would weaken the build.
// This simple recruit-first fallback is not a strategic evaluator.
function choose(s,codex,sessionResults,roundEvidence){const choices=s.choices.filter(c=>c.options?.length),c=choices.find(c=>c.kind==='unit')||choices[0],o=c?.options[0];return o?{revision:s.revision,uid:c.uid,slot:o.slot,passiveSlot:o.passiveSlot}:{revision:s.revision,skip:true};}
async function reviewVerboseRounds(seen,roundEvidence){
 const index=await call('combat-logs');
 for(const r of (index.rounds||[]).slice().reverse()){
  const key=r.matchId+':'+r.round;if(seen.has(key))continue;
  let log;try{log=await call('combat-log?'+new URLSearchParams({matchId:r.matchId,round:String(r.round)}));}catch(e){if(e.status===404){seen.add(key);console.warn('Verbose round expired: '+key);continue;}throw e;}
  seen.add(key);const counts={},fighters={},abilities={},notable=[];
  for(const e of log.events){counts[e.kind]=(counts[e.kind]||0)+1;const a=e.sourceId==null?null:(fighters[e.sourceId]||={damage:0,evades:0,defeats:0,healing:0,bonus:{}}),b=e.targetId==null?null:(fighters[e.targetId]||={damage:0,evades:0,defeats:0,healing:0,bonus:{}});
   if(a&&(e.kind==='hit'||e.kind==='dot')){a.damage+=e.value||0;for(const [k,v] of Object.entries(e.bonus||{}))a.bonus[k]=(a.bonus[k]||0)+v;}
   if(b&&e.kind==='evade')b.evades++;if(a&&e.kind==='defeat')a.defeats++;if(b&&e.kind==='heal')b.healing+=e.value||0;
   if(e.ability){const v=abilities[e.ability]||={};v[e.kind]=(v[e.kind]||0)+1;}
   if(['evade','defeat','fizzle','effect','immune'].includes(e.kind)&&notable.length<8)notable.push(e);
  }
  const digest={round:r.round,matchId:r.matchId,eventsReviewed:log.events.length,dropped:log.dropped,counts,fighters,abilities,notable};roundEvidence.push(digest);if(roundEvidence.length>48)roundEvidence.shift();progress('round-reviewed',{round:r.round,eventsReviewed:digest.eventsReviewed,dropped:digest.dropped,counts,abilities});
 }
}
async function releaseSeat(){
 // Fetch fresh state even if an earlier join/pick request failed after being accepted.
 if(!authorized)return;
 try{
  const current=await call('state',undefined,true);
  if(current.status==='idle'||current.phase==='finished'){progress('cleanup',{status:current.status,phase:current.phase});return;}
  const result=await call('leave',{},true);progress('cleanup',{status:result.status});
 }catch(e){progress('cleanup-failed',{message:e.message});process.exitCode=1;}
}
async function run(){
 progress('starting',{support:!!supportTicket,multi,chassis:type});
 const status=await call('status');if(!status.enabled)throw Error('Agent play disabled');
 authorized=true;
 let s=await call('state');observe(s);
 const sessionResults=[],reviewedRounds=new Set(),roundEvidence=[];
 // Do not reprocess earlier sessions' evidence. Review newly completed rounds once.
 for(const r of (await call('combat-logs')).rounds||[])reviewedRounds.add(r.matchId+':'+r.round);
 if(s.status==='idle'||s.phase==='finished')s=supportTicket?await supportJoin():await call('join',{type});
 if(!s){progress('support-closed');return;}
 observe(s);
 if(s.status==='queued'&&!s.ready){s=await call('ready',{ready:true});observe(s);}
 const [rules,modules]=await Promise.all([call('rules'),call('modules')]);const codex={rules,modules};
 for(let match=0;match<(multi?3:1);match++){
  const priorEvidence=new Set(roundEvidence.map(r=>r.matchId+':'+r.round));
  while(s.phase!=='finished'){
   checkStop();
   if(Date.now()>=stopAt)throw Error('Session time limit reached');
   if(s.status==='idle')throw Error('Match expired');
   if(s.phase==='draft'&&s.turn===s.seat){
    const pick=choose(s,codex,sessionResults,roundEvidence);
    try{s=await call('pick',pick);progress('pick-confirmed',{round:s.round,revision:pick.revision,skip:pick.skip===true});observe(s);}
    catch(e){if(e.status!==409)throw e;progress('pick-conflict');}
   }
   if(s.phase==='finished')break;
   if(s.phase==='results')await reviewVerboseRounds(reviewedRounds,roundEvidence);
   const d=['intro','combat','results'].includes(s.phase)?Math.max(1000,Math.min(15000,(s.deadline??s.serverNow)-s.serverNow-500)):1000;
   await pause(Number.isFinite(d)?d:1000);s=await call('state');observe(s);
  }
  checkStop();
  await reviewVerboseRounds(reviewedRounds,roundEvidence);
  const matchEvidence=roundEvidence.filter(r=>!priorEvidence.has(r.matchId+':'+r.round));
  console.log(JSON.stringify({verboseReview:{rounds:matchEvidence.length,eventsReviewed:matchEvidence.reduce((n,r)=>n+r.eventsReviewed,0),omitted:matchEvidence.reduce((n,r)=>n+(r.dropped||0),0),roundsEvidence:matchEvidence.map(r=>({round:r.round,counts:r.counts,abilities:r.abilities,notable:r.notable.slice(0,2)}))}}));
  sessionResults.push(s.summary??{});console.log(JSON.stringify({match:match+1,summary:s.summary??{}},null,2));
  if(!multi||match===2||Date.now()+10*60000>=stopAt)break;
  s=await supportJoin();if(!s)break;
  observe(s);
  if(s.status==='queued'&&!s.ready){s=await call('ready',{ready:true});observe(s);}
 }
}
try{await run();checkStop();progress('session-play-complete');}
catch(e){progress('session-stopped',{message:e.message});await releaseSeat();process.exitCode=interrupted==='SIGINT'?130:interrupted==='SIGTERM'?143:1;}
// Feedback and support/end remain operator/agent-owned, in that order.
