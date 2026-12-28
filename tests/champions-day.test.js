import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {roundRobin,simulateChampionSeries,championBattle,championRoundWinner,SERIES_SLOT_MS,ROUND_SLOT_MS} from '../src/champions-match.js';
import {makeChassis,tick,STEP} from '../src/simulation.js';
import {openHistory} from '../server/history.js';
import {championSchedule,startChampionScheduler,weeklyChampionWindow} from '../server/champions-scheduler.js';
import {EventEmitter} from 'node:events';
import {createGuests} from '../server/guest.js';
const key='test-key-not-for-production-0000000000000';
const build=(type)=>({name:type,squad:[makeChassis(type)]});
function victory(type){return {phase:'finished',players:[{...build(type),hp:1},{hp:0},{hp:0},{hp:0}],history:[{round:1,ranking:[0,1,2,3],remaining:[1,0,0,0],combatReport:[]}]};}
test('100 entrants: each pair once, no concurrent team collision, ten lanes, fits day',()=>{
 const schedule=roundRobin(100),pairs=new Set(),times=new Map(),counts=Array(100).fill(0);
 assert.equal(schedule.series.length,4950);assert.equal(schedule.durationMs,47520000);assert.ok(schedule.durationMs<86400000);
 for(const s of schedule.series){
  const k=[s.a,s.b].sort((a,b)=>a-b).join(':');assert.ok(!pairs.has(k));pairs.add(k);counts[s.a]++;counts[s.b]++;
  const used=times.get(s.offsetMs)||{seats:new Set(),lanes:new Set()};
  assert.ok(!used.seats.has(s.a)&&!used.seats.has(s.b)&&!used.lanes.has(s.lane));used.seats.add(s.a);used.seats.add(s.b);used.lanes.add(s.lane);times.set(s.offsetMs,used);
 }
 assert.ok(counts.every(n=>n===99));assert.equal(roundRobin(5).series.length,10);assert.equal(roundRobin(2).series.length,1);
});
test('best-of-three is deterministic, starts each combat fresh, browser reconstruction matches authoritative outcome',()=>{
 const teams=[build('rogue'),build('ranged')],before=structuredClone(teams),result=simulateChampionSeries(teams,1234);
 assert.deepEqual(result,simulateChampionSeries(teams,1234));assert.deepEqual(teams,before);assert.equal(result.wins[result.winner],2);
 assert.ok(result.rounds.length>=2&&result.rounds.length<=3);
 for(const r of result.rounds){
  const b=championBattle(teams,r);assert.ok(b.units.every(u=>u.hp===u.maxHp));
  for(let i=0;i<900;i++)if(tick(b,STEP)!==null)break;
  assert.equal(b.tick,r.ticks);assert.equal(championRoundWinner(b,r.tieSeat),r.winner);
 }
});
test('durable event reserves nominations, resumes batch, reveals on clock, follows owner and settles once',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ab-day-')),path=join(dir,'db.sqlite');let t=10000000,h=openHistory(path,{now:()=>t});
 try{
  const issuer=createGuests({key}),profiles=Array.from({length:4},()=>issuer.issue().profile);
  for(const [i,p] of profiles.entries()){
   h.accounts.ensureDevice(p);h.champions.record(p.id,'source-'+i,victory(['rogue','bruiser','ranged','rogue'][i]),0);h.championsDay.activity(p.id);
   assert.equal(h.championsDay.nominate(p.id,h.champions.read(p.id).entries[0].id),true);
  }
  const start=t+10000,event=h.championsDay.prepare('2026-12-12',start,1);
  assert.equal(event.status,'building');assert.equal(h.champions.read(profiles[0].id).entries[0].state,'entered');
  assert.equal(h.champions.discard(profiles[0].id,h.champions.read(profiles[0].id).entries[0].id),false);
  assert.equal(h.championsDay.view(profiles[0].id).active,false);
  const partial=h.championsDay.batch(event.id,{limit:1});assert.equal(partial.complete,false);h.close();h=openHistory(path,{now:()=>t});
  assert.equal(h.championsDay.prepare(event.id,start,1).status,'building');
  const completed=h.championsDay.batch(event.id);assert.equal(completed.complete,true);assert.equal(completed.published,true);
  assert.equal(h.championsDay.view(profiles[0].id).active,false);
  t=start;let v=h.championsDay.view(profiles[0].id);assert.equal(v.active,true);assert.equal(v.standings.every(r=>r.played===0),true);assert.ok(v.playback.teams.some(x=>x.seat===v.own));assert.equal(v.playback.round.number,1);assert.equal(v.playback.round.winner,undefined);
  assert.ok(v.playback.teams.every(x=>x.account_id===undefined));assert.deepEqual(v.playback.score,[0,0]);
  t+=ROUND_SLOT_MS;v=h.championsDay.view(profiles[0].id);assert.equal(v.playback.score.reduce((a,b)=>a+b,0),1);assert.ok(v.standings.every(r=>r.played===0));
  t=start+SERIES_SLOT_MS;v=h.championsDay.view(profiles[0].id);assert.ok(v.standings.every(r=>r.played===1));
  const featured=h.championsDay.view(null);assert.ok(featured.playback.teams.some(team=>team.seat===featured.standings[0].seat));
  const otherLane=featured.lanes.find(l=>l!==featured.playback.lane);assert.equal(h.championsDay.view(null,otherLane).playback.lane,otherLane);
  const otherTeam=featured.liveMatches.find(m=>m.lane===otherLane).seats[0];
  const watched=h.championsDay.view(profiles[0].id,null,otherTeam);assert.equal(watched.followed,otherTeam);assert.ok(watched.playback.teams.some(x=>x.seat===otherTeam));
  assert.ok(watched.liveMatches.every(m=>!Object.hasOwn(m,'result')&&!Object.hasOwn(m,'winner')));
  t=start+2*SERIES_SLOT_MS-1;const late=h.championsDay.view(null);assert.ok(late.liveMatches.every(m=>m.finished));assert.equal(late.active,true);
  assert.equal(h.championsDay.settle(event.id),false);t=event.ends;assert.equal(h.championsDay.settleDue(),true);assert.equal(h.championsDay.settleDue(),false);
  assert.equal(profiles.reduce((n,p)=>n+h.champions.read(p.id).entries.length,0),4);
  for(const p of profiles){const result=h.championsDay.latestCompleted(p.id);assert.equal(result.standings.length,4);assert.ok(result.placement>=1);assert.equal(h.champions.read(p.id).entries[0].state,'eligible');assert.equal(result.rewarded,result.placement===1);assert.equal(h.championsDay.rewards(p.id).length,result.rewarded?1:0);if(result.rewarded){const reward=h.championsDay.rewards(p.id)[0],offer=reward.offers[0],target=offer.targets[0],before=h.champions.read(p.id).entries[0].squad;assert.equal(h.championsDay.claim(profiles.find(x=>x.id!==p.id).id,reward.eventId,reward.entryId,offer.key,target.slot,target.passiveSlot),false);assert.equal(h.championsDay.claim(p.id,reward.eventId,reward.entryId,offer.key,99,target.passiveSlot),false);assert.equal(h.championsDay.claim(p.id,reward.eventId,reward.entryId,offer.key,target.slot,target.passiveSlot),true);assert.notDeepEqual(h.champions.read(p.id).entries[0].squad,before);assert.equal(h.championsDay.claim(p.id,reward.eventId,reward.entryId,offer.key,target.slot,target.passiveSlot),false);}}
  const records=profiles.map(p=>{const result=h.championsDay.latestCompleted(p.id),r=result.standings[result.placement-1];return [{eventId:event.id,wins:r.wins,played:r.played,placement:result.placement}];});
  for(const [i,p] of profiles.entries())assert.deepEqual(h.champions.read(p.id).entries[0].contestBadges,records[i]);
  for(const [i,p] of profiles.entries()){const honor=h.championsDay.accountHonors(p.id);assert.equal(honor.latest.placement,records[i][0].placement);assert.deepEqual(honor.records,records[i]);assert.equal(h.championsDay.latestContestPlacement(p.id),records[i][0].placement);assert.equal(Object.values(honor.totals).reduce((a,b)=>a+b,0),1);}
  // Simulate an upgrade of a database whose contest settled before badges existed.
  h.close();const legacy=new DatabaseSync(path);legacy.exec('DROP TABLE champion_contest_badges;DROP TABLE champion_account_honors;DROP TABLE champion_honor_events');legacy.close();h=openHistory(path,{now:()=>t});
  for(const [i,p] of profiles.entries())assert.deepEqual(h.champions.read(p.id).entries[0].contestBadges,records[i]);
  h.close();h=openHistory(path,{now:()=>t});
  for(const [i,p] of profiles.entries()){assert.deepEqual(h.champions.read(p.id).entries[0].contestBadges,records[i]);assert.equal(h.championsDay.accountHonors(p.id).latest.placement,records[i][0].placement);assert.equal(Object.values(h.championsDay.accountHonors(p.id).totals).reduce((a,b)=>a+b,0),1);}
  // Upgrade an intermediate badge schema without placement, preserving exact historical results.
  h.close();const intermediate=new DatabaseSync(path);intermediate.exec('ALTER TABLE champion_contest_badges DROP COLUMN placement');intermediate.close();h=openHistory(path,{now:()=>t});
  for(const [i,p] of profiles.entries())assert.deepEqual(h.champions.read(p.id).entries[0].contestBadges,records[i]);
  // Upgrade the previously deployed account-honor schema, recovering the actual scores.
  h.close();const accountLegacy=new DatabaseSync(path);accountLegacy.exec('ALTER TABLE champion_account_honors DROP COLUMN played;ALTER TABLE champion_account_honors DROP COLUMN wins');accountLegacy.close();h=openHistory(path,{now:()=>t});
  for(const [i,p] of profiles.entries())assert.deepEqual(h.championsDay.accountHonors(p.id).records,records[i]);
  // The same squads can earn another independent contest badge.
  for(const p of profiles)assert.equal(h.championsDay.nominate(p.id,h.champions.read(p.id).entries[0].id),true);
  const next=h.championsDay.prepare('2026-12-19',t+10000,1);assert.equal(h.championsDay.batch(next.id).published,true);
  t=next.ends;assert.equal(h.championsDay.settleDue(),true);
  for(const [i,p] of profiles.entries()){const result=h.championsDay.latestCompleted(p.id),r=result.standings[result.placement-1];records[i].push({eventId:next.id,wins:r.wins,played:r.played,placement:result.placement});assert.deepEqual(h.champions.read(p.id).entries[0].contestBadges,records[i]);}
  for(const [i,p] of profiles.entries()){const honor=h.championsDay.accountHonors(p.id);assert.equal(honor.latest.placement,records[i][1].placement);assert.deepEqual(honor.records,[...records[i]].reverse());assert.equal(Object.values(honor.totals).reduce((a,b)=>a+b,0),2);}
  t+=8*86400000;h.championsDay.settleDue();assert.equal(h.championsDay.latestCompleted(profiles[0].id),null);
  for(const [i,p] of profiles.entries())assert.deepEqual(h.champions.read(p.id).entries[0].contestBadges,records[i]);
  // An account honor survives squad retirement and even receipt deletion. Only recorded contest results are exposed through opted-in recognition lookup.
  const retired=profiles[0],beforeHonor=h.championsDay.accountHonors(retired.id),retiredId=h.champions.read(retired.id).entries[0].id;
  assert.equal(h.champions.discard(retired.id,retiredId),true);assert.deepEqual(h.championsDay.accountHonors(retired.id),beforeHonor);
  h.close();const oldDb=new DatabaseSync(path);oldDb.exec('PRAGMA foreign_keys=ON');oldDb.prepare('DELETE FROM champion_stable WHERE id=?').run(retiredId);oldDb.close();h=openHistory(path,{now:()=>t});
  assert.deepEqual(h.championsDay.accountHonors(retired.id),beforeHonor);h.recognition.setPrivate(retired.id,false);const handle=h.recognition.publicProfileHandle(retired.id);assert.deepEqual(h.recognition.publicProfile(handle).championHonors,beforeHonor);h.recognition.setPrivate(retired.id,true);assert.equal(h.recognition.publicProfile(handle),null);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});
