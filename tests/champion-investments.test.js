import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join as path} from 'node:path';
import {tmpdir} from 'node:os';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {createApp} from '../server/index.js';
import {activePicks,drawCost} from '../server/champion-investments.js';
import {makeChassis,ARENAS,tick,STEP} from '../src/simulation.js';
import {assign,catalog,legal} from '../src/headless.js';
import {previewDraftAssignment} from '../src/draft-assignment-preview.js';
import {championBattle} from '../src/champions-match.js';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {createMenuEncounter} from '../src/browser/menu-encounter.js';

const card=key=>catalog.find(c=>c.key===key);
function pick(squad,key,slot=0,utility=0){
 assert.ok(card(key),'Unknown test card '+key);
 const item={...card(key),uid:'pick'};
 assign({phase:'draft',players:[{hp:100,squad,stableDraft:true}],
  draft:{pool:[item],picks:[],order:[0],turn:0}},0,'pick',slot,utility);
}
function fixture(t,appOwnsHistory=false){
 const dir=mkdtempSync(path(tmpdir(),'stable-')),file=path(dir,'db.sqlite');
 let h=openHistory(file);
 t.after(()=>{if(!appOwnsHistory)h.close();rmSync(dir,{recursive:true,force:true});});
 const guests=createGuests({key:'local-investment-test-key-000000000000000'});
 const a=guests.issue(),b=guests.issue(),id=a.profile.id;
 h.accounts.ensureDevice(a.profile);h.accounts.ensureDevice(b.profile);
 const squad=['bruiser','ranged','rogue'].map(makeChassis);
 for(let i=0;i<8;i++)pick(squad,'piercing');
 const match={phase:'finished',players:[{hp:5,squad},{hp:0},{hp:0},{hp:0}],
  history:[{ranking:[0,1,2,3],remaining:[5,0,0,0],combatReport:[]}]};
 assert.ok(h.champions.record(id,'first',match,0));
 const entry=h.champions.read(id).entries[0];
 return {get h(){return h;},id,guests,a,b,entry,match,file,reopen(){h.close();h=openHistory(file);}};
}
test('only currently active stacks, morphology and recruits determine the price',()=>{
 assert.deepEqual([0,1,8,10,11,12,14,16,18,20,24,30].map(drawCost),[5000,5000,5000,5000,6000,7000,8750,10000,11000,12000,13750,15500]);
 const s=[makeChassis('rogue')];
 assert.equal(activePicks(s),0);assert.ok(drawCost(0)>0);
 for(const key of ['dash','dash','dodge','growth','shrink','piercing','piercing','bruiser'])pick(s,key);
 assert.equal(activePicks(s),7);
 pick(s,'hook',0,1);assert.equal(activePicks(s),7);
 pick(s,'intercept',0,0);assert.equal(activePicks(s),6);
 assert.equal(s[0].mods.dash,0);
});
test('paid boards charge once, persist, reject stale quotes and survive a failed claim',t=>{
 const f=fixture(t),{id,entry,b}=f,e=entry.id;
 assert.equal(entry.draftCount,10);assert.equal(entry.drawCost,5000);
 const buy=(cost=5000)=>f.h.championsDay.buyDraw(id,e,0,cost);
 assert.equal(buy(),false);
 f.h.extractionBank.record(id,'loot',100000,{});
 assert.equal(buy(1),false);
 assert.equal(buy(40000),false);
 assert.equal(f.h.championsDay.buyDraw(b.profile.id,e,0,5000),false);
 assert.equal(buy(),true);assert.equal(buy(),false);
 assert.equal(f.h.champions.discard(id,e),false);
 for(let i=0;i<3;i++)assert.ok(f.h.champions.record(id,'next'+i,f.match,0));
 const {candidate}=f.h.champions.read(id);
 assert.equal(f.h.champions.accept(id,candidate.id,e),404);
 assert.equal(f.h.championsDay.buyDraw(id,candidate.id,0,5000),false);
 const [r]=f.h.championsDay.rewards(id);
 assert.ok(r.paid);assert.equal(r.offers.length,4);
 assert.equal(new Set(r.offers.map(o=>o.key)).size,4);
 f.reopen();
 assert.deepEqual(f.h.championsDay.rewards(id),[r]);
 assert.equal(f.h.extractionBank.record(id,'loot',100000,{}).total,95000);
 const o=r.offers[0],target=o.targets[0],args=[r.eventId,e,o.key,target.slot,target.passiveSlot];
 assert.equal(f.h.championsDay.claim(b.profile.id,...args),false);
 assert.equal(f.h.championsDay.claim(id,r.eventId,e,o.key,99,0),false);
 assert.ok(f.h.championsDay.claim(id,...args));
 assert.equal(f.h.championsDay.claim(id,...args),false);
 assert.equal(buy(),false);
 const upgraded=f.h.champions.read(id).entries.find(x=>x.id===e);
 assert.equal(upgraded.draftCount,11);assert.equal(upgraded.draftRevision,1);
 assert.equal(f.h.extractionBank.read(id).total,95000);
});
test('free recruits above three join the stable, its preview, Champions Day and the next Extraction squad',t=>{
 const f=fixture(t),{id,entry}=f;
 const recruit=card('bruiser'),player={hp:100,squad:entry.squad};
 assert.equal(legal(player,recruit),false);
 assert.equal(previewDraftAssignment({...player,stableDraft:true},recruit).squadSize,4);
 const db=new DatabaseSync(f.file);
 db.prepare('INSERT INTO champion_rewards(event_id,entry_id,offers) VALUES(?,?,?)').run('2027-01-03',entry.id,'["bruiser"]');
 db.close();
 assert.ok(f.h.championsDay.claim(id,'2027-01-03',entry.id,'bruiser',0,0));
 const upgraded=f.h.champions.read(id).entries[0];
 assert.equal(upgraded.squad.length,4);assert.equal(upgraded.draftCount,11);
 assert.equal(f.h.extractionBank.read(id).total,0);
 const d=f.h.extractionEntries.reserve(id,128,entry.id),w=createWorld(128);
 const party=join(w,id,{goal:w.world.sites.find(s=>s.kind==='start').id},null,d);
 advance(w,0);assert.equal(party.team.length,4);
 assert.equal(f.h.extractionEntries.reserve(id,128,entry.id),null);
 assert.equal(createMenuEncounter(upgraded.squad,5,null,null,true).battle.units.filter(u=>u.owner===0).length,4);
 const team=structuredClone(upgraded);while(team.squad.length<12)pick(team.squad,'rogue');
 for(let arena=0;arena<ARENAS.length;arena++){
  const battle=()=>championBattle([team,team],{arena,seed:17,number:1});
  const a=battle(),b=battle();
  assert.equal(new Set(a.units.map(u=>u.x+','+u.y)).size,24);
  for(let i=0;i<6;i++){tick(a,STEP);tick(b,STEP);}
  const positions=r=>r.units.map(u=>[u.x,u.y,u.hp]);
  assert.deepEqual(positions(a),positions(b));
 }
});
test('the stable API rejects forged prices and concurrent duplicate purchases',async t=>{
 const {h,id,a,b,guests,entry}=fixture(t,true);
 const server=createApp({history:h,guests});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/api/champions';
 async function request(body,who=a){
  const res=await fetch(base,{method:body?'POST':'GET',headers:{cookie:who.cookie.split(';')[0],'content-type':'application/json'},body:JSON.stringify(body)});
  return [res.status,await res.json()];
 }
 try{
  h.extractionBank.record(id,'receipt',80000,{});
  const payload={draw:entry.id,cost:5000,draftRevision:0};
  assert.equal((await request({...payload,cost:0}))[0],409);
  assert.equal((await request({...payload,cost:40000}))[0],409);
  assert.equal((await request(payload,b))[0],409);
  const results=await Promise.all([request(payload),request(payload)]);
  assert.deepEqual(results.map(r=>r[0]).sort(),[200,409]);
  const [,state]=await request(),[r]=state.rewards,o=r.offers[0];
  assert.equal(state.crowns,75000);assert.equal(r.offers.length,4);
  const {slot,passiveSlot}=o.targets[0];
  const [status,next]=await request({eventId:r.eventId,entryId:entry.id,module:o.key,slot,passiveSlot});
  assert.equal(status,200);assert.equal(next.crowns,75000);assert.deepEqual(next.rewards,[]);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('a paid fourth fighter can equip a replacement without increasing the price or reusing a quote',t=>{
 const f=fixture(t),{id,entry}=f,e=entry.id;
 f.h.extractionBank.record(id,'loot',500000,{});
 const db=new DatabaseSync(f.file);
 t.after(()=>db.close());
 const current=()=>f.h.champions.read(id).entries[0];
 function buyAndPick(key,slot){
  const {draftRevision,drawCost}=current();
  assert.ok(f.h.championsDay.buyDraw(id,e,draftRevision,drawCost));
  const [{eventId}]=f.h.championsDay.rewards(id);
  // Make the selected board reproducible without changing production randomness.
  db.prepare('UPDATE champion_rewards SET offers=? WHERE entry_id=? AND event_id=?')
   .run(JSON.stringify([key,'piercing','range','burning']),e,eventId);
  assert.ok(f.h.championsDay.claim(id,eventId,e,key,slot,0));
  assert.equal(f.h.championsDay.buyDraw(id,e,draftRevision,drawCost),false);
 }
 buyAndPick('rogue',0);
 assert.equal(current().squad.length,4);
 buyAndPick('dash',3);buyAndPick('dodge',3);
 const quote=current().drawCost;
 buyAndPick('hook',3);
 assert.deepEqual(current().squad[3].passives,['hook','dodge']);
 assert.equal(current().drawCost,quote);
});
