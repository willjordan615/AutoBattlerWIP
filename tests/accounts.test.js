import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {createApp} from '../server/index.js';
const key='test-key-not-for-production-0000000000000';
const raw=cookie=>cookie.split(';')[0];
test('device profile upgrades in place, preserves consent/history, survives restart and revokes sessions',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ab-accounts-')),path=join(dir,'test.sqlite');let now=1000,h=openHistory(path,{now:()=>now});
 const guest=createGuests({key}).issue().profile;
 const match={phase:'finished',players:[{name:'You',hp:4},{hp:0},{hp:0},{hp:0}],history:[{round:1,ranking:[0,1,2,3],remaining:[4,0,0,0],combatReport:[{id:0,owner:0,type:'rogue',damage:23,prevented:2}]}]};
 try{
  h.set(guest.id,true);assert.equal(h.record(guest.id,'m',match,0,now),true);
  const a=h.accounts.create(guest);assert.match(a.code,/^ab1_[A-Za-z0-9_-]{43}$/);assert.equal(a.account.id,guest.id);assert.equal(a.account.name,guest.name);
  assert.match(a.cookie,/HttpOnly/);assert.match(a.cookie,/SameSite=Strict/);assert.equal(h.read(guest.id).enabled,true);assert.equal(h.accounts.ensureDevice(guest),null);assert.equal(h.read(a.account.id).totals.matches,1);assert.equal(h.read(a.account.id).history[0].damage,23);
  h.close();h=openHistory(path,{now:()=>now});
  assert.equal(h.accounts.read(raw(a.cookie)).id,a.account.id);
  const b=h.accounts.signIn(a.code);assert.equal(b.account.id,a.account.id);assert.notEqual(b.cookie,a.cookie);
  assert.equal(h.accounts.signIn('ab1_'+'a'.repeat(43)),null);
  h.accounts.signOut(raw(a.cookie));assert.equal(h.accounts.read(raw(a.cookie)),null);assert.equal(h.accounts.read(raw(b.cookie)).id,a.account.id);
  now+=31*86400000;assert.equal(h.accounts.read(raw(b.cookie)),null);
  const c=h.accounts.signIn(a.code);assert.ok(c);assert.equal(h.accounts.deleteAccount(c.account.id,'ab1_'+'a'.repeat(43)),false);
  assert.equal(h.accounts.deleteAccount(c.account.id,a.code),true);assert.equal(h.accounts.read(raw(c.cookie)),null);assert.equal(h.accounts.signIn(a.code),null);assert.equal(h.read(a.account.id).enabled,false);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});
