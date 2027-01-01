import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {QuickClient} from '../../src/quick-client.js';
import {canEquip,legal} from '../../src/headless.js';
import {lobby,posts} from './probes.js';
import {stream} from './local.js';

async function firstRound(users,cleanup,group,signal){
 const states=[],clients=[],errors=[],picked=new Set(),results=new Map();
 await sleep(group*1250,undefined,{signal});
 const started=performance.now();
 let due,late;
 await Promise.all(users.map(async(user,i)=>{
  const c=new QuickClient({fetcher:user.request,getOutfit:()=>null,getArena:()=>null,
   onState:s=>{
    states[i]={...s,match:s.match??states[i]?.match};
    if(s.phase==='preparing')due=s.deadline;
    if(s.phase==='combat'&&due!=null)late=s.startedAt-due;
    if(s.phase==='results'&&!results.has(i))results.set(i,s.result.ranking);
   },onError:e=>errors.push(e.message)});
  clients[i]=c;cleanup(()=>c.stop(false));
  await c.start(['bruiser','rogue','ranged','bruiser'][i]);
 }));
 while(results.size<users.length){
  signal.throwIfAborted();
  if(errors.length)throw Error(errors[0]);
  if(performance.now()-started>85000)throw Error('First round timed out');
  const i=states.findIndex(s=>s?.phase==='draft'&&s.turn===s.seat&&!picked.has(s.seat));
  if(i===-1){await sleep(100);continue;}
  const {seat,match}=states[i],player=match.players[seat];
  const card=match.draft.pool.find(c=>legal(player,c));
  const slot=card.kind==='unit'?0:player.squad.findIndex(u=>canEquip(u,card));
  await sleep(2000+((seat*500+group*937)%4500),undefined,{signal});
  assert.ok(await clients[i].pick(card.uid,slot,0),'Pick failed');
  picked.add(seat);
 }
 assert.equal(picked.size,4);
 assert.equal(results.get(0)?.length,4);
 for(const ranking of results.values())assert.deepEqual(ranking,results.get(0));
 return {picks:picked.size,agreed:results.size,lateMs:late??null};
}

async function field(user,index,cleanup,done){
 const p=await lobby(user,cleanup);
 const sites=posts(p.info);
 const start=performance.now();
 await p.cmd('Join',sites[index%sites.length].id);
 const first=await p.next(d=>d.active);
 assert.ok(first.active,first.error);
 const joinMs=Math.round(performance.now()-start);
 const gaps=[],began=performance.now(),windows=[];
 let windowStart=began,baseline=first;
 const goal=sites[(index+1)%sites.length].id;
 await p.cmd('Rally',goal);
 let confirmed=false,previous=began,last=first;
 while(!done()||!confirmed){
  const d=await p.next();
  assert.ok(d.active&&d.runId===first.runId,d.error||'Lost active squad');
  const now=performance.now();
  gaps.push(now-previous);previous=now;last=d;
  if(now-windowStart>=10000){
   const seconds=(now-windowStart)/1000;
   windows.push({hz:(d.tick-baseline.tick)/seconds,pace:(d.time-baseline.time)/seconds});
   windowStart=now;baseline=d;
  }
  if(d.order?.goal===goal)confirmed=true;
  if(!confirmed&&now-start>15000)throw Error('Rally not confirmed');
 }
 gaps.sort((a,b)=>a-b);
 const duration=(previous-began)/1000;
 assert.ok(windows.length,'No complete 10-second sample');
 const minHz=Math.min(...windows.map(w=>w.hz)),minPace=Math.min(...windows.map(w=>w.pace));
 return {joinMs,windows:windows.length,minHz:+minHz.toFixed(2),minPace:+minPace.toFixed(3),
  timingOK:minHz>=10&&minPace>=.98&&(last.time-first.time)/duration>=.98,avgHz:+((last.tick-first.tick)/duration).toFixed(2),
  pace:+((last.time-first.time)/duration).toFixed(3),frames:gaps.length,ticks:last.tick-first.tick,p95GapMs:Math.round(gaps[Math.ceil(gaps.length*.95)-1])};
}

async function browse(user,cleanup,done,solo){
 const asset=await user.request(solo?'/src/game.js':'/');
 assert.equal(asset.status,200);await asset.arrayBuffer();
 if(!solo){
  const queue=await stream(user,'/api/recognition/queue');
  assert.equal(queue.status,200);
  cleanup(queue.close);
  assert.ok(Number.isInteger((await queue.next()).queued));
 }
 let reads=0;
 do{
  const res=await user.request(solo?'/build.json':'/api/wallet');
  assert.equal(res.status,200);await res.json();reads++;
  if(solo)break;
  for(let i=0;i<40&&!done();i++)await sleep(500);
 }while(!done());
 return reads;
}

export const mixes={smoke:[4,2,3,1],mixed25:[12,4,6,3],mixed50:[24,8,12,6],mixed100:[48,16,24,12]};
export async function smoke({guest,cleanup,signal},[q,e,m,s]){
 const requested=q+e+m+s;
 const users=await Promise.all(Array.from({length:requested},(_,i)=>guest(i+1)));
 let finished=false;
 const done=()=>finished||signal.aborted;
 const rounds=Array.from({length:q/4},(_,i)=>firstRound(users.slice(i*4,i*4+4),cleanup,i,signal));
 const [quick,fields,reads]=await Promise.all([
  Promise.all(rounds).finally(()=>finished=true),
  Promise.all(users.slice(q,q+e).map((u,i)=>field(u,i,cleanup,done))),
  Promise.all(users.slice(q+e).map((u,i)=>browse(u,cleanup,done,i>=m)))
 ]);
 return {requested,quick,fields,menuReads:reads.slice(0,m),soloAssetChecks:reads.length-m,
  passed:quick.every(r=>r.lateMs!==null&&r.lateMs<=1000)&&
   fields.every(f=>f.timingOK&&f.p95GapMs<=500&&f.joinMs<=15000)};
}
