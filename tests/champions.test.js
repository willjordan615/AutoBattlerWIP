import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {createApp} from '../server/index.js';
import {makeChassis} from '../src/simulation.js';
const key='test-key-not-for-production-0000000000000';
function match(){
 const c=makeChassis('rogue');c.mods.area=2;c.mods.phantom=1;c.passives.push('phantom');c.modules.push({kind:'utility',name:'Utility: Phantom',passiveSlot:1});
 return {phase:'finished',players:[{name:'Winner',hp:4,squad:[c]},{hp:0,squad:[makeChassis('bruiser')]},{hp:0},{hp:0}],history:[{round:1,ranking:[0,1,2,3],remaining:[4,0,0,0],combatReport:[]}]};
}
test('only completed winning squads qualify; immutable snapshot, idempotency, private storage, upgrade and restart',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ab-champions-')),path=join(dir,'db.sqlite');let h=openHistory(path);
 try{
  const guests=createGuests({key}),a=guests.issue().profile,b=guests.issue().profile;h.accounts.ensureDevice(a);h.accounts.ensureDevice(b);
  const m=match(),snapshot=structuredClone(m.players[0].squad);
  assert.equal(h.champions.record(b.id,'m',m,1),false);
  assert.equal(h.champions.record(a.id,'draft',{...m,phase:'draft'},0),false);
  assert.equal(h.champions.record(a.id,'m',m,0),true);assert.equal(h.champions.record(a.id,'m',m,0),false);
  m.players[0].squad[0].mods.area=99;
  const entry=h.champions.read(a.id).entries[0];assert.deepEqual(entry.squad,snapshot);assert.deepEqual(h.champions.read(b.id).entries,[]);
  assert.equal(h.champions.discard(b.id,entry.id),false);
  const upgraded=h.accounts.create(a);h.close();h=openHistory(path);
  assert.equal(h.champions.read(upgraded.account.id).entries[0].id,entry.id);
  assert.equal(h.champions.discard(a.id,entry.id),true);assert.equal(h.champions.record(a.id,'m',match(),0),false);
  assert.deepEqual(h.champions.read(a.id).entries,[]);
  assert.equal(h.champions.record(a.id,'next',match(),0),true);
  assert.equal(h.accounts.deleteAccount(a.id,upgraded.code),true);assert.deepEqual(h.champions.read(a.id).entries,[]);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});
test('Champions API authenticates and never accepts client-provided winning squads',async()=>{
 const guests=createGuests({key}),h=openHistory(),server=createApp({history:h,guests});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const post=(path,data,cookie)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(data)});
 try{
  assert.equal((await fetch(base+'/api/champions')).status,401);
  const a=guests.issue(),b=guests.issue(),ca=a.cookie.split(';')[0],cb=b.cookie.split(';')[0];
  h.accounts.ensureDevice(a.profile);h.accounts.ensureDevice(b.profile);
  assert.equal(h.champions.record(a.profile.id,'m',match(),0),true);
  const list=await (await fetch(base+'/api/champions',{headers:{Cookie:ca}})).json();assert.equal(list.entries.length,1);
  const other=await (await fetch(base+'/api/champions',{headers:{Cookie:cb}})).json();assert.deepEqual(other.entries,[]);
  assert.equal((await post('/api/champions',{squad:match().players[0].squad},ca)).status,400);
  assert.equal((await post('/api/champions',{retire:list.entries[0].id},cb)).status,404);
  const retired=await post('/api/champions',{retire:list.entries[0].id},ca);assert.equal(retired.status,200);assert.deepEqual((await retired.json()).entries,[]);
 }finally{await new Promise(r=>server.close(r));}
});