test('account endpoints: guest access, strict body/origin, cross-device history and one active seat',async()=>{
 const guests=createGuests({key}),server=createApp({guests});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=(path,data,cookie,extra={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...extra},body:JSON.stringify(data)});
 const get=(path,cookie)=>fetch(base+path,{headers:{Cookie:cookie}});
 try{
  const g=await post('/api/guest',{}),guest=raw(g.headers.get('set-cookie')),profile=await g.json();
  assert.equal((await post('/api/history',{enabled:true},guest)).status,200);
  const recognition=await (await get('/api/recognition',guest)).json();assert.equal(recognition.enabled,true);assert.equal(recognition.publicHighlights,true);
  assert.equal((await post('/api/recognition',{enabled:true,publicHighlights:false},guest)).status,200);
  assert.equal((await post('/api/account/create',{name:'untrusted'},guest)).status,400);
  assert.equal((await post('/api/account/create',{},guest,{Origin:'https://other.example'})).status,403);
  const queued=await (await post('/api/quick/join',{type:'rogue'},guest)).json();
  assert.equal((await post('/api/account/create',{},guest)).status,409);
  assert.equal((await post('/api/quick/leave',{},guest,{Authorization:'Bearer '+queued.token})).status,200);
  const create=await post('/api/account/create',{},guest);assert.equal(create.status,201);
  const account=raw(create.headers.get('set-cookie')),a=await create.json();assert.equal(a.name,profile.name);
  assert.equal((await (await get('/api/history',account)).json()).enabled,true);
  assert.equal((await (await get('/api/recognition',account)).json()).publicHighlights,false);
  assert.equal((await get('/api/history',guest)).status,401);assert.equal((await get('/api/recognition',guest)).status,401);assert.equal((await post('/api/account/create',{},guest)).status,401);
  assert.deepEqual(await (await post('/api/guest',{},account)).json(),{name:profile.name,account:true});
  const login=await post('/api/account/sign-in',{code:a.recoveryCode});assert.equal(login.status,200);
  const other=raw(login.headers.get('set-cookie'));assert.equal((await login.json()).recoveryCode,undefined);
  assert.equal((await (await get('/api/history',other)).json()).enabled,true);
  const join=await post('/api/quick/join',{type:'rogue'},account);assert.equal(join.status,200);const {token}=await join.json();
  assert.equal((await post('/api/quick/join',{type:'ranged'},other)).status,409);
  assert.equal((await post('/api/account/sign-out',{},other)).status,409);
  assert.equal((await post('/api/quick/leave',{},other,{Authorization:'Bearer '+token})).status,200);
  assert.equal((await post('/api/account/sign-out',{},other)).status,200);
  assert.equal((await (await get('/api/account',other)).json()).account,false);
  assert.equal((await post('/api/account/delete',{code:a.recoveryCode},account)).status,200);
  assert.equal((await post('/api/account/sign-in',{code:a.recoveryCode})).status,401);
  assert.equal((await (await get('/api/account',account)).json()).account,false);
 }finally{await new Promise(r=>server.close(r));}
});