test('failed unpublished batch can be aborted and slots restored',()=>{
 let t=1000;const h=openHistory(':memory:',{now:()=>t});
 try{
  const issuer=createGuests({key}),ps=[issuer.issue().profile,issuer.issue().profile];
  for(const [i,p] of ps.entries()){h.accounts.ensureDevice(p);h.champions.record(p.id,'m'+i,victory('rogue'),0);h.championsDay.activity(p.id);h.championsDay.nominate(p.id,h.champions.read(p.id).entries[0].id);}
  h.championsDay.prepare('2026-12-12',2000,1);t=2001;assert.equal(h.championsDay.batch('2026-12-12').published,false);assert.equal(h.championsDay.abort('2026-12-12'),true);
  assert.ok(ps.every(p=>h.champions.read(p.id).entries[0].state==='eligible'));
 }finally{h.close();}
});

test('optional scheduler is disabled by default and launches exactly one worker only within configured window',()=>{
 assert.equal(championSchedule({}),null);
 assert.throws(()=>championSchedule({CHAMPIONS_BATCH_AT:'2026-12-12T02:00:00Z'}));
 const config=championSchedule({CHAMPIONS_BATCH_AT:'2026-12-12T02:00:00Z',CHAMPIONS_START_AT:'2026-12-12T04:00:00Z',CHAMPIONS_ADVANCE_COUNT:'10'});
 let calls=0,child;
 const launch=args=>{calls++;assert.deepEqual(args,['2026-12-12','2026-12-12T04:00:00Z','10']);child=new EventEmitter();child.kill=()=>{};return child;};
 const stop=startChampionScheduler({status:()=>null},{config,now:()=>config.batchAt,launch});assert.equal(calls,1);child.emit('exit',0);stop();
 const stop2=startChampionScheduler({status:()=> 'ready'},{config,now:()=>config.batchAt,launch});stop2();assert.equal(calls,1);
 const stop3=startChampionScheduler({status:()=>null},{config,now:()=>config.startAt,launch});stop3();assert.equal(calls,1);
});

