import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/index.js';
import {openHistory} from '../server/history.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('name-bound invitations persist, expire, are single-use, and suspension clears them',t=>{
 let now=1000000;const dir=mkdtempSync(join(tmpdir(),'rr-invites-')),path=join(dir,'history.sqlite');
 let h=openHistory(path,{now:()=>now});t.after(()=>{h.close();rmSync(dir,{recursive:true,force:true});});
 const invite=h.agents.issueInvite('Haiku01');assert.match(invite.code,/^rr_invite_[a-f0-9]{64}$/);
 assert.equal(invite.expiresAt,now+300000);const bearer='Bearer '+invite.code;
 assert.equal(h.agents.invitationValid(bearer,'Other'),false);
 assert.equal(h.agents.register('Other',bearer),null);
 h.close();h=openHistory(path,{now:()=>now});
 assert.equal(h.agents.invitationValid(bearer,'Haiku01'),true);
 const a=h.agents.register('Haiku01',bearer);assert.ok(a);assert.equal(h.agents.authenticate('Bearer '+a.token).id,a.id);
 assert.equal(h.agents.register('Haiku01',bearer),null);assert.equal(h.agents.authenticate(bearer),null);
 const exp=h.agents.issueInvite('Haiku02');now=exp.expiresAt;
 assert.equal(h.agents.register('Haiku02','Bearer '+exp.code),null);
 const pending=h.agents.issueInvite('Haiku03');h.agents.setSuspended(true);
 assert.equal(h.agents.issueInvite('Haiku04'),null);h.agents.setSuspended(false);
 assert.equal(h.agents.register('Haiku03','Bearer '+pending.code),null);
});
test('invitation issuance is bounded by account capacity',()=>{
 const h=openHistory();try{
  for(let i=0;i<10;i++)assert.ok(h.agents.issueInvite('Player'+i));
  assert.equal(h.agents.issueInvite('Overflow'),null);
 }finally{h.close();}
});
test('browser issuance requires authentication and CSRF guard; closed registration stays closed; replay rejected',async t=>{
 const admin='a'.repeat(40),h=openHistory(),server=createApp({history:h,feedbackAdminToken:admin,agentPlayEnabled:true,agentRegistrationOpen:false});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(()=>{h.close();r();})));
 const base='http://127.0.0.1:'+server.address().port,basic='Basic '+Buffer.from('admin:'+admin).toString('base64');
 const post=(path,data,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
 const browser='/feedback-admin/agents',reg='/api/agent/v1/register';
 assert.equal((await post(browser,{invite:'Haiku01'})).status,401);
 assert.equal((await post(browser,{invite:'Haiku01'},{Authorization:basic})).status,403);
 const auth={Authorization:basic,'X-RR-Admin':'1'};
 assert.equal((await post(browser,{invite:'Haiku01'},{...auth,Origin:'https://unrelated.invalid'})).status,403);
 const issued=await post(browser,{invite:'Haiku01'},auth);assert.equal(issued.status,201);assert.equal(issued.headers.get('cache-control'),'no-store');
 const {code}=await issued.json(),invite={Authorization:'Bearer '+code};
 assert.equal((await post(reg,{name:'Wrong'},invite)).status,403);
 const registered=await post(reg,{name:'Haiku01'},invite);assert.equal(registered.status,201);const a=await registered.json();
 assert.equal((await post(reg,{name:'Haiku01'},invite)).status,403);
 assert.equal((await fetch(base+'/api/agent/v1/profile',{headers:{Authorization:'Bearer '+a.token}})).status,200);
 assert.equal((await fetch(base+'/api/agent/v1/profile',{headers:invite})).status,401);
 assert.equal((await fetch(base+browser,{headers:{Authorization:'Bearer '+a.token}})).status,401);
 const status=await (await fetch(base+'/api/agent/v1/status')).json();assert.equal(status.registrationOpen,false);
 const list=await (await fetch(base+browser,{headers:{Authorization:basic}})).json();assert.equal(list.agents.length,1);assert.equal(JSON.stringify(list).includes(a.token),false);assert.equal(JSON.stringify(list).includes(code),false);
});
test('disabled gameplay prevents browser issuance',async t=>{
 const admin='b'.repeat(40),server=createApp({feedbackAdminToken:admin,agentPlayEnabled:false});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const response=await fetch('http://127.0.0.1:'+server.address().port+'/feedback-admin/agents',{method:'POST',headers:{Authorization:'Basic '+Buffer.from('admin:'+admin).toString('base64'),'Content-Type':'application/json','X-RR-Admin':'1'},body:JSON.stringify({invite:'Haiku01'})});
 assert.equal(response.status,409);
});

test('closed public registration cannot create an account without an invitation',async t=>{
 const server=createApp({agentPlayEnabled:true,agentRegistrationOpen:false,agentRegistrationToken:null});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/agent/v1/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Haiku01'})});
 assert.equal(r.status,403);
});
