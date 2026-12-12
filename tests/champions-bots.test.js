import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {championBot,openChampionBots} from '../server/champions-bots.js';
import {constructChampionBuild,CHAMPION_ARCHETYPES,COMPUTER_DRAFT_MIN,COMPUTER_DRAFT_MAX,championRosterSize} from '../server/champions-builds.js';
import {simulateChampionSeries} from '../src/champions-match.js';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {makeChassis} from '../src/simulation.js';
const fixture=(profile)=>({botId:profile.id,squad:Array.from({length:championRosterSize(profile.id)},()=>makeChassis('rogue')),rounds:9});
test('designed opponents use legal bounded picks, stable archetypes and learned variation',()=>{
 const generated=CHAMPION_ARCHETYPES.map((_,i)=>constructChampionBuild(championBot(i),912345+i,{size:3}));
 assert.equal(new Set(generated.map(b=>b.archetype)).size,CHAMPION_ARCHETYPES.length);
 for(const [i,b] of generated.entries()){
  assert.equal(b.botId,i);assert.equal(b.squad.length,3);assert.ok(b.picks.length>=COMPUTER_DRAFT_MIN&&b.picks.length<=COMPUTER_DRAFT_MAX);
  assert.equal(b.picks.filter(p=>['bruiser','rogue','ranged'].includes(p.key)).length,2);
  assert.ok(b.squad.every(c=>c.passives.length<=2));
  for(const [slot,key] of CHAMPION_ARCHETYPES[i].core)assert.ok(b.squad[slot].passives.includes(key)||b.squad[slot].mods[key]>0||b.squad[slot].tactics?.[key]>0);
 }
 assert.deepEqual(generated[0],constructChampionBuild(championBot(0),912345,{size:3}));
 assert.notDeepEqual(generated[0].squad,constructChampionBuild(championBot(0),912346,{size:3}).squad);
 for(let i=0;i<generated.length;i+=2){
  const r=simulateChampionSeries([{name:'A',squad:generated[i].squad},{name:'B',squad:generated[i+1].squad}],123+i);assert.equal(r.wins[r.winner],2);
 }
});
test('solo and duo variants preserve legal cores and modest budgets',()=>{
 const distribution=[0,0,0];
 for(let id=0;id<100;id++)distribution[championRosterSize(id)-1]++;
 assert.deepEqual(distribution,[10,70,20]);
 for(const size of [1,2])for(let id=0;id<CHAMPION_ARCHETYPES.length;id++){
  const b=constructChampionBuild(championBot(id),12121+id,{size});
  assert.equal(b.squad.length,size);
  assert.equal(b.picks.filter(p=>['bruiser','rogue','ranged'].includes(p.key)).length,size-1);
  assert.ok(b.picks.length>=9&&b.picks.length<=11);
  assert.ok(b.picks.every(p=>p.slot<size));
  for(const [slot,key] of b.core)assert.ok(b.squad[slot].passives.includes(key)||b.squad[slot].mods[key]>0||b.squad[slot].tactics?.[key]>0);
 }
});
test('stable limits, persistent identities, settlement preserves build without rewards',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  const b=openChampionBots(db,{now:()=>1000,generate:fixture});
  for(let i=0;i<500;i++){if(!b.trainOne().trained)break;}
  assert.equal(b.stats().ready,128);assert.equal(b.stats().entries,384);
  const selected=b.select(100);assert.equal(selected.length,100);assert.equal(new Set(selected.map(x=>x.bot_id)).size,100);assert.deepEqual([1,2,3].map(n=>selected.filter(e=>JSON.parse(e.squad).length===n).length),[10,70,20]);
  const entry=selected[0];assert.equal(b.enter(entry.id),true);assert.equal(b.settle(entry.id,true),true);
  const preserved=b.select(128)[0];assert.equal(preserved.id,entry.id);assert.equal(preserved.squad,entry.squad);assert.equal(preserved.advanced,1);
  assert.equal(b.enter(entry.id),true);assert.equal(b.settle(entry.id,false),true);assert.ok(!b.select(128).some(x=>x.id===entry.id));
 }finally{db.close();}
});
test('human nominees take precedence in a 100-team field; computer roster survives restart and abort',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ab-bot-field-')),path=join(dir,'db.sqlite');let h=openHistory(path,{now:()=>1000});h.close();
 const db=new DatabaseSync(path);const bots=openChampionBots(db,{now:()=>1000,generate:fixture});
 for(let i=0;i<110;i++)bots.trainOne();assert.equal(bots.stats().ready,110);db.close();
 h=openHistory(path,{now:()=>1000});
 try{
  const p=createGuests({key:'test-key-not-for-production-0000000000000'}).issue().profile;h.accounts.ensureDevice(p);
  const m={phase:'finished',players:[{hp:1,squad:[makeChassis('rogue')]},{hp:0},{hp:0},{hp:0}],history:[{round:1,ranking:[0,1,2,3],remaining:[1,0,0,0],combatReport:[]}]};
  h.champions.record(p.id,'m',m,0);const id=h.champions.read(p.id).entries[0].id;h.championsDay.activity(p.id);h.championsDay.nominate(p.id,id);
  const e=h.championsDay.prepare('2026-12-13',2000,10,{fieldSize:100});
  assert.equal(e.ends-e.starts,47520000);assert.equal(h.champions.read(p.id).entries[0].state,'entered');assert.equal(h.championsDay.bots.stats().ready,11);
  assert.equal(h.championsDay.abort(e.id),true);assert.equal(h.championsDay.bots.stats().ready,110);assert.equal(h.champions.read(p.id).entries[0].state,'eligible');
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});
test('mixed field publishes uniform public roster, never assigns spectator ownership to a computer',()=>{
 let t=1000;const h=openHistory(':memory:',{now:()=>t});
 try{
  for(let i=0;i<2;i++)h.championsDay.bots.trainOne();
  const e=h.championsDay.prepare('2026-12-13',2000,1,{fieldSize:2});
  assert.equal(h.championsDay.batch(e.id).published,true);t=e.starts;
  const v=h.championsDay.view(null);assert.equal(v.own,null);assert.equal(v.standings.length,2);
  assert.ok(v.standings.every(r=>!Object.hasOwn(r,'ai')&&!Object.hasOwn(r,'bot_id')&&r.name!=='Former champion'));
  assert.ok(v.playback.teams.every(r=>!Object.hasOwn(r,'bot_id')&&!Object.hasOwn(r,'ai')));
  t=e.ends;assert.equal(h.championsDay.settleDue(),true);assert.equal(h.championsDay.bots.stats().entries,1);assert.equal(h.championsDay.bots.select(1)[0].advanced,1);
 }finally{h.close();}
});