test('weekly Champions capture is Sunday 08:00 UTC with playback from 11:00 UTC',()=>{
 const config=championSchedule({CHAMPIONS_WEEKLY:'true',CHAMPIONS_ADVANCE_COUNT:'10',CHAMPIONS_START_AT:'',CHAMPIONS_BATCH_AT:''});
 assert.deepEqual(config,{weekly:true,advanceCount:10});
 assert.throws(()=>championSchedule({CHAMPIONS_WEEKLY:'true'}));
 assert.throws(()=>championSchedule({CHAMPIONS_WEEKLY:'true',CHAMPIONS_ADVANCE_COUNT:'10',CHAMPIONS_START_AT:'2027-01-03T11:00:00Z'}));
 const sunday=Date.parse('2027-01-03T08:00:00Z'),window=weeklyChampionWindow(sunday,10);
 assert.equal(window.batchAt,sunday);assert.equal(window.start,'2027-01-03T11:00:00.000Z');
 assert.equal(weeklyChampionWindow(Date.parse('2027-01-04T08:00:00Z'),10),null);
 assert.equal(weeklyChampionWindow(Date.parse('2027-07-04T10:00:00Z'),10).start,'2027-07-04T11:00:00.000Z');
 const calls=[],launch=args=>{calls.push(args);const c=new EventEmitter();c.kill=()=>{};return c;};
 function check(t,status=null){
  const store={status:()=>status,pendingWeekly:()=>status==='building'?window.id:null};
  startChampionScheduler(store,{config,now:()=>t,launch})();
 }
 check(sunday-1);check(sunday+10000);check(sunday+20000,'ready');
 assert.deepEqual(calls,[[window.id,window.start,'10','weekly']]);
 // A restart can launch a missed capture using the same timestamped cutoff.
 check(window.startAt+3600000);
 assert.deepEqual(calls[1],calls[0]);
 check(window.startAt+3600000,'building');
 check(sunday+86400000,'building');
 assert.deepEqual(calls.slice(2),[['resume-weekly',window.id],['resume-weekly',window.id]]);
});

