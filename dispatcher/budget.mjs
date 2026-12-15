// Persistent, idempotent operator reset of the dispatch-attempt allowance only.
export function dispatchResetAt(db,resetId,now=Date.now){
 db.exec('CREATE TABLE IF NOT EXISTS dispatch_budget_resets (id TEXT PRIMARY KEY, at INTEGER NOT NULL)');
 if(resetId){
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(resetId))throw Error('Invalid dispatch reset ID');
  db.prepare('INSERT OR IGNORE INTO dispatch_budget_resets VALUES(?,?)').run(resetId,now());
 }
 return db.prepare('SELECT coalesce(max(at),0) AS at FROM dispatch_budget_resets').get().at;
}
export function dispatchAllowed({recent,recentMatch,account,now,resetAt=0}){
 return recent.get(account,Math.max(now-86400000,resetAt)).n<5&&recentMatch.get(account,now-120000).n===0;
}

// One reservation pays for both dispatch attempts, even when they fail.
// Counts are a conservative proxy for costs, not a metered dollar guarantee.
const DAY=86400000;
const DAILY_DISPATCH_LIMIT=10, WEEKLY_DISPATCH_LIMIT=20;
const FIRST_PERIOD_LIMIT=22, MONTHLY_DISPATCH_LIMIT=30;
export function billingPeriod(firstEnd,now){
 const anchor=new Date(firstEnd);
 if(typeof firstEnd!=='string'||!Number.isFinite(anchor.getTime())||anchor.getUTCDate()>28||!Number.isFinite(now))throw Error('Configure RR_BUDGET_FIRST_END as an ISO billing boundary on UTC day 1-28');
 const offset=n=>{const d=new Date(anchor);d.setUTCMonth(d.getUTCMonth()+n);return d.getTime();};
 const current=new Date(now);
 let n=(current.getUTCFullYear()-anchor.getUTCFullYear())*12+current.getUTCMonth()-anchor.getUTCMonth();
 if(now<offset(n))n--;
 if(n< -1)throw Error('Clock precedes budget rollout period');
 return {start:offset(n),end:offset(n+1),limit:n===-1?FIRST_PERIOD_LIMIT:MONTHLY_DISPATCH_LIMIT};
}
export function createCycleBudget(db,firstEnd){
 billingPeriod(firstEnd,Date.parse(firstEnd)-1);
 db.exec('CREATE TABLE IF NOT EXISTS support_cycle_budget (ticket TEXT PRIMARY KEY, at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS support_cycle_budget_at ON support_cycle_budget(at)');
 const existing=db.prepare('SELECT 1 FROM support_cycle_budget WHERE ticket=?');
 if(!db.prepare('PRAGMA table_info(support_cycle_budget)').all().some(c=>c.name==='weight'))db.exec('ALTER TABLE support_cycle_budget ADD COLUMN weight INTEGER NOT NULL DEFAULT 1');
 const count=db.prepare('SELECT coalesce(sum(weight),0) AS n FROM support_cycle_budget WHERE at>=? AND at<?');
 const insert=db.prepare('INSERT INTO support_cycle_budget(ticket,at,weight) VALUES(?,?,?)');
 // Caller holds the same BEGIN IMMEDIATE transaction as the dispatch ledger.
 function reserve(ticket,now,weight=1){
  if(!Number.isInteger(weight)||weight<1||weight>2)throw Error('Invalid support reservation weight');
  const {start,end,limit}=billingPeriod(firstEnd,now);
  const used=count.get(start,end).n;
  const result=(allowed,reason,n=used)=>({allowed,reason,used:n,limit,end});
  if(existing.get(ticket))return result(false,'duplicate');
  if(used+weight>limit)return result(false,'billing_period');
  if(count.get(now-7*DAY,now+1).n+weight>WEEKLY_DISPATCH_LIMIT)return result(false,'rolling_week');
  if(count.get(now-DAY,now+1).n+weight>DAILY_DISPATCH_LIMIT)return result(false,'rolling_day');
  insert.run(ticket,now,weight);
  return result(true,null,used+weight);
 }
 return {reserve};
}
