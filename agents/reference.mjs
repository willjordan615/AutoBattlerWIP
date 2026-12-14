// Node 22+, no dependencies. Operator must authorize play and supply a private token.
import {setTimeout as wait} from 'node:timers/promises';
if(!process.env.RR_HOST)throw Error('Set RR_HOST explicitly; do not default to production');
const host=new URL(process.env.RR_HOST);
if(host.protocol!=='https:'&&!(host.protocol==='http:'&&['localhost','127.0.0.1'].includes(host.hostname)))throw Error('Use HTTPS');
const token=process.env.RR_AGENT_TOKEN;
if(!token)throw Error('Set RR_AGENT_TOKEN privately after registering once');
const stopAt=Date.now()+20*60*1000;
async function call(path,data){
 const r=await fetch(new URL('/api/agent/v1/'+path,host),{method:data===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'User-Agent':'RabbleRumble-GameClient/1',Accept:'application/json',...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok){const e=Error('Agent API HTTP '+r.status);e.status=r.status;throw e;}return r.json();
}
// Replace only this function with your strategy; no paid model required.
function choose(s){const c=s.choices.find(c=>c.kind==='unit')||s.choices[0];return c?{revision:s.revision,uid:c.uid,slot:c.slots[0],passiveSlot:0}:{revision:s.revision,skip:true};}
const status=await call('status');if(!status.enabled)throw Error('Agent play disabled');
let s=await call('state');if(s.status==='idle'||s.phase==='finished')s=await call('join',{type:'bruiser'});
if(s.status==='queued'&&!s.ready)s=await call('ready',{ready:true});
try{
 while(s.phase!=='finished'){
  if(Date.now()>=stopAt)throw Error('One-match trial time limit reached');
  if(s.status==='idle')throw Error('Match expired');
  if(s.phase==='draft'&&s.turn===s.seat){try{s=await call('pick',choose(s));}catch(e){if(e.status!==409)throw e;}}
  if(s.phase==='finished')break;
  const d=['intro','combat','results'].includes(s.phase)?Math.max(1000,Math.min(15000,(s.deadline??s.serverNow)-s.serverNow-500)):1000;
  await wait(d);s=await call('state');
 }
 console.log(JSON.stringify(s.summary??{},null,2));
}catch(e){try{await call('leave',{});}catch{}throw e;}
