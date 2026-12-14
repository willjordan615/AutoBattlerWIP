// Node 22+, no dependencies. Operator must authorize play and supply a private token.
import {setTimeout as wait} from 'node:timers/promises';
if(!process.env.RR_HOST)throw Error('Set RR_HOST explicitly; do not default to production');
const host=new URL(process.env.RR_HOST);
if(host.protocol!=='https:'&&!(host.protocol==='http:'&&['localhost','127.0.0.1'].includes(host.hostname)))throw Error('Use HTTPS');
const token=process.env.RR_AGENT_TOKEN;
if(!token)throw Error('Set RR_AGENT_TOKEN privately after registering once');
const stopAt=Date.now()+20*60*1000,supportTicket=process.env.RR_SUPPORT_TICKET,type=process.env.RR_CHASSIS||'bruiser';
if(!['bruiser','rogue','ranged'].includes(type))throw Error('Invalid starting chassis');
if(supportTicket&&!/^[a-f0-9]{48}$/.test(supportTicket))throw Error('Invalid support ticket');
async function supportJoin(){
 for(let i=0;i<100&&Date.now()<stopAt;i++){
  let w=await call('support',{ticket:supportTicket});
  if(w.status==='join')w=await call('join',{type,supportTicket});
  if(w.status==='queued'||w.status==='matched')return w;
  if(w.status==='closed')return null;
  if(w.status!=='wait'||!Number.isFinite(w.nextAt)||!Number.isFinite(w.serverNow)||w.nextAt>=w.deadline)throw Error('Support unavailable');
  await wait(Math.max(1000,w.nextAt-w.serverNow+100));
 }
 return null;
}
async function call(path,data){
 const r=await fetch(new URL('/api/agent/v1/'+path,host),{method:data===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'User-Agent':'RabbleRumble-GameClient/1',Accept:'application/json',...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok){const e=Error('Agent API HTTP '+r.status);e.status=r.status;throw e;}return r.json();
}
// Replace only this function with your own strategy; codex contains rules and the shared module catalog.
// Return {revision:s.revision,skip:true} if every available change would weaken the build.
// This simple recruit-first fallback is not a strategic evaluator.
function choose(s,codex){const choices=s.choices.filter(c=>c.options?.length),c=choices.find(c=>c.kind==='unit')||choices[0],o=c?.options[0];return o?{revision:s.revision,uid:c.uid,slot:o.slot,passiveSlot:o.passiveSlot}:{revision:s.revision,skip:true};}
const status=await call('status');if(!status.enabled)throw Error('Agent play disabled');
let s=await call('state');if(s.status==='idle'||s.phase==='finished'){s=supportTicket?await supportJoin():await call('join',{type});if(!s){console.log('Support window closed; no match joined');process.exit(0);}}
if(s.status==='queued'&&!s.ready)s=await call('ready',{ready:true});
try{
 const [rules,modules]=await Promise.all([call('rules'),call('modules')]);const codex={rules,modules};
 while(s.phase!=='finished'){
  if(Date.now()>=stopAt)throw Error('One-match trial time limit reached');
  if(s.status==='idle')throw Error('Match expired');
  if(s.phase==='draft'&&s.turn===s.seat){try{s=await call('pick',choose(s,codex));}catch(e){if(e.status!==409)throw e;}}
  if(s.phase==='finished')break;
  const d=['intro','combat','results'].includes(s.phase)?Math.max(1000,Math.min(15000,(s.deadline??s.serverNow)-s.serverNow-500)):1000;
  await wait(d);s=await call('state');
 }
 console.log(JSON.stringify(s.summary??{},null,2));
}catch(e){try{await call('leave',{});}catch{}throw e;}
