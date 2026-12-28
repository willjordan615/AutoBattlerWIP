import {createWorld,join as deploySquad,advance} from '../server/extraction-world.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {createQuickPlay,RULES} from '../server/quick-play.js';
import {legal,canEquip} from '../src/headless.js';
import {createApp} from '../server/index.js';
import {makeChassis,rng} from '../src/simulation.js';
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

test('a real completed Quick Play match qualifies exactly its winning human and preserves the final build',()=>{
 const h=openHistory();let time=1000,n=0;
 try{
  const issuer=createGuests({key}),profiles=Array.from({length:4},()=>issuer.issue().profile);
  for(const p of profiles)h.accounts.ensureDevice(p);
  const q=createQuickPlay({now:()=>time,makeSeed:()=>12345,makeDraftRandom:()=>rng(12345),makeToken:()=>String(++n),rules:{...RULES,queueLeaseMs:1e9,abandonedMs:1e9},onFinished:e=>h.champions.record(e.guestId,e.matchId,e.match,e.seat,e.outfit)});
  const seats=['rogue','ranged','bruiser','rogue'].map((type,i)=>q.join(type,profiles[i]));
  const read=()=>q.get(seats[0].token,undefined,profiles[0].id);
  let s=read();
  for(let i=0;i<250&&s.phase!=='finished';i++){
   if(s.phase==='draft'){
    const seat=s.turn,p=s.match.players[seat],card=s.match.draft.pool.find(c=>legal(p,c)),slot=card.kind==='unit'?0:p.squad.findIndex(u=>canEquip(u,card));
    q.pick(seats[seat].token,{uid:card.uid,slot,passiveSlot:0,revision:s.revision},profiles[seat].id);
   }else{time+=Math.max(1,s.deadline-s.serverNow);q.pump();}
   s=read();
  }
  assert.equal(s.phase,'finished');const winner=s.match.players.findIndex(p=>p.hp>0);assert.ok(winner>=0);
  for(let i=0;i<profiles.length;i++){
   const entries=h.champions.read(profiles[i].id).entries;
   assert.equal(entries.length,i===winner?1:0);
   if(i===winner)assert.deepEqual(entries[0].squad,s.match.players[i].squad);
  }
  const id=profiles[winner].id,entry=h.extractionEntries.list(id,128)[0];
  const deployment=h.extractionEntries.reserve(id,128,entry.id),world=createWorld(128);
  const party=deploySquad(world,id,{goal:world.world.sites[0].id,types:['rogue']},null,deployment);
  assert.deepEqual(party.team.map(u=>u.chassis),s.match.players[winner].squad);
  const carrier=party.team[0];carrier.chassis.mods.damage++;
  assert.deepEqual(h.champions.read(id).entries[0].squad,s.match.players[winner].squad);
  for(let i=0;i<60;i++)advance(world,i/30);
  assert.ok(party.team.every(u=>Number.isFinite(u.hp)&&u.hp>0));
  read();read();assert.equal(h.champions.read(profiles[winner].id).entries.length,1);
 }finally{h.close();}
});

test('full stable retains only the latest candidate, permits explicit promotion or atomic replacement and never evicts saved teams',()=>{
 const h=openHistory();
 try{
  const issuer=createGuests({key}),p=issuer.issue().profile,other=issuer.issue().profile;h.accounts.ensureDevice(p);h.accounts.ensureDevice(other);
  const save=id=>h.champions.record(p.id,id,match(),0);
  for(const id of ['one','two','three'])assert.equal(save(id),true);
  const before=h.champions.read(p.id);assert.equal(before.limit,3);assert.equal(before.entries.length,3);assert.equal(before.candidate,null);
  assert.equal(save('four'),true);
  const first=h.champions.read(p.id);assert.deepEqual(first.entries,before.entries);assert.ok(first.candidate);
  assert.equal(save('five'),true);
  const second=h.champions.read(p.id);assert.deepEqual(second.entries,before.entries);assert.notEqual(second.candidate.id,first.candidate.id);
  assert.equal(save('four'),false);assert.equal(h.champions.read(p.id).candidate.id,second.candidate.id);
  assert.equal(h.champions.accept(p.id,first.candidate.id,before.entries[0].id),404);
  assert.equal(h.champions.accept(other.id,second.candidate.id,before.entries[0].id),404);
  assert.equal(h.champions.accept(p.id,second.candidate.id),409);
  assert.deepEqual(h.champions.read(p.id),second);
  assert.equal(h.champions.accept(p.id,second.candidate.id,before.entries[0].id),200);
  const after=h.champions.read(p.id);assert.equal(after.entries.length,3);assert.equal(after.candidate,null);
  assert.ok(after.entries.some(e=>e.id===second.candidate.id));assert.ok(before.entries.slice(1).every(e=>after.entries.some(a=>a.id===e.id)));
  assert.equal(save('six'),true);const latest=h.champions.read(p.id).candidate;
  assert.equal(h.champions.discard(p.id,after.entries[0].id),true);
  assert.equal(h.champions.accept(p.id,latest.id),200);assert.equal(h.champions.read(p.id).entries.length,3);
 }finally{h.close();}
});

test('Extraction spends each win once per rotation, including promoted and replacement winners',()=>{
 const dir=mkdtempSync(join(tmpdir(),'rr-roster-')),path=join(dir,'db.sqlite');
 let h=openHistory(path);
 try{
  const guest=createGuests({key}).issue().profile,id=guest.id;h.accounts.ensureDevice(guest);
  const list=()=>h.extractionEntries.list(id,128),take=s=>h.extractionEntries.reserve(id,128,s);
  assert.deepEqual(list().map(s=>s.id),['starter']);
  const refused=take('starter');h.extractionEntries.reject(id,refused);
  assert.ok(take('starter'));h.extractionEntries.reject(id,refused);
  assert.equal(take('starter'),null);
  for(let i=1;i<=4;i++)assert.ok(h.champions.record(id,'win'+i,match(),0));
  const first=list();assert.equal(first.length,4);assert.equal(first[0].label,'Latest win');
  assert.equal(take('starter'),null);
  for(const s of first){assert.equal(s.modules,1);assert.ok(take(s.id));assert.equal(take(s.id),null);}
  h.close();h=openHistory(path);
  assert.ok(list().every(s=>s.used));
  assert.ok(h.champions.record(id,'fresh',match(),0));
  const fresh=list().filter(s=>!s.used);
  assert.equal(fresh.length,1);assert.equal(take(first[0].id),null);
  assert.ok(take(fresh[0].id));
  assert.equal(h.champions.accept(id,fresh[0].id,first[1].id),200);
  assert.equal(take(fresh[0].id),null);assert.ok(list().every(s=>s.used));
  assert.ok(h.extractionEntries.list(id,129).every(s=>!s.used));
  assert.ok(h.extractionEntries.reserve(id,129,fresh[0].id));
  for(const s of list())assert.ok(h.champions.discard(id,s.id));
  assert.deepEqual(list(),[]);assert.equal(h.extractionEntries.reserve(id,129,'starter'),null);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});