for(const late of [false,true])test('weekly field persists and plays in full after '+(late?'a late restart':'early completion'),()=>{
 const dir=mkdtempSync(join(tmpdir(),'weekly-')),path=join(dir,'history.sqlite');
 let t=Date.parse('2027-01-03T08:00:00Z'),h=openHistory(path,{now:()=>t});
 const {id,startAt}=weeklyChampionWindow(t,1);
 try{
  const issuer=createGuests({key});
  function nominate(i){
   const p=issuer.issue().profile;
   h.accounts.ensureDevice(p);
   h.champions.record(p.id,'weekly-'+i,victory(['rogue','bruiser','ranged','rogue'][i]),0);
   h.championsDay.activity(p.id);
   assert.equal(h.championsDay.nominate(p.id,h.champions.read(p.id).entries[0].id),true);
   return p.id;
  }
  for(let i=0;i<3;i++)nominate(i);
  const day=h.championsDay,event=day.prepare(id,startAt,1,{weekly:true});
  assert.equal(day.pendingWeekly(),id);
  assert.equal(day.batch(id,{limit:1}).complete,false);
  t+=600000;
  const nextWeek=nominate(3);
  h.close();t=startAt+(late?4500000:-60000);
  h=openHistory(path,{now:()=>t});
  const resumed=h.championsDay;
  assert.equal(resumed.pendingWeekly(),id);assert.equal(resumed.view(null).active,false);
  assert.deepEqual(resumed.batch(id),{simulated:2,complete:true,published:true});
  assert.equal(resumed.pendingWeekly(),null);
  if(!late){assert.equal(resumed.view(null).active,false);t=startAt;}
  const v=resumed.view(nextWeek);
  assert.equal(v.active,true);assert.equal(v.own,null);assert.equal(v.standings.length,3);
  assert.ok(resumed.nomination(nextWeek));
  assert.equal(v.playback.starts,t);assert.equal(v.playback.round.number,1);
  assert.equal(v.ends-t,event.ends-event.starts);
  t=v.ends-1;assert.equal(resumed.settleDue(),false);
  t++;assert.equal(resumed.settleDue(),true);assert.equal(resumed.settleDue(),false);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});

test('weekly skips even a stocked AI field and retains a late nomination across restart',()=>{
 const dir=mkdtempSync(join(tmpdir(),'champ-skip-')),path=join(dir,'history.sqlite');
 let t=Date.parse('2027-01-03T08:00:00Z'),h=openHistory(path,{now:()=>t});
 const w=weeklyChampionWindow(t,3),weekly={weekly:true};
 try{
  const day=h.championsDay;
  for(let i=0;i<2;i++)day.bots.trainOne();
  assert.equal(day.prepare(w.id,w.startAt,3,weekly),null);
  assert.equal(day.status(w.id),null);assert.equal(day.bots.stats().ready,2);
  t+=1;
  const p=createGuests({key}).issue().profile;h.accounts.ensureDevice(p);
  h.champions.record(p.id,'late',victory('rogue'),0);
  const entry=h.champions.read(p.id).entries[0].id;
  assert.ok(day.nominate(p.id,entry));
  h.close();t=w.startAt+3600000;h=openHistory(path,{now:()=>t});
  assert.equal(h.championsDay.prepare(w.id,w.startAt,3,weekly),null);
  assert.equal(h.championsDay.nomination(p.id),entry);
  t=w.batchAt+7*86400000;
  const next=weeklyChampionWindow(t,3);
  const e=h.championsDay.prepare(next.id,next.startAt,3,weekly);
  assert.equal(e.ends-e.starts,roundRobin(3).durationMs);
  assert.equal(h.champions.read(p.id).entries[0].state,'entered');
  assert.equal(h.championsDay.nomination(p.id),null);
 }finally{h.close();rmSync(dir,{recursive:true,force:true});}
});

test('one nomination runs without recent activity or ready bots, even on late startup',()=>{
 let t=Date.parse('2027-01-03T07:59:59Z');
 const h=openHistory(':memory:',{now:()=>t}),w=weeklyChampionWindow(t,3);
 try{
  const p=createGuests({key}).issue().profile,day=h.championsDay;
  h.accounts.ensureDevice(p);h.champions.record(p.id,'one',victory('bruiser'),0);
  const entry=h.champions.read(p.id).entries[0].id;
  assert.ok(day.nominate(p.id,entry));assert.equal(day.bots.stats().ready,0);
  t=w.startAt+600000;
  const e=day.prepare(w.id,w.startAt,3,{weekly:true});
  assert.equal(e.ends-e.starts,SERIES_SLOT_MS);
  assert.equal(day.batch(w.id).published,true);
  const live=day.view(p.id);
  assert.equal(live.own,0);assert.equal(live.standings.length,2);
  t=live.ends;assert.ok(day.settleDue());
  assert.equal(day.rewards(p.id).length,1);
  assert.ok(day.nominate(p.id,entry));
  t=w.batchAt+7*86400000;
  const next=weeklyChampionWindow(t,3);
  assert.ok(day.prepare(next.id,next.startAt,3,{weekly:true}));
  assert.equal(day.rewards(p.id)[0].locked,true);
 }finally{h.close();}
});
