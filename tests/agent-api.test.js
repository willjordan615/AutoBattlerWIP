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
 const c=s.choices[0];assert.equal((await call('pick',{revision:s.revision,uid:c.uid,slot:c.slots[0],passiveSlot:0},a.token)).status,200);
 assert.equal((await call('feedback',{category:'bug',message:'test'},a.token)).status,200);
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
 const q=createQuickPlay({now:()=>time,makeSeed:()=>12345,onFinished:e=>{h.championsDay.activity(e.guestId);h.champions.record(e.guestId,e.matchId,e.match,e.seat,e.outfit);h.record(e.guestId,e.matchId,e.match,e.seat,e.joinedAt);}});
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
 assert.equal(s.phase,'finished');assert.ok(s.summary.totalRounds>=1);assert.equal(q.activeAgentCount(),0);
 const history=await request('history',undefined,a.token);assert.equal(history.totals.matches,1);assert.equal(history.history[0].placement,s.summary.placement);
 const resumed=await request('state',undefined,a.token);assert.equal(resumed.phase,'finished');
 const stable=await request('champions',undefined,a.token);
 if(s.summary.placement===1){assert.equal(stable.entries.length,1);const nominated=await request('champions',{nominate:stable.entries[0].id},a.token);assert.equal(nominated.nomination,stable.entries[0].id);}
 else assert.equal(stable.entries.length,0);
});
