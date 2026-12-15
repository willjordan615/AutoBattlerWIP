import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {billingPeriod,createCycleBudget,dispatchAllowed} from '../dispatcher/budget.mjs';
const end='2026-12-21T00:44:41.000Z', day=86400000;
const now=Date.parse(end)-6*day;
test('billing period dispatch allowance and renewal',()=>{
 assert.equal(billingPeriod(end,now).limit,22);
 assert.equal(billingPeriod(end,Date.parse(end)).limit,30);
});
test('five paired wakeups per day, ten per rolling week, duplicate reservations blocked',()=>{
 const db=new DatabaseSync(':memory:'); const b=createCycleBudget(db,end);
 for(let i=0;i<5;i++)assert.equal(b.reserve('a'+i,now,2).allowed,true);
 assert.equal(b.reserve('a0',now,2).reason,'duplicate');
 assert.equal(b.reserve('sixth',now,2).reason,'rolling_day');
 for(let i=0;i<5;i++)assert.equal(b.reserve('b'+i,now+day+1,2).allowed,true);
 assert.equal(b.reserve('eleventh',now+2*day+2,2).reason,'rolling_week');
 db.close();
});
test('first-period allowance retains existing reservations and monthly boundary',()=>{
 const db=new DatabaseSync(':memory:');const b=createCycleBudget(db,end);
 for(let i=0;i<5;i++)assert.equal(b.reserve('a'+i,now-8*day,2).allowed,true);
 for(let i=0;i<5;i++)assert.equal(b.reserve('b'+i,now,2).allowed,true);
 assert.equal(b.reserve('last',now+day+1,2).allowed,true);
 assert.equal(b.reserve('overflow',now+day+2,2).reason,'billing_period');
 assert.equal(b.reserve('renewal',Date.parse(end)+1,2).allowed,true);
 db.close();
});
test('per-agent allowance permits five attempts but retains cooldown',()=>{
 const check=(attempts,cooldown)=>dispatchAllowed({recent:{get:()=>({n:attempts})},recentMatch:{get:()=>({n:cooldown})},account:'agent',now});
 assert.equal(check(4,0),true);assert.equal(check(5,0),false);assert.equal(check(0,1),false);
});
