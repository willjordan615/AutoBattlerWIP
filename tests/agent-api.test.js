import {rng} from '../src/simulation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/index.js';
import {openHistory} from '../server/history.js';
import {createQuickPlay} from '../server/quick-play.js';
import {agentCatalog} from '../server/agent-api.js';
test('agent credentials are persistent, limited, separate and revocable',()=>{
 const h=openHistory();const a=h.agents.register('Tester');assert.match(a.name,/^AI:/);assert.equal(h.agents.authenticate('Bearer '+a.token).id,a.id);assert.equal(h.agents.authenticate('Bearer '+a.id),null);
 for(let i=0;i<4;i++){assert.equal(h.agents.canJoin(a.id),true);h.agents.chargeJoin(a.id);}assert.equal(h.agents.canJoin(a.id),false);
 assert.ok(h.agents.revoke(a.id));assert.equal(h.agents.authenticate('Bearer '+a.token),null);h.close();
});
test('agent HTTP pilot is opt-in, authenticates, plays legal drafts, keeps seed private and supports feedback',async t=>{
 const h=openHistory(),q=createQuickPlay();const admin='a'.repeat(40),server=createApp({history:h,service:q,feedbackAdminToken:admin,agentPlayEnabled:true,agentRegistrationOpen:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(p,v,token)=>fetch(base+'/api/agent/v1/'+p,{method:v===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(v===undefined?{}:{'Content-Type':'application/json'})},body:v===undefined?undefined:JSON.stringify(v)});
 assert.equal((await call('state')).status,401);assert.ok(agentCatalog().modules.length>30);
 const r=await call('register',{name:'Tester'});assert.equal(r.status,201);const a=await r.json();
 assert.equal((await call('join',{type:'rogue'},a.token)).status,200);
 const ready=await call('ready',{ready:true},a.token);assert.equal(ready.status,200);const s=await ready.json();
 assert.equal(s.phase,'draft');assert.equal(s.agents[s.seat],true);assert.match(s.players[s.seat].name,/^AI:/);assert.equal(s.seed,undefined);assert.equal(s.token,undefined);assert.ok(s.choices.length);
 const c=s.choices[0],o=c.options[0];assert.equal(s.ownSquad.length,1);assert.ok(o.preview);assert.ok(Array.isArray(o.preview.changes));assert.ok(o.preview.statsAfter);
 const picked=await call('pick',{revision:s.revision,uid:c.uid,slot:o.slot,passiveSlot:o.passiveSlot},a.token);assert.equal(picked.status,200);
 const after=await picked.json();assert.equal(after.lastPick.uid,c.uid);assert.equal(after.lastPick.action,o.action);assert.equal(after.lastPick.submittedRevision,s.revision);assert.deepEqual(after.lastPick.before,s.ownSquad);assert.notDeepEqual(after.lastPick.after,after.lastPick.before);assert.deepEqual(after.ownSquad,after.lastPick.after);
 assert.deepEqual((await (await call('state',undefined,a.token)).json()).lastPick,after.lastPick);
 assert.equal((await call('feedback',{category:'bug',message:'test'},a.token)).status,200);
 assert.equal((await call('feedback',{category:'bug',message:'test',agent_name:'OtherAgent'},a.token)).status,400);
 const reports=await (await fetch(base+'/api/admin/feedback?source=agent',{headers:{Authorization:'Bearer '+admin}})).json();
 assert.equal(reports.rows[0].agent_name,'Tester');assert.equal(reports.rows[0].message,'test');
 assert.equal((await fetch(base+'/api/admin/feedback',{headers:{Authorization:'Bearer '+a.token}})).status,401);
 assert.equal((await call('champions',undefined,a.token)).status,200);
 assert.equal((await fetch(base+'/api/admin/agents',{method:'POST',headers:{Authorization:'Bearer '+admin,'Content-Type':'application/json'},body:JSON.stringify({revoke:a.id})})).status,200);
 assert.equal((await call('state',undefined,a.token)).status,401);
 assert.equal(q.activeAgentCount(),0);
 for(const p of ['/llms.txt','/agents/','/agents/SKILL.md','/agents/openapi.json','/agents/reference.mjs'])assert.equal((await fetch(base+p)).status,200);
});
test('agent registration and play are disabled by default',async t=>{
 const server=createApp({agentPlayEnabled:false,agentRegistrationOpen:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port+'/api/agent/v1/';
 assert.equal((await (await fetch(base+'status')).json()).enabled,false);
 assert.equal((await fetch(base+'register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Tester'})})).status,404);
});

