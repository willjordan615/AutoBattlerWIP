import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficGuard,clientAddress,ROBOTS} from '../server/traffic-guard.js';
import {createApp} from '../server/index.js';
const req=(ip='127.0.0.1',headers={},method='GET')=>({socket:{remoteAddress:ip},headers,method,url:'/'});
test('crawler filtering, body limit, method and proxy trust',()=>{
 const guard=createTrafficGuard();
 assert.equal(guard.admit(req(undefined,{'user-agent':'Googlebot'}),'/').status,403);
 assert.equal(guard.admit(req(undefined,{'user-agent':'Googlebot'}),'/robots.txt').robots,true);
 assert.match(ROBOTS,/Disallow: \//);
 assert.equal(guard.admit(req(undefined,{'content-length':'2049'},'POST'),'/api/feedback').status,413);
 assert.equal(guard.admit(req(undefined,{},'PUT'),'/api/feedback').status,405);
 const r=req('127.0.0.1',{'x-real-ip':'203.0.113.5','x-forwarded-for':'203.0.113.6'});
 assert.equal(clientAddress(r),'127.0.0.1');
 assert.equal(clientAddress(r,true),'203.0.113.5');
});
test('bounded traffic accounting separates clients and releases stream reservations',()=>{
 let time=0;const g=createTrafficGuard({now:()=>time,maxClients:2});
 const a=req('192.0.2.1',{},'POST'),b=req('192.0.2.2',{},'POST');
 for(let i=0;i<8;i++)assert.equal(g.admit(a,'/api/feedback').status,200);
 assert.equal(g.admit(a,'/api/feedback').status,429);
 assert.equal(g.admit(b,'/api/feedback').status,200);
 assert.equal(g.admit(req('192.0.2.3'),'/').status,429);
 time=60000;assert.equal(g.admit(a,'/api/feedback').status,200);
 const release=Array.from({length:4},()=>g.openStream('a'));
 assert.equal(g.openStream('a'),null);release[0]();release[0]();assert.ok(g.openStream('a'));
});
test('HTTP crawler rejection and authenticated persistent suspension control',async t=>{
 const token='a'.repeat(40),invite='b'.repeat(40);
 const server=createApp({feedbackAdminToken:token,agentRegistrationToken:invite,agentPlayEnabled:true,agentRegistrationOpen:false});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(p,data,secret)=>fetch(base+p,{method:data===undefined?'GET':'POST',headers:{...(secret?{Authorization:'Bearer '+secret}:{}),...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data)});
 assert.equal((await fetch(base+'/',{headers:{'User-Agent':'Googlebot'}})).status,403);
 assert.match(await (await fetch(base+'/robots.txt')).text(),/Disallow: \//);
 assert.equal((await call('/api/agent/v1/register',{name:'Tester'})).status,403);
 const a=await call('/api/agent/v1/register',{name:'Tester'},invite);assert.equal(a.status,201);const agent=await a.json();
 assert.equal((await call('/api/agent/v1/profile',undefined,agent.token)).status,200);
 assert.equal((await call('/api/admin/agents',{suspended:true},agent.token)).status,401);
 assert.equal((await call('/api/admin/agents',{suspended:true},token)).status,200);
 assert.equal((await call('/api/agent/v1/profile',undefined,agent.token)).status,404);
 assert.equal((await call('/api/admin/agents',{suspended:false},token)).status,200);
 assert.equal((await call('/api/agent/v1/profile',undefined,agent.token)).status,200);
});

test('revoked unused accounts can be reclaimed, but accounts with joins cannot',async()=>{
 const {openHistory}=await import('../server/history.js');const h=openHistory();try{
 const a=h.agents.register('Unused'),b=h.agents.register('Used');assert.equal(h.agents.reclaim(a.id),false);assert.ok(h.agents.revoke(a.id));assert.ok(h.agents.reclaim(a.id));assert.equal(h.agents.authenticate('Bearer '+a.token),null);
 h.agents.chargeJoin(b.id);assert.ok(h.agents.revoke(b.id));assert.equal(h.agents.reclaim(b.id),false);
 }finally{h.close();}
});

test('static request admission remains bounded independently of API budgets and fixture lifetimes',()=>{
 let time=0;const a=createTrafficGuard({now:()=>time}),b=createTrafficGuard({now:()=>time});
 const client=req('192.0.2.1');
 for(let i=0;i<900;i++)assert.equal(a.admit(client,'/src/character-motion.js').status,200);
 assert.equal(a.admit(client,'/src/character-motion.js').status,429);
 assert.equal(a.admit(client,'/api/quick/state').status,200);
 assert.equal(b.admit(client,'/src/character-motion.js').status,200);
 time=60000;assert.equal(a.admit(client,'/src/character-motion.js').status,200);
});

test('new guest admission is bounded per source and independent of ordinary requests',()=>{
 let time=0;const guard=createTrafficGuard({now:()=>time,maxClients:2});
 for(let i=0;i<24;i++)assert.equal(guard.admitNewGuest('192.0.2.1'),true);
 assert.equal(guard.admitNewGuest('192.0.2.1'),false);
 assert.equal(guard.admit(req('192.0.2.1'),'/api/quick/state').status,200);
 assert.equal(guard.admitNewGuest('192.0.2.2'),true);
 assert.equal(guard.admitNewGuest('192.0.2.3'),false);
 time=86400000;assert.equal(guard.admitNewGuest('192.0.2.1'),true);
});

test('64 normal Quick Play polling clients do not drain ordinary API or write budgets',()=>{
 const guard=createTrafficGuard({now:()=>0,trustRailway:true});
 const state='/api/quick/state';
 const clients=Array.from({length:64},(_,i)=>req('127.0.0.1',{'x-real-ip':'192.0.2.'+(i+1)}));
 for(let poll=0;poll<120;poll++)for(const client of clients)
  assert.equal(guard.admit(client,state,true).status,200);
 for(const client of clients){
  assert.equal(guard.admit(client,'/api/account').status,200);
  assert.equal(guard.admit({...client,method:'POST'},'/api/quick/pick').status,200);
 }
 for(let i=0;i<60;i++)assert.equal(guard.admit(clients[0],state,false).status,200);
 assert.equal(guard.admit(clients[0],state,false).status,429);
 assert.equal(guard.admit(clients[0],state,true).status,200);
 assert.equal(guard.admit(clients[0],'/api/account').status,200);
});
