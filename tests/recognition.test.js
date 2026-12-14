import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {openRecognition} from '../server/recognition.js';
import {highlightText,createAchievementQueue,eligibleRivals} from '../src/browser/recognition-ui.js';
const DAY=86400000;
function fixture(t,championOptions={}){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,name TEXT NOT NULL)');
 const insert=db.prepare('INSERT INTO accounts VALUES(?,?)');
 for(const id of ['a','b','c'])insert.run(id,'Player '+id);
 let clock=1000;
 const r=openRecognition(db,{now:()=>clock,...championOptions});
 const players=[{name:'Player a',hp:1},{name:'Player b',hp:0},{name:'Player c',hp:0},{name:'Bot',hp:0}];
 const match={phase:'finished',players,history:[{round:1,ranking:[0,1,2,3],remaining:[3,2,1,0]},{round:2,ranking:[0,1,2],remaining:[2,1,0,0]},{round:3,ranking:[0,1],remaining:[1,0,0,0]}]};
 const participants=['a','b','c','guest'].map((id,seat)=>({id,seat,joinedAt:clock}));
 const record=(matchId='m1')=>r.record({matchId,match,participants});
 return {r,db,record,match,participants,advance:ms=>clock+=ms};
}
test('recognition defaults on for accounts and excludes guests, self, and opted-out players',t=>{
 const {r,record}=fixture(t);
 assert.equal(r.read('a').enabled,true);assert.equal(r.read('a').publicHighlights,true);
 assert.equal(r.read('guest').account,false);
 r.set('c',{enabled:false,publicHighlights:false});record();
 assert.deepEqual(r.read('a').recent.map(o=>o.name),['Player b']);
 assert.equal(r.read('c').recent.length,0);
 const handle=r.read('a').recent[0].handle;
 assert.equal(r.award('b',{handle,kind:'well-played'}).status,404);
 assert.equal(r.award('a',{handle,kind:'bad'}).status,400);
 assert.equal(r.award('a',{handle,kind:'well-played'}).status,200);
 assert.equal(r.read('b').honors['well-played'],1);
 assert.equal(r.award('a',{handle,kind:'clever-build'}).status,409);
 record();assert.equal(r.read('a').recent[0].kind,'well-played');
});
test('recent rivals are latest match only; repeat pairs cannot farm honors',t=>{
 const {r,record,advance}=fixture(t);record();
 let handle=r.read('a').recent[0].handle;
 assert.equal(r.award('a',{handle,kind:'clever-build'}).status,200);
 advance(100);record('m2');
 assert.equal(r.award('a',{handle,kind:'well-played'}).status,404);
 handle=r.read('a').recent[0].handle;
 assert.equal(r.award('a',{handle,kind:'well-played'}).status,429);
 advance(DAY);assert.equal(r.read('a').recent.length,0);
 assert.equal(r.award('a',{handle,kind:'well-played'}).status,404);
 assert.equal(r.read('b').honors['clever-build'],1);
});
test('public highlight opt-out is separate; full opt-out deletes honors and eligibility',t=>{
 const {r,record}=fixture(t);record();
 assert.ok(r.feed().some(h=>h.name==='Player a'));
 r.set('a',{enabled:true,publicHighlights:false});
 assert.equal(r.feed().some(h=>h.name==='Player a'),false);
 const handle=r.read('b').recent.find(o=>o.name==='Player a').handle;
 assert.equal(r.award('b',{handle,kind:'worthy-rival'}).status,200);
 assert.equal(r.read('a').honors['worthy-rival'],1);
 r.set('a',{enabled:false,publicHighlights:false});
 assert.equal(r.read('a').honors['worthy-rival'],0);
 assert.equal(r.read('a').recent.length,0);
 assert.equal(r.award('b',{handle,kind:'worthy-rival'}).status,404);
});
test('account removal cascades; public feed contains only display aliases and verified achievements',t=>{
 const {r,db,record,advance}=fixture(t);record();
 assert.ok(r.feed().every(h=>Object.keys(h).sort().join(',')==='kind,name,value'));
 assert.ok(r.feed().every(h=>highlightText(h)));
 db.prepare('DELETE FROM accounts WHERE id=?').run('a');
 assert.equal(r.read('a').account,false);assert.equal(r.feed().some(h=>h.name==='Player a'),false);
 assert.equal(r.read('b').recent.some(o=>o.name==='Player a'),false);
 advance(DAY);assert.deepEqual(r.feed(),[]);
});
test('unfinished matches never generate recognition',t=>{
 const {r,match,record}=fixture(t);match.phase='draft';assert.equal(record(),false);assert.deepEqual(r.read('a').recent,[]);assert.deepEqual(r.feed(),[]);
});