test('display names preserve identity, unique stable tags, cooldown and login',()=>{
 let now=1000;const h=openHistory(':memory:',{now:()=>now}),guests=createGuests({key});
 try{
  const a=h.accounts.create(guests.issue().profile),b=h.accounts.create(guests.issue().profile);
  for(const bad of ['ab','a'.repeat(17),'123','<script>','a b','Admin','Bot123','test@example.com','Sljp#0679','f_u_c_k','sh1t'])assert.equal(h.accounts.rename(a.account.id,bad).status,400,bad);
  const x=h.accounts.rename(a.account.id,'Sljp'),y=h.accounts.rename(b.account.id,'sljp');
  assert.match(x.name,/^Sljp#[0-9]{4}$/);assert.notEqual(x.name.slice(-4),y.name.slice(-4));
  assert.equal(h.accounts.read(raw(a.cookie)).name,x.name);
  assert.equal(h.accounts.signIn(a.code).account.name,x.name);
  assert.equal(h.accounts.rename(a.account.id,'Sljp').status,200);
  assert.equal(h.accounts.rename(a.account.id,'Other').status,429);
  now+=86400000;const z=h.accounts.rename(a.account.id,'Other');assert.equal(z.name,'Other'+x.name.slice(-5));
  assert.equal(h.accounts.read(raw(a.cookie)).id,a.account.id);
 }finally{h.close();}
});

test('device profile honors, preferences and alias persist across restarts and promotion',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ab-devices-')),path=join(dir,'test.sqlite');let now=1000,h=openHistory(path,{now:()=>now});
 const guests=createGuests({key,now:()=>now}),a=guests.issue(),b=guests.issue();
 try{
  for(const g of [a,b])assert.equal(h.accounts.ensureDevice(g.profile).id,g.profile.id);
  const match={phase:'finished',players:[{name:a.profile.name,hp:1},{name:b.profile.name,hp:0}],history:[{round:1,ranking:[0,1],remaining:[1,0]}]};
  h.recognition.record({matchId:'first',match,participants:[{id:a.profile.id,seat:0,joinedAt:now},{id:b.profile.id,seat:1,joinedAt:now}]});
  const handle=h.recognition.read(b.profile.id).recent[0].handle;
  assert.equal(h.recognition.award(b.profile.id,{handle,kind:'well-played'}).status,200);
  h.recognition.set(a.profile.id,{enabled:true,publicHighlights:false});
  h.close();h=openHistory(path,{now:()=>now});
  const original=guests.read(raw(a.cookie));assert.equal(h.accounts.ensureDevice(original).name,a.profile.name);
  assert.equal(h.recognition.read(original.id).honors['well-played'],1);
  const upgraded=h.accounts.create(original);
  assert.equal(upgraded.account.id,original.id);assert.equal(upgraded.account.name,original.name);
  assert.equal(h.accounts.ensureDevice(original),null);
  const other=h.accounts.signIn(upgraded.code);
  assert.equal(other.account.id,original.id);
  assert.equal(h.recognition.read(other.account.id).honors['well-played'],1);
  assert.equal(h.recognition.read(other.account.id).publicHighlights,false);
  assert.equal(h.accounts.rename(original.id,'MellowHeron').status,200);
  assert.match(h.accounts.signIn(upgraded.code).account.name,/^MellowHeron#[0-9]{4}$/);
  assert.equal(h.recognition.read(original.id).honors['well-played'],1);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});
test('unused device profiles expire but recoverable accounts remain',()=>{
 let now=1000;const h=openHistory(':memory:',{now:()=>now}),guests=createGuests({key,now:()=>now});
 try{
  const a=guests.issue().profile,b=guests.issue().profile;
  h.accounts.ensureDevice(a);h.set(a.id,true);const upgraded=h.accounts.create(b);
  now+=366*86400000;h.accounts.ensureDevice(guests.issue().profile);
  assert.equal(h.recognition.read(a.id).account,false);assert.equal(h.read(a.id).enabled,false);
  assert.equal(h.accounts.signIn(upgraded.code).account.id,b.id);
 }finally{h.close();}
});

test('new device admission budget persists across restart, never blocks existing profiles or upgrades',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ab-admission-')),path=join(dir,'test.sqlite');let now=1000;
 const opts={now:()=>now,dailyDeviceAdmissions:2};
 let h=openHistory(path,opts);const guests=createGuests({key,now:()=>now});
 const [a,b,c]=Array.from({length:3},()=>guests.issue().profile);
 try{
  assert.equal(h.accounts.ensureDevice(a).id,a.id);
  assert.equal(h.accounts.ensureDevice(b).id,b.id);
  assert.equal(h.accounts.ensureDevice(c),null);
  assert.equal(h.accounts.ensureDevice(a,{renew:true}).id,a.id);
  const upgraded=h.accounts.create(b);assert.equal(upgraded.account.id,b.id);
  assert.equal(h.accounts.deleteAccount(b.id,upgraded.code),true);
  assert.equal(h.accounts.ensureDevice(c),null);
  h.close();h=openHistory(path,opts);
  assert.equal(h.accounts.ensureDevice(c),null);
  assert.equal(h.accounts.ensureDevice(a,{renew:true}).id,a.id);
  now+=86400000;
  assert.equal(h.accounts.ensureDevice(c).id,c.id);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});

test('HTTP admission denies only new devices, not an existing credential',async()=>{
 const history=openHistory(':memory:',{dailyDeviceAdmissions:1}),guests=createGuests({key}),server=createApp({history,guests});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const post=(data,cookie)=>fetch(url+'/api/guest',{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(data)});
 try{
  assert.equal((await post({extra:true})).status,400);
  const first=await post({});assert.equal(first.status,200);const cookie=raw(first.headers.get('set-cookie')),profile=await first.json();
  const denied=await post({});assert.equal(denied.status,503);assert.equal(denied.headers.get('set-cookie'),null);
  const renewal=await post({},cookie);assert.equal(renewal.status,200);assert.deepEqual(await renewal.json(),profile);
  assert.equal((await fetch(url+'/%E0%A4%A')).status,400);
  assert.equal((await fetch(url+'/server/accounts.js')).status,404);
 }finally{await new Promise(r=>server.close(r));}
});