test('a complete agent match uses real server drafting and combat, records history and can recover its seat',async t=>{
 let time=1000000;const h=openHistory(':memory:',{now:()=>time});
 const q=createQuickPlay({now:()=>time,makeSeed:()=>12345,makeDraftRandom:()=>rng(12345),onFinished:e=>{h.championsDay.activity(e.guestId);h.champions.record(e.guestId,e.matchId,e.match,e.seat,e.outfit);h.record(e.guestId,e.matchId,e.match,e.seat,e.joinedAt);}});
 const server=createApp({history:h,service:q,agentPlayEnabled:true,agentRegistrationOpen:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port+'/api/agent/v1/';
 async function request(path,data,token){const r=await fetch(base+path,{method:data===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data)});assert.ok(r.ok,path+' '+r.status);return r.json();}
 const a=await request('register',{name:'Lifecycle'});
 let s=await request('join',{type:'bruiser'},a.token);s=await request('ready',{ready:true},a.token);
 for(let n=0;n<400&&s.phase!=='finished';n++){
  if(s.phase==='draft'&&s.turn===s.seat){const c=s.choices.find(c=>c.kind==='unit')||s.choices[0];s=await request('pick',c?{revision:s.revision,uid:c.uid,slot:c.slots[0],passiveSlot:0}:{revision:s.revision,skip:true},a.token);}
  else{time=Math.max(time+1,s.deadline??time+1000);s=await request('state',undefined,a.token);}
 }
 assert.equal(s.phase,'finished');assert.ok(s.summary.totalRounds>=1);assert.deepEqual(s.summary.finalSquad,s.ownSquad);assert.ok(s.summary.finalSquad.every(u=>Array.isArray(u.modules)));assert.equal(q.activeAgentCount(),0);
 const history=await request('history',undefined,a.token);assert.equal(history.totals.matches,1);assert.equal(history.history[0].placement,s.summary.placement);
 const resumed=await request('state',undefined,a.token);assert.equal(resumed.phase,'finished');
 const stable=await request('champions',undefined,a.token);
 if(s.summary.placement===1){assert.equal(stable.entries.length,1);const nominated=await request('champions',{nominate:stable.entries[0].id},a.token);assert.equal(nominated.nomination,stable.entries[0].id);}
 else assert.equal(stable.entries.length,0);
});

test('cookie-authenticated humans and bearer-authenticated agents play one authoritative match',async t=>{
 let time=1000000;const h=openHistory(':memory:',{now:()=>time});
 const q=createQuickPlay({now:()=>time,makeSeed:()=>12345,makeDraftRandom:()=>rng(12345),onFinished:e=>{h.championsDay.activity(e.guestId);h.champions.record(e.guestId,e.matchId,e.match,e.seat,e.outfit);h.record(e.guestId,e.matchId,e.match,e.seat,e.joinedAt);}});
 const invite='i'.repeat(40),admin='d'.repeat(40);
 const server=createApp({history:h,service:q,agentPlayEnabled:true,agentRegistrationOpen:false,agentRegistrationToken:invite,feedbackAdminToken:admin});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(path,data,headers={})=>fetch(base+path,{method:data===undefined?'GET':'POST',headers:{...headers,...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data)});
 async function ok(path,data,headers){const response=await call(path,data,headers);assert.ok(response.ok,path+' '+response.status);return response.json();}
 const guest=await call('/api/guest',{});assert.equal(guest.status,200);
 const cookie=guest.headers.get('set-cookie').split(';')[0],human={Cookie:cookie};
 const humanProfile=await guest.json();
 await ok('/api/history',{enabled:true},human);
 const registration=await ok('/api/agent/v1/register',{name:'MixedPilot'},{Authorization:'Bearer '+invite});
 const agent={Authorization:'Bearer '+registration.token};
 const first=await ok('/api/quick/join',{type:'bruiser'},human);
 const humanAuth={...human,Authorization:'Bearer '+first.token};
 assert.equal(first.status,'queued');
 const joined=await ok('/api/agent/v1/join',{type:'rogue'},agent);
 assert.equal(joined.status,'queued');assert.equal(joined.queueCount,2);
 const vote=await ok('/api/agent/v1/ready',{ready:true},agent);
 assert.equal(vote.status,'queued','agent cannot start before human consent');
 let hs=await ok('/api/quick/ready',{ready:true},humanAuth);
 let as=await ok('/api/agent/v1/state',undefined,agent);
 assert.equal(hs.status,'matched');assert.equal(as.status,'matched');
 assert.deepEqual(hs.humans,[true,true,false,false]);assert.deepEqual(as.agents,[false,true,false,false]);
 assert.equal(hs.seat,0);assert.equal(as.seat,1);assert.equal(as.players[0].name,humanProfile.name);
 assert.equal(as.players[1].name,registration.name);
 assert.equal(as.seed,undefined);assert.equal(as.token,undefined);
 assert.equal((await call('/api/quick/state',undefined,{...human,Authorization:'Bearer '+registration.token})).status,401);
 assert.equal((await call('/api/agent/v1/state',undefined,{Authorization:'Bearer '+first.token})).status,401);
 assert.equal((await call('/api/admin/agents',undefined,agent)).status,401);
 for(let n=0;n<250&&hs.phase!=='finished';n++){
  assert.equal(hs.phase,as.phase);assert.equal(hs.revision,as.revision);assert.equal(hs.turn,as.turn);assert.equal(hs.deadline,as.deadline);
  if(hs.phase==='draft'&&hs.turn===hs.seat){
   hs=await ok('/api/quick/pick',{revision:hs.revision,skip:true},humanAuth);
  }else if(as.phase==='draft'&&as.turn===as.seat){
   const c=as.choices.find(c=>c.kind==='unit')||as.choices[0];
   as=await ok('/api/agent/v1/pick',c?{revision:as.revision,uid:c.uid,slot:c.slots[0],passiveSlot:0}:{revision:as.revision,skip:true},agent);
  }else time=Math.max(time+1,hs.deadline??time+1000);
  hs=await ok('/api/quick/state',undefined,humanAuth);
  as=await ok('/api/agent/v1/state',undefined,agent);
 }
 assert.equal(hs.phase,'finished');assert.equal(as.phase,'finished');
 assert.equal(as.summary.totalRounds,hs.match.history.length);
 assert.equal((await ok('/api/history',undefined,human)).totals.matches,1);
 assert.equal((await ok('/api/agent/v1/history',undefined,agent)).totals.matches,1);
 assert.equal(q.activeAgentCount(),0);
});

test('agent sees locked preparation without choices or early results and can reconnect',async t=>{
 let deliver;
 const q=createQuickPlay({roundPool:{submit(_snapshot,done){deliver=done;return ()=>{};},close(){}}});
 const server=createApp({service:q,agentPlayEnabled:true,agentRegistrationOpen:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port+'/api/agent/v1/';
 const call=async(path,value,token)=>{const response=await fetch(base+path,{method:value===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(value===undefined?{}:{'Content-Type':'application/json'})},body:value===undefined?undefined:JSON.stringify(value)});return {status:response.status,state:await response.json()};};
 const {state:agent}=await call('register',{name:'PrepTester'});
 await call('join',{type:'bruiser'},agent.token);
 let {state}=await call('ready',{ready:true},agent.token);
 assert.equal(state.phase,'draft');
 ({state}=await call('pick',{revision:state.revision,skip:true},agent.token));
 assert.equal(typeof deliver,'function');assert.equal(state.phase,'preparing');assert.equal(state.turn,null);assert.deepEqual(state.choices,[]);assert.equal(state.lastRound,null);assert.equal(state.seed,undefined);
 const resumed=(await call('state',undefined,agent.token)).state;
 assert.equal(resumed.phase,'preparing');assert.equal(resumed.deadline,state.deadline);assert.deepEqual(resumed.choices,[]);
 assert.equal((await call('pick',{revision:resumed.revision,skip:true},agent.token)).status,409);
});