test('ordinary victories and three-round streaks do not populate the achievement ticker',t=>{
 const {r,match,record}=fixture(t);
 match.players[0].hp=42;
 match.history=Array.from({length:10},(_,i)=>({round:i+1,ranking:i%2?[0,1,2,3]:[3,0,1,2],remaining:i===9?[42,0,0,0]:[42,20,20,20]}));
 record();
 assert.deepEqual(r.feed(),[]);
});
test('one-HP victories and five-round streaks qualify independently of quick victories',t=>{
 const {r,match,record}=fixture(t);
 match.history=Array.from({length:10},(_,i)=>({round:i+1,ranking:i<5?[3,0,1,2]:[0,3,1,2],remaining:i===9?[1,0,0,0]:[42,20,20,20]}));
 record();
 assert.equal(r.feed().find(x=>x.name==='Player a')?.kind,'close-victory');
 assert.equal(r.feed().some(x=>x.kind==='victory'),false);
});
test('ticker only queues verified text once and drops withdrawn pending highlights',()=>{
 const q=createAchievementQueue(),a={name:'MellowHeron',kind:'victory',value:8},b={name:'Player B',kind:'round-streak',value:5};
 assert.equal(q.take(),null);
 q.replace([a,a,b,{name:'Other',kind:'unknown'}]);
 assert.equal(q.take(),highlightText(a));
 q.replace([a]);assert.equal(q.take(),null);
 q.replace([a,b]);assert.equal(q.take(),highlightText(b));assert.equal(q.take(),null);
 q.replace([a,b]);assert.equal(q.take(),null);
});

test('public commendations stack by recipient and kind without revealing senders',t=>{
 const {r,record,advance}=fixture(t);record();
 for(const id of ['a','c']){
  const handle=r.read(id).recent.find(o=>o.name==='Player b').handle;
  assert.equal(r.award(id,{handle,kind:'well-played'}).status,200);
 }
 assert.deepEqual(r.feed().find(h=>h.kind==='props-well-played'),{name:'Player b',kind:'props-well-played',value:2});
 assert.equal(highlightText(r.feed().find(h=>h.kind==='props-well-played')),'Player b received 2 GGs.');
 r.set('b',{enabled:true,publicHighlights:false});
 assert.equal(r.feed().some(h=>h.name==='Player b'),false);
 assert.equal(r.read('b').honors['well-played'],2);
 advance(DAY);assert.deepEqual(r.feed(),[]);
});
test('legacy highlight schema upgrades without losing existing entries',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,name TEXT NOT NULL); INSERT INTO accounts VALUES('a','Player a'); CREATE TABLE recognition_highlights(account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,kind TEXT NOT NULL CHECK(kind IN('victory','close-victory','round-streak')),value INTEGER NOT NULL,achieved_at INTEGER NOT NULL,PRIMARY KEY(account_id,kind)); INSERT INTO recognition_highlights VALUES('a','victory',7,1000)");
 const r=openRecognition(db,{now:()=>2000});
 assert.deepEqual(r.feed(),[{name:'Player a',kind:'victory',value:7}]);
 db.prepare('INSERT INTO recognition_highlights VALUES(?,?,?,?)').run('a','solo-victory',7,2000);
 assert.ok(r.feed().some(h=>h.kind==='solo-victory'));
});
test('local courtyard announcements survive public refresh without being sent to server',()=>{
 const q=createAchievementQueue();q.add({kind:'courtyard',value:60});q.replace([]);
 assert.equal(q.take(),'Your company defeated 60 Withered in the courtyard.');
 q.add({kind:'courtyard',value:60});assert.equal(q.take(),null);
});

