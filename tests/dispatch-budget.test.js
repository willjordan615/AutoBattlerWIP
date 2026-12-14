import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {dispatchResetAt,dispatchAllowed,createCycleBudget,billingPeriod} from '../dispatcher/budget.mjs';
test('one-time dispatch reset restores allowance but keeps ticket deduplication and two-minute cooldown',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE dispatches(ticket TEXT,account TEXT,at INTEGER,PRIMARY KEY(ticket,account))');
 const insert=db.prepare('INSERT INTO dispatches VALUES(?,?,?)');
 const now=100000000;
 for(const account of ['a','b'])for(let i=0;i<4;i++)insert.run('old-'+i,account,now-180000-i*1000);
 const recent=db.prepare('SELECT count(*) n FROM dispatches WHERE account=? AND at>=?');
 const recentMatch=db.prepare("SELECT count(*) n FROM dispatches WHERE account=? AND at>=? AND ticket NOT LIKE 'verify-%'");
 const allowed=(account,t,resetAt)=>dispatchAllowed({recent,recentMatch,account,now:t,resetAt});
 assert.equal(allowed('a',now,0),false);
 const reset=dispatchResetAt(db,'operator-reset',()=>now);
 assert.equal(reset,now);assert.equal(allowed('a',now,reset),true);assert.equal(allowed('b',now,reset),true);
 assert.equal(dispatchResetAt(db,'operator-reset',()=>now+5000),now);
 assert.equal(db.prepare('SELECT count(*) n FROM dispatches').get().n,8);
 insert.run('new','a',now+1);
 assert.equal(allowed('a',now+120000,reset),false);
 assert.equal(allowed('a',now+120002,reset),true);
 for(let i=1;i<4;i++)insert.run('new-'+i,'a',now+1+i*120001);
 assert.equal(allowed('a',now+600000,reset),false);
 assert.equal(allowed('b',now+600000,reset),true);
 db.close();
});

test('billing boundaries follow actual monthly UTC renewal, not calendar month',()=>{
 const anchor='2026-12-21T00:44:41.000Z',t=Date.parse(anchor);
 assert.deepEqual(billingPeriod(anchor,t-1),{start:Date.parse('2026-11-21T00:44:41Z'),end:t,limit:5});
 assert.deepEqual(billingPeriod(anchor,t),{start:t,end:Date.parse('2027-01-21T00:44:41Z'),limit:20});
 assert.equal(billingPeriod(anchor,Date.parse('2027-02-22T00:00:00Z')).end,Date.parse('2027-03-21T00:44:41Z'));
});
test('persistent pair reservations enforce daily, weekly and billing allowances',()=>{
 const db=new DatabaseSync(':memory:'),anchor='2026-12-21T00:44:41Z',day=86400000,t=Date.parse(anchor)-5*day;
 let budget=createCycleBudget(db,anchor);
 const take=(id,at)=>budget.reserve(id,at);
 assert.equal(take('a',t).allowed,true);
 assert.equal(take('a',t+1).reason,'duplicate');
 assert.equal(take('b',t+1).allowed,true);
 assert.equal(take('c',t+2).reason,'rolling_day');
 budget=createCycleBudget(db,anchor);
 assert.equal(take('c',t+2*day).allowed,true);
 assert.equal(take('d',t+2*day+1).allowed,true);
 assert.equal(take('e',t+4*day).allowed,true);
 assert.equal(take('f',t+4*day+1).reason,'billing_period');
 const renewal=Date.parse(anchor);
 assert.equal(take('next',renewal).reason,'rolling_week');
 assert.equal(take('next',renewal+2*day+2).allowed,true);
 // Failed dispatches are still reservations; a restart or attempt reset cannot refund them.
 dispatchResetAt(db,'operator-test',()=>renewal+2*day);
 budget=createCycleBudget(db,anchor);
 assert.equal(take('next',renewal+3*day).reason,'duplicate');
 db.close();
});
test('normal period cap is twenty and independent of the daily attempt reset',()=>{
 const db=new DatabaseSync(':memory:'),anchor='2026-12-21T00:44:41Z',day=86400000,t=Date.parse(anchor);
 const budget=createCycleBudget(db,anchor);
 let n=0;
 for(let week=0;week<4;week++)for(let i=0;i<5;i++){
  const at=t+week*7*day+i*day+week*10;
  // Insert through the actual admission path, one per day, five per week.
  assert.equal(budget.reserve('cycle-'+n++,at).allowed,true);
 }
 assert.equal(budget.reserve('extra',t+29*day).reason,'billing_period');
 db.close();
});
