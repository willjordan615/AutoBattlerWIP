import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {championBot,qualifyChampionBots,openChampionBots} from '../server/champions-bots.js';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {makeChassis} from '../src/simulation.js';
const fixture=(ids)=>({botId:ids[0],squad:[makeChassis('rogue')],rounds:10});
test('computer qualification actually plays a complete drafted ordinary match',()=>{
 const result=qualifyChampionBots([0,1,2,3],912345);
 assert.ok(result);assert.ok([0,1,2,3].includes(result.botId));assert.ok(result.rounds>1);
 assert.ok(result.squad.some(c=>c.modules.length>0));assert.ok(result.squad.length<=3);
 assert.deepEqual(championBot(0),championBot(0));assert.notEqual(championBot(0).name,championBot(1).name);
});
test('stable limits, persistent identities, settlement preserves build without rewards',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  const b=openChampionBots(db,{now:()=>1000,qualify:fixture});
  for(let i=0;i<500;i++){if(!b.trainOne().trained)break;}
  assert.equal(b.stats().ready,128);assert.equal(b.stats().entries,384);
  const selected=b.select(100);assert.equal(selected.length,100);assert.equal(new Set(selected.map(x=>x.bot_id)).size,100);
  const entry=selected[0];assert.equal(b.enter(entry.id),true);assert.equal(b.settle(entry.id,true),true);
  const preserved=b.select(1)[0];assert.equal(preserved.id,entry.id);assert.equal(preserved.squad,entry.squad);assert.equal(preserved.advanced,1);
  assert.equal(b.enter(entry.id),true);assert.equal(b.settle(entry.id,false),true);assert.ok(!b.select(128).some(x=>x.id===entry.id));
 }finally{db.close();}
});
test('human nominees take precedence in a 100-team field; computer roster survives restart and abort',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ab-bot-field-')),path=join(dir,'db.sqlite');let h=openHistory(path,{now:()=>1000});h.close();
 const db=new DatabaseSync(path);const bots=openChampionBots(db,{now:()=>1000,qualify:fixture});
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