test('public profile and sender attribution require explicit opt-in; privacy revokes links and attribution',t=>{
 const {r,record,advance}=fixture(t);record();
 assert.equal(r.read('a').private,true);
 r.setPrivate('a',false);r.setPrivate('b',false);
 const handle=r.feed().find(h=>h.name==='Player a').profile;
 assert.equal(r.publicProfile(handle).name,'Player a');
 for(const id of ['a','c'])assert.equal(r.award(id,{handle:r.read(id).recent.find(o=>o.name==='Player b').handle,kind:'well-played'}).status,200);
 let event=r.feed().find(h=>h.kind==='props-well-played');
 assert.deepEqual(event.senders,[{name:'Player a',profile:handle}]);
 assert.equal(highlightText(event),'Player b received 2 GGs from Player a, a private player.');
 assert.equal(r.publicProfile(event.profile).honors['well-played'],2);
 r.setPrivate('a',true);assert.equal(r.publicProfile(handle),null);
 event=r.feed().find(h=>h.kind==='props-well-played');assert.equal(event.senders,undefined);assert.equal(event.value,2);
 r.setPrivate('a',false);assert.equal(r.feed().find(h=>h.kind==='props-well-played').senders,undefined);
 r.setPrivate('b',true);assert.equal(r.publicProfile(event.profile),null);
 advance(DAY);assert.deepEqual(r.feed(),[]);
});

test('aftermath eligibility is scoped to the exact completed match and shares menu award state',t=>{
 const {r,record,advance}=fixture(t);record('first');
 const prior=r.read('a');
 assert.equal(prior.recentMatchId,'first');
 assert.equal(eligibleRivals(prior,'next').length,0);
 assert.equal(eligibleRivals(prior,'first').length,2);
 advance(1);record('next');
 const data=r.read('a');
 assert.equal(data.recentMatchId,'next');
 assert.equal(eligibleRivals(data,'first').length,0);
 const rival=eligibleRivals(data,'next')[0];
 assert.equal(r.award('a',{handle:rival.handle,kind:'clever-build'}).status,200);
 assert.deepEqual(eligibleRivals(r.read('a'),'next'),eligibleRivals(r.read('a')));
 assert.equal(eligibleRivals(r.read('a'),'next').some(o=>o.handle===rival.handle),false);
 advance(DAY);assert.equal(r.read('a').recentMatchId,null);
 assert.deepEqual(eligibleRivals(r.read('a'),'next'),[]);
});

test('match profile handles require current public opt-in and enabled recognition',t=>{
 const {r}=fixture(t);assert.equal(r.publicProfileHandle('a'),null);
 r.setPrivate('a',false);const handle=r.publicProfileHandle('a');assert.match(handle,/^[a-f0-9]{32}$/);assert.equal(r.publicProfile(handle).name,'Player a');
 r.setPrivate('a',true);assert.equal(r.publicProfileHandle('a'),null);assert.equal(r.publicProfile(handle),null);
 r.setPrivate('a',false);r.set('a',{enabled:false,publicHighlights:false});assert.equal(r.publicProfileHandle('a'),null);
});

test('Champions placement in marquee is current-contest only; opted-in profiles retain permanent honors',t=>{
 const lifetime={latest:{eventId:'2026-12-13',placement:1},totals:{gold:1,silver:0,bronze:0,participant:0},records:[{eventId:'2026-12-13',placement:1,wins:97,played:99}]};
 let current=1;const {r,record}=fixture(t,{championHonors:id=>id==='a'?lifetime:null,latestChampionPlacement:id=>id==='a'?current:null});
 record();assert.equal(r.feed().find(h=>h.name==='Player a').championPlacement,1);
 r.setPrivate('a',false);const handle=r.publicProfileHandle('a');assert.deepEqual(r.publicProfile(handle).championHonors,lifetime);
 current=null;assert.equal(r.feed().find(h=>h.name==='Player a').championPlacement,undefined);assert.deepEqual(r.publicProfile(handle).championHonors,lifetime);
 r.set('a',{enabled:true,publicHighlights:false});assert.ok(!r.feed().some(h=>h.name==='Player a'));assert.deepEqual(r.publicProfile(handle).championHonors,lifetime);
 r.setPrivate('a',true);assert.equal(r.publicProfile(handle),null);
});
