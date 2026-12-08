import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createPresence} from '../server/presence.js';
import {openDraftInsights,liveDraftTips,benchmarkTips} from '../server/draft-insights.js';
import {createQuietTicker,marqueeDuration,createQueueNotice} from '../src/browser/recognition-ui.js';
test('population deduplicates profiles, expires idle sessions, and excludes missing identity',()=>{
 let t=0;const p=createPresence({now:()=>t,ttl:90,max:3});
 p.touch('a');p.touch('a');p.touch(null);p.touch('b');assert.equal(p.count(),2);
 t=80;p.touch('a');t=90;assert.equal(p.count(),1);
 t=170;assert.equal(p.count(),0);
});
test('quiet ticker is delayed, alternates live data and tips, and suppresses stale counts',()=>{
 let t=0;const q=createQuietTicker({now:()=>t,gap:25,ttl:90});
 q.update({population:2,tips:['Research A','Research B']});assert.equal(q.take(),null);
 t=25;assert.equal(q.take(),'2 players are currently connected.');
 t=50;assert.equal(q.take(),'Research A');
 t=60;q.defer();t=75;assert.equal(q.take(),null);
 t=85;q.update({population:1,tips:['Research A','Research B']});assert.equal(q.take(),'1 player is currently connected.');
 t=110;assert.equal(q.take(),'Research B');t=180;assert.equal(q.take(),null);
});
test('live insights require a meaningful sample and distinguish draft frequency from outcomes',()=>{
 const rows=[{module:'attack:burning',picks:180,games:100,points:100},{module:'attack:expose',picks:100,games:80,points:140},{module:'passive:regen',picks:50,games:40,points:100}];
 assert.deepEqual(liveDraftTips(rows.slice(2)),[]);
 const tips=liveDraftTips(rows);
 assert.ok(tips.some(t=>t.includes('54.5%')));
 assert.ok(tips.some(t=>t.includes('2.50 placement points')));
 assert.ok(tips.some(t=>t.startsWith('Under the radar:')));
 assert.ok(benchmarkTips().every(t=>t.includes('simulated draft boards')));
});
test('aggregate stats count opted-in manually picked modules once per player-match, expire after 30 days',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 let time=1000;const stats=openDraftInsights(db,{now:()=>time});
 const match={phase:'finished',players:[{name:'a',hp:10},{name:'b',hp:0},{name:'c',hp:0},{name:'d',hp:0}],history:[{round:1,ranking:[0,1,2,3],remaining:[10,0,0,0]}]};
 const data={match,participants:[{seat:0,shareDraftStats:true},{seat:1,shareDraftStats:false}],draftChoices:[{seat:0,module:'attack:burning'},{seat:0,module:'attack:burning'},{seat:1,module:'attack:expose'},{seat:0,module:'unknown'}]};
 stats.record(data);
 const rows=db.prepare('SELECT module,picks,games,points FROM draft_insight_daily').all();
 assert.deepEqual(rows.map(x=>({...x})),[{module:'attack:burning',picks:2,games:1,points:3}]);
 time+=31*86400000;stats.record({match,participants:[],draftChoices:[]});
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM draft_insight_daily').get().n,0);
});

test('default quiet gap is eight seconds and marquee duration scales with travel distance',()=>{
 let t=0;const q=createQuietTicker({now:()=>t});q.update({population:1,tips:['Research']});
 t=7999;assert.equal(q.take(),null);t=8000;assert.equal(q.take(),'1 player is currently connected.');
 assert.equal(marqueeDuration(300,60),6000);assert.equal(marqueeDuration(300,600),15000);assert.equal(marqueeDuration(600,600),20000);
});

test('live queue notices announce changes, throttle repeats and expire',()=>{
 let t=0;const q=createQueueNotice({now:()=>t});
 assert.equal(q.take(),null);q.update(1);assert.equal(q.take(),'There is 1 player waiting in the Quick Play lobby.');assert.equal(q.take(),null);
 t=5000;q.update(2);assert.equal(q.take(),'There are 2 players waiting in the Quick Play lobby.');
 t=10000;q.update(0);assert.equal(q.current(),0);assert.equal(q.take(),null);
 q.update(1);assert.equal(q.take(),'There is 1 player waiting in the Quick Play lobby.');t=22000;assert.equal(q.take(),null);assert.equal(q.current(),0);
 q.update(1);assert.equal(q.take(),'There is 1 player waiting in the Quick Play lobby.');t=32000;q.update(1);assert.equal(q.take(),null);t=42000;q.update(1);t=52000;q.update(1);assert.equal(q.take(),'There is 1 player waiting in the Quick Play lobby.');q.clear();assert.equal(q.take(),null);
});
