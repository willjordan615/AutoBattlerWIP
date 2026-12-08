import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {openRecognition} from '../server/recognition.js';
import {highlightText} from '../src/browser/recognition-ui.js';
const DAY=86400000;
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,name TEXT NOT NULL)');
 const insert=db.prepare('INSERT INTO accounts VALUES(?,?)');
 for(const id of ['a','b','c'])insert.run(id,'Player '+id);
 let clock=1000;
 const r=openRecognition(db,{now:()=>clock});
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
