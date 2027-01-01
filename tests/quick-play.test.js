import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryArenaHosting} from '../server/arena-hosting.js';
import {createQuickPlay,RULES} from '../server/quick-play.js';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {createApp} from '../server/index.js';
import {legal,canEquip,beginCombat,rankRound} from '../src/headless.js';
import {STEP,tick,rng} from '../src/simulation.js';
import {QuickClient} from '../src/quick-client.js';
function setup(overrides={},options={}){let t=1000,n=0;const q=createQuickPlay({now:()=>t,makeSeed:()=>12345,makeDraftRandom:()=>rng(12345),makeToken:()=>String(++n),rules:{...RULES,queueLeaseMs:1e9,abandonedMs:1e9,...overrides},...options});return {q,advance:ms=>{t+=ms;q.pump();},now:()=>t};}
const join4=q=>Array.from({length:4},(_,i)=>q.join(['bruiser','rogue','ranged','bruiser'][i]));
const pick=(q,token,s=q.get(token))=>q.pick(token,{uid:s.match.draft.pool[0].uid,slot:0,passiveSlot:0,revision:s.revision});
test('first queue deadline does not reset; deadline fills remaining seats with bots',()=>{
 const {q,advance}=setup();const a=q.join('rogue');advance(90000);const b=q.join('ranged');assert.equal(b.queueDeadline,a.queueDeadline);advance(29999);assert.equal(q.get(a.token).status,'queued');advance(1);const s=q.get(a.token);assert.equal(s.status,'matched');assert.deepEqual(s.humans,[true,true,false,false]);assert.equal(s.clocks[0],20000);assert.equal(s.match.players[0].squad[0].type,'rogue');assert.equal(q.get(b.token).seat,1);
});
test('four queue players start immediately and clocks run only during their own turn',()=>{
 const {q,advance}=setup(),a=join4(q);let s=q.get(a[0].token);assert.equal(s.turn,0);advance(3000);s=q.get(a[0].token);assert.deepEqual(s.clocks,[17000,20000,20000,20000]);s=pick(q,a[0].token,s);assert.equal(s.clocks[0],20000);assert.equal(s.turn,1);assert.throws(()=>pick(q,a[0].token),/Not your draft turn/);
 for(let i=1;i<4;i++)pick(q,a[i].token);
 s=q.get(a[0].token);assert.equal(s.phase,'combat');assert.equal(s.match.phase,'combat');assert.equal(s.result,null);assert.equal(s.startedAt-s.serverNow,1500);
 advance(s.deadline-s.serverNow);s=q.get(a[0].token);assert.ok(['results','finished'].includes(s.phase));assert.ok(s.result.ranking.length===4);assert.equal(s.clocks[0],20000);
});
test('timeout makes exactly one automatic pick and reduces next allowance; reconnect preserves missed streak',()=>{
 const {q,advance}=setup(),a=join4(q);advance(19999);assert.equal(q.get(a[0].token).clocks[0],1);advance(1);
 const s=q.get(a[0].token);assert.equal(s.clocks[0],17000);assert.equal(s.turn,1);assert.equal(s.match.draft.picks.length,1);assert.equal(s.match.draft.picks[0].automatic,true);assert.throws(()=>q.pick(a[0].token,{uid:'1-0',slot:0,passiveSlot:0,revision:1}),/Not your draft turn/);
 assert.equal(q.get(a[0].token,s.revision).match,undefined);
});
test('invalid and stale picks leave the board unchanged; queue cancellation and abandonment',()=>{
 const {q}=setup();const canceled=q.join('bruiser');q.leave(canceled.token);assert.equal(q.counts().queued,0);assert.throws(()=>q.get(canceled.token),/expired/);
 const a=join4(q),s=q.get(a[0].token);assert.throws(()=>q.pick(a[0].token,{uid:'bad',slot:0,passiveSlot:0,revision:s.revision}),/Illegal/);assert.throws(()=>q.pick(a[0].token,{uid:s.match.draft.pool[0].uid,slot:0,passiveSlot:0,revision:-1}),/Draft changed/);assert.equal(q.get(a[0].token).revision,s.revision);q.leave(a[0].token);assert.equal(q.get(a[1].token).turn,1);
});
test('queue lease removes inactive entries and late arrivals do not inherit an empty queue deadline',()=>{
 const {q,advance}=setup({queueLeaseMs:20000});const a=q.join('bruiser');advance(20000);assert.throws(()=>q.get(a.token),/expired/);const b=q.join('ranged');assert.equal(b.queueDeadline,b.serverNow+RULES.queueMs);
});
test('HTTP adapter serves game and isolates session credentials',async()=>{
 const {q}=setup(),server=createApp({service:q});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{
  const page=await fetch(url);assert.equal(page.status,200);assert.match(await page.text(),/Rabble Rumble/);
  assert.equal((await fetch(url+'/server/quick-play.js')).status,404);
  for(const file of ['armory-audit-editor.html','armory-audit-pixel-editor.html','armory-audit-pixel-browser.js'])assert.equal((await fetch(url+'/scripts/art/'+file)).status,404);
  const profile=await fetch(url+'/api/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const cookie=profile.headers.get('set-cookie').split(';')[0];
  const response=await fetch(url+'/api/quick/join',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({type:'rogue'})});assert.equal(response.status,200);const a=await response.json();
  assert.equal((await fetch(url+'/api/quick/state')).status,401);
  const state=await (await fetch(url+'/api/quick/state',{headers:{Authorization:'Bearer '+a.token,Cookie:cookie}})).json();assert.equal(state.status,'queued');assert.equal(state.token,undefined);
 }finally{await new Promise(r=>server.close(r));}
});

test('manual picks always receive 20 seconds next round regardless of unused time',()=>{
 const {q,advance}=setup(),a=join4(q);let s=q.get(a[0].token);
 for(let round=1;round<=3;round++){
  while(s.phase==='draft'){
   const i=s.turn,p=s.match.players[i],card=s.match.draft.pool.find(c=>legal(p,c));
   const slot=card.kind==='unit'?0:p.squad.findIndex(u=>canEquip(u,card));
   q.pick(a[i].token,{uid:card.uid,slot,passiveSlot:0,revision:s.revision});s=q.get(a[0].token);
  }
  assert.equal(s.phase,'combat');assert.equal(s.clocks[0],20000);
  const replay=structuredClone(s.match),battle=beginCombat(replay);
  let end=null;for(let j=0;j<900;j++){end=tick(battle,STEP);if(end!==null)break;}
  assert.notEqual(end,null);const expected=rankRound(replay,battle);
  advance(s.deadline-s.serverNow);s=q.get(a[0].token);assert.deepEqual(s.result.ranking,expected);
  assert.equal(s.phase,'results');advance(RULES.resultMs);s=q.get(a[0].token);
 }
});
test('two clients share one match and can resume without resetting a running clock',async t=>{
 const {q,advance}=setup(),history=openHistory(),guests=createGuests(),server=createApp({service:q,history,guests});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const cookies=await Promise.all([0,1].map(async()=>{const res=await fetch(url+'api/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return res.headers.get('set-cookie').split(';')[0];}));
 const fetchFor=i=>(path,opts)=>fetch(new URL(path,url),{...opts,headers:{...opts.headers,Cookie:cookies[i]}});
 const sharedProfile={bruiser:{head:'head-01',armor:'armor-01',outer:'',offsets:{head:[1,-4]}},rogue:{head:'head-10',armor:'armor-08',outer:'',bodyMod:'furry'},ranged:{head:'head-03',armor:'armor-12',outer:'outer-09',offsets:{outer:[-2,3]},weapon:'bow',bodyMod:'skeletal'}};
 const owner=guests.read(cookies[0]).id;
 history.extractionBank.record(owner,'gear',1250);
 history.wallet.equip(owner,{revision:history.wallet.read(owner).revision,profile:sharedProfile,cost:1250});
 const state=[null,null],clients=[0,1].map(i=>new QuickClient({onState:s=>state[i]=s,pollMs:1e9,fetcher:fetchFor(i),getOutfit:()=>i===0?sharedProfile:null}));
 try{
  await clients[0].start('rogue');advance(60000);await clients[1].start('ranged');advance(60000);
  await clients[0].poll();await clients[1].poll();assert.deepEqual(state[0].humans,[true,true,false,false]);assert.equal(state[0].seat,0);assert.equal(state[1].seat,1);assert.equal(state[0].match.seed,state[1].match.seed);assert.deepEqual(state[0].outfits,[sharedProfile,null,null,null]);assert.deepEqual(state[1].outfits,state[0].outfits);
  advance(2000);const token=clients[0].token;clients[0].stop(false);
  const resumed=new QuickClient({onState:s=>state[0]=s,pollMs:1e9,fetcher:fetchFor(0)});clients[0]=resumed;await resumed.resume(token);assert.equal(state[0].clocks[0],18000);assert.deepEqual(state[0].outfits,[sharedProfile,null,null,null]);
  assert.ok(await resumed.pick(state[0].match.draft.pool[0].uid,0,0));await clients[1].poll();assert.equal(state[1].turn,1);assert.ok(await clients[1].pick(state[1].match.draft.pool[0].uid,0,0));await resumed.poll();assert.equal(state[0].phase,'combat');assert.equal(state[1].phase,'combat');assert.deepEqual(state[0].match.draft.picks,state[1].match.draft.picks);
  advance(state[0].deadline-state[0].serverNow);await resumed.poll();await clients[1].poll();assert.deepEqual(state[0].result,state[1].result);assert.equal(state[0].clocks[0],20000);
 }finally{clients.forEach(c=>c.stop(false));}
});

test('consecutive misses shorten subsequent turns by three seconds, manual pick clears streak',()=>{
 const {q,advance}=setup(),a=join4(q);let s=q.get(a[0].token);
 // Everyone times out in the first two rounds; all four remain active.
 for(let round=0;round<2;round++){
  while(s.phase==='draft'){
   const seat=s.turn,ms=20000-round*3000;
   assert.equal(s.clocks[seat],ms);assert.equal(s.missed[seat],round);
   advance(ms);s=q.get(a[0].token);
   assert.equal(s.missed[seat],round+1);assert.equal(s.clocks[seat],ms-3000);
  }
  assert.equal(s.phase,'combat');advance(s.deadline-s.serverNow);s=q.get(a[0].token);assert.equal(s.phase,'results');
  advance(RULES.resultMs);s=q.get(a[0].token);
 }
 const i=s.turn,p=s.match.players[i],card=s.match.draft.pool.find(c=>legal(p,c)),slot=card.kind==='unit'?0:p.squad.findIndex(u=>canEquip(u,card));
 assert.equal(s.clocks[i],14000);advance(5000);s=q.get(a[i].token);
 s=q.pick(a[i].token,{uid:card.uid,slot,passiveSlot:0,revision:s.revision});assert.equal(s.missed[i],0);assert.equal(s.clocks[i],20000);
 for(let seat=0;seat<4;seat++)if(seat!==i)assert.equal(s.missed[seat],2);
});
test('miss penalty has a recoverable lower bound and no negative deadlines',()=>{
 const {q,advance}=setup({initialMs:8000}),a=join4(q);let s=q.get(a[0].token);
 for(let round=0;round<2;round++){
  while(s.phase==='draft'){const seat=s.turn;assert.equal(s.clocks[seat],round===0?8000:5000);advance(s.clocks[seat]);s=q.get(a[0].token);assert.equal(s.clocks[seat],5000);}
  advance(s.deadline-s.serverNow);advance(RULES.resultMs);s=q.get(a[0].token);
 }
 assert.equal(s.clocks[s.turn],5000);
});

test('finished guests can rejoin the same FIFO with newcomers and old leave cannot remove new seat',()=>{
 const arenaHosting=memoryArenaHosting();const {q,advance}=setup({},{arenaHosting,drawHost:()=>0});
 const guests=Array.from({length:5},(_,i)=>({id:'guest-'+i,name:'Guest-'+i}));
 const types=['rogue','ranged','bruiser','rogue'];
 const old=types.map((type,i)=>q.join(type,guests[i]));
 const read=()=>q.get(old[0].token,undefined,guests[0].id);
 let s=read();
 for(let i=0;i<250&&s.phase!=='finished';i++){
  if(s.phase==='draft'){const seat=s.turn,p=s.match.players[seat],card=s.match.draft.pool.find(c=>legal(p,c)),slot=card.kind==='unit'?0:p.squad.findIndex(u=>canEquip(u,card));q.pick(old[seat].token,{uid:card.uid,slot,passiveSlot:0,revision:s.revision},guests[seat].id);}
  else advance(Math.max(1,s.deadline-s.serverNow));
  s=read();
 }
 assert.equal(s.phase,'finished');
 assert.equal(s.arenaHost.seat,0);assert.equal(arenaHosting.misses(guests[0].id),0);for(const g of guests.slice(1,4))assert.equal(arenaHosting.misses(g.id),1);
 read();read();for(const g of guests.slice(1,4))assert.equal(arenaHosting.misses(g.id),1);
 const newcomer=q.join('bruiser',guests[4]);
 const replay=q.join(types[0],guests[0]);
 assert.equal(replay.queueDeadline,newcomer.queueDeadline);
 assert.notEqual(replay.token,old[0].token);
 assert.throws(()=>q.join('ranged',guests[0]),/already queued/);
 q.leave(old[0].token,guests[0].id);
 assert.equal(q.get(replay.token,undefined,guests[0].id).status,'queued');
 q.join(types[1],guests[1]);q.join(types[2],guests[2]);
 const next=q.get(replay.token,undefined,guests[0].id);
 assert.equal(next.phase,'draft');assert.equal(next.seat,1);assert.equal(next.types[1],types[0]);assert.equal(next.match.round,1);assert.equal(next.match.players[1].hp,100);assert.equal(next.missed[1],0);
 assert.deepEqual(next.humans,[true,true,true,true]);assert.equal(q.get(newcomer.token,undefined,guests[4].id).seat,0);
});

test('intentional skip is revision-bound, preserves shared pool and clears the missed clock streak',()=>{
 const {q,advance}=setup(),a=join4(q);advance(20000);
 let s=q.get(a[0].token);
 while(s.phase==='draft'){const i=s.turn;q.pick(a[i].token,{skip:true,revision:s.revision});s=q.get(a[0].token);}
 advance(s.deadline-s.serverNow);advance(RULES.resultMs);s=q.get(a[0].token);
 while(s.turn!==0&&s.phase==='draft'){q.pick(a[s.turn].token,{skip:true,revision:s.revision});s=q.get(a[0].token);}
 assert.equal(s.phase,'draft');assert.equal(s.clocks[0],17000);
 const pool=structuredClone(s.match.draft.pool),squad=structuredClone(s.match.players[0].squad),rev=s.revision;
 assert.throws(()=>q.pick(a[0].token,{skip:true,revision:rev-1}),/Draft changed/);
 assert.throws(()=>q.pick(a[0].token,{skip:true,uid:pool[0].uid,revision:rev}),/Invalid skip/);
 s=q.pick(a[0].token,{skip:true,revision:rev});
 assert.deepEqual(s.match.draft.pool,pool);assert.deepEqual(s.match.players[0].squad,squad);
 assert.equal(s.missed[0],0);assert.equal(s.clocks[0],20000);
 assert.ok(s.match.draft.picks.some(p=>p.player===0&&p.skipped));
});

test('early start requires unanimous current queue consent and preserves FIFO',()=>{
 const {q}=setup(),a=q.join('rogue'),b=q.join('ranged');
 assert.equal(a.ready,false);assert.equal(b.readyCount,0);
 let s=q.ready(a.token,{ready:true});assert.equal(s.status,'queued');assert.equal(s.readyCount,1);assert.equal(s.ready,true);
 assert.equal(q.ready(a.token,{ready:true}).readyCount,1);
 const c=q.join('bruiser');assert.equal(c.ready,false);assert.equal(c.readyCount,1);
 assert.equal(q.ready(b.token,{ready:true}).status,'queued');
 assert.equal(q.ready(a.token,{ready:false}).readyCount,1);
 assert.equal(q.ready(c.token,{ready:true}).status,'queued');
 s=q.ready(a.token,{ready:true});assert.equal(s.status,'matched');assert.deepEqual(s.humans,[true,true,true,false]);
 assert.equal(q.get(b.token).seat,1);assert.equal(q.get(c.token).seat,2);
 assert.equal(q.get(c.token).match.seed,s.match.seed);assert.equal(q.counts().matches,1);
 assert.equal(q.ready(b.token,{ready:true}).status,'matched');
});
test('solo early start, cancellation, expiry, and queue deadline remain independent',()=>{
 const {q}=setup(),a=q.join('rogue');assert.deepEqual(q.ready(a.token,{ready:true}).humans,[true,false,false,false]);
 const b=q.join('bruiser'),c=q.join('ranged');q.ready(b.token,{ready:true});q.leave(c.token);
 assert.deepEqual(q.get(b.token).humans,[true,false,false,false]);
 const d=q.join('rogue');assert.equal(d.ready,false);assert.equal(d.readyCount,0);
 const {q:leased,advance}=setup({queueLeaseMs:20000});
 const x=leased.join('rogue'),y=leased.join('ranged');advance(10000);leased.ready(x.token,{ready:true});advance(10000);
 assert.equal(leased.get(x.token).status,'matched');assert.throws(()=>leased.get(y.token),/expired/);
});
test('ready vote HTTP path rejects invalid data and another guest token',async()=>{
 const {q}=setup(),server=createApp({service:q});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
 try{
  const cookies=await Promise.all([0,1].map(async()=>{const r=await fetch(url+'api/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return r.headers.get('set-cookie').split(';')[0];}));
  const post=(path,cookie,token,data)=>fetch(url+'api/quick/'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie,...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
  const a=await (await post('join',cookies[0],null,{type:'rogue'})).json();
  const b=await (await post('join',cookies[1],null,{type:'ranged'})).json();
  assert.equal((await post('ready',cookies[1],a.token,{ready:true})).status,401);
  assert.equal((await post('ready',cookies[0],a.token,{ready:'true'})).status,400);
  assert.equal((await post('ready',cookies[0],a.token,{ready:true,other:true})).status,400);
  const s=await (await post('ready',cookies[0],a.token,{ready:true})).json();assert.equal(s.status,'queued');assert.equal(s.readyCount,1);
  const matched=await (await post('ready',cookies[1],b.token,{ready:true})).json();assert.deepEqual(matched.humans,[true,true,false,false]);
 }finally{await new Promise(r=>server.close(r));}
});

test('authenticated recovery keeps same seat through a long interruption without changing other clocks',()=>{
 const {q,advance}=setup({queueLeaseMs:RULES.queueLeaseMs,abandonedMs:RULES.abandonedMs});const a={id:'a'},b={id:'b'};
 const one=q.join('rogue',a),two=q.join('ranged',b);q.ready(one.token,{ready:true},a.id);q.ready(two.token,{ready:true},b.id);
 const before=q.get(two.token,undefined,b.id);assert.equal(q.recover('unrelated').token,null);advance(25000);const other=q.get(two.token,undefined,b.id);
 assert.equal(q.recover(a.id).token,one.token);const resumed=q.get(one.token,undefined,a.id);assert.equal(resumed.seat,0);assert.equal(resumed.match.seed,before.match.seed);assert.equal(resumed.revision,other.revision);assert.equal(q.counts().matches,1);assert.throws(()=>q.get(one.token,undefined,b.id),/expired/);
 q.leave(one.token,a.id);assert.equal(q.recover(a.id).token,null);
});
test('default queue tolerates 45 seconds and abandoned match tolerates two minutes',()=>{
 const {q,advance}=setup({queueLeaseMs:RULES.queueLeaseMs,abandonedMs:RULES.abandonedMs});const a={id:'a'};const queued=q.join('rogue',a);advance(45000);assert.equal(q.recover(a.id).token,queued.token);q.ready(queued.token,{ready:true},a.id);advance(120001);assert.equal(q.recover(a.id).token,queued.token);advance(RULES.abandonedMs);assert.equal(q.recover(a.id).token,null);
});
test('recovery HTTP endpoint requires authenticated identity, never returns another seat',async()=>{
 const {q}=setup();const server=createApp({service:q});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  const cookie=async()=>{const r=await fetch(base+'/api/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return r.headers.get('set-cookie').split(';')[0];};
  const a=await cookie(),b=await cookie();const joined=await (await fetch(base+'/api/quick/join',{method:'POST',headers:{Cookie:a,'Content-Type':'application/json'},body:JSON.stringify({type:'rogue'})})).json();
  assert.equal((await fetch(base+'/api/quick/recover')).status,401);
  assert.deepEqual(await (await fetch(base+'/api/quick/recover',{headers:{Cookie:b}})).json(),{token:null});
  assert.deepEqual(await (await fetch(base+'/api/quick/recover',{headers:{Cookie:a}})).json(),{token:joined.token});
  assert.equal((await fetch(base+'/api/quick/recover',{headers:{Cookie:a,'Sec-Fetch-Site':'cross-site'}})).status,403);
  const report=(cookie,body)=>fetch(base+'/api/quick/connection',{method:'POST',headers:{Cookie:cookie,Authorization:'Bearer '+joined.token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await report(b,{reason:'network',durationMs:1000})).status,401);assert.equal((await report(a,{reason:'arbitrary',durationMs:1000})).status,400);assert.equal((await report(a,{reason:'network',durationMs:1000})).status,200);
 }finally{await new Promise(r=>server.close(r));}
});

test('cosmetic snapshots are validated, seat-bound and outside deterministic simulation',()=>{
 const {q}=setup(),plain=setup().q;
 const outfit={head:'head-03',armor:'armor-06',outer:'outer-01'};
 assert.throws(()=>q.join('rogue',undefined,{...outfit,hp:999}),/Invalid cosmetic outfit/);
 assert.throws(()=>q.join('rogue',undefined,{...outfit,armor:'head-01'}),/Invalid cosmetic outfit/);
 const a=q.join('bruiser',undefined,outfit),b=plain.join('bruiser');
 for(const type of ['rogue','ranged','bruiser']){q.join(type);plain.join(type);}
 const state=q.get(a.token),baseline=plain.get(b.token);
 assert.deepEqual(state.match,baseline.match);
 assert.deepEqual(state.outfits,[{head:'',armor:'armor-06',outer:'outer-01'},null,null,null]);
 outfit.armor='armor-01';state.outfits[0].armor='armor-02';
 assert.equal(q.get(a.token,state.revision).outfits[0].armor,'armor-06');
 assert.equal(q.get(a.token,state.revision).match,undefined);
});

test('Quick Play retains independent chassis outfits without changing match simulation',()=>{
 const {q}=setup(),plain=setup().q;
 const fit=(head,armor)=>({head,armor,outer:''});
 const profile={bruiser:fit('head-01','armor-01'),rogue:fit('head-02','armor-02'),ranged:fit('head-03','armor-12')};
 const a=q.join('bruiser',undefined,profile),b=plain.join('bruiser');
 for(const type of ['rogue','ranged','bruiser']){q.join(type);plain.join(type);}
 const s=q.get(a.token);assert.deepEqual(s.outfits[0],profile);assert.deepEqual(s.match,plain.get(b.token).match);
 profile.rogue.armor='armor-03';assert.equal(q.get(a.token,s.revision).outfits[0].rogue.armor,'armor-02');
});

test('bounded fit adjustments survive the seat snapshot without entering match state',()=>{
 const {q}=setup(),plain=setup().q;
 const fit={head:'head-01',armor:'armor-01',outer:'',offsets:{head:[-3,4],armor:[2,-1]}};
 const bad={...fit,offsets:{head:[200,0]}};
 assert.throws(()=>q.join('bruiser',undefined,bad),/Invalid cosmetic outfit/);
 const a=q.join('bruiser',undefined,fit),b=plain.join('bruiser');
 for(const type of ['rogue','ranged','bruiser']){q.join(type);plain.join(type);}
 const s=q.get(a.token);assert.deepEqual(s.outfits[0],fit);assert.deepEqual(s.match,plain.get(b.token).match);
});

test('public matchmaking notice exposes only the live aggregate queue count',async()=>{
 const {q}=setup(),server=createApp({service:q});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  const count=async()=>await (await fetch(base+'/api/recognition/queue')).json();
  assert.deepEqual(await count(),{queued:0});
  const a=q.join('rogue',{id:'test-a',name:'A'}),b=q.join('ranged',{id:'test-b',name:'B'});
  assert.deepEqual(await count(),{queued:2});q.leave(a.token,'test-a');assert.deepEqual(await count(),{queued:1});q.ready(b.token,{ready:true},'test-b');assert.deepEqual(await count(),{queued:0});
 }finally{await new Promise(r=>server.close(r));}
});

test('queue stream pushes initial snapshot, joins and departures without client polling',async()=>{
 const {q}=setup(),server=createApp({service:q,pulseMs:10});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const controller=new AbortController();let reader;
 try{
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/recognition/queue',{headers:{Accept:'text/event-stream'},signal:controller.signal});
  assert.match(response.headers.get('content-type'),/^text\/event-stream/);reader=response.body.getReader();
  const decoder=new TextDecoder();let buffer='';
  async function next(){
   for(;;){const end=buffer.indexOf('\n\n');if(end>=0){const frame=buffer.slice(0,end);buffer=buffer.slice(end+2);const line=frame.split('\n').find(l=>l.startsWith('data: '));if(line)return JSON.parse(line.slice(6));}
    const item=await reader.read();assert.equal(item.done,false);buffer+=decoder.decode(item.value,{stream:true});}
  }
  const timeout=setTimeout(()=>controller.abort(),5000);
  try{
   assert.deepEqual(await next(),{queued:0});
   const a=q.join('rogue',{id:'stream-a',name:'A'});assert.deepEqual(await next(),{queued:1});
   const b=q.join('ranged',{id:'stream-b',name:'B'});assert.deepEqual(await next(),{queued:2});
   q.leave(a.token,'stream-a');assert.deepEqual(await next(),{queued:1});
   q.ready(b.token,{ready:true},'stream-b');assert.deepEqual(await next(),{queued:0});
  }finally{clearTimeout(timeout);}
 }finally{controller.abort();await reader?.cancel().catch(()=>{});await new Promise(r=>server.close(r));}
});

test('timeout honors latest staged legal card without a missed turn, hides intent from other seats',()=>{
 const {q,advance}=setup(),a=join4(q);let s=q.get(a[0].token);
 const player=s.match.players[0],cards=s.match.draft.pool.filter(c=>legal(player,c));
 const input=card=>({uid:card.uid,slot:card.kind==='unit'?0:player.squad.findIndex(u=>canEquip(u,card)),passiveSlot:0,revision:s.revision});
 const first=input(cards[0]),last=input(cards[1]);
 assert.equal(q.stage(a[0].token,{...first,seq:1}).ok,true);
 assert.equal(q.stage(a[0].token,{...last,seq:3}).ok,true);
 assert.equal(q.stage(a[0].token,{...first,seq:2}).seq,3);
 assert.equal(q.get(a[0].token).draftIntent.uid,last.uid);
 assert.equal(q.get(a[1].token).draftIntent,undefined);
 assert.equal(q.get(a[0].token).revision,s.revision);
 advance(20000);s=q.get(a[0].token);
 assert.equal(s.match.draft.picks[0].uid,last.uid);
 assert.equal(s.match.draft.picks[0].automatic,undefined);
 assert.equal(s.missed[0],0);assert.equal(s.clocks[0],20000);
 assert.equal(s.turn,1);assert.equal(q.get(a[1].token).draftIntent,null);
 assert.throws(()=>q.stage(a[0].token,{...last,seq:4}),/Not your draft turn/);
});
test('clearing a staged module retains ordinary timeout bot choice and penalty; invalid stages cannot replace it',()=>{
 const {q,advance}=setup(),a=join4(q);let s=q.get(a[0].token);
 const p=s.match.players[0],card=s.match.draft.pool.find(c=>legal(p,c));
 const intent={uid:card.uid,slot:card.kind==='unit'?0:p.squad.findIndex(u=>canEquip(u,card)),passiveSlot:0,revision:s.revision,seq:1};
 assert.throws(()=>q.stage(a[1].token,intent),/Not your draft turn/);
 q.stage(a[0].token,intent);
 assert.throws(()=>q.stage(a[0].token,{...intent,uid:'bad',seq:2}),/Illegal pick/);
 assert.equal(q.get(a[0].token).draftIntent.uid,card.uid);
 q.stage(a[0].token,{clear:true,revision:s.revision,seq:3});
 assert.equal(q.get(a[0].token).draftIntent,null);
 advance(20000);s=q.get(a[0].token);
 assert.equal(s.match.draft.picks[0].automatic,true);assert.equal(s.missed[0],1);
});
test('explicit confirmation overrides staged intent and it never leaks to the next turn',()=>{
 const {q}=setup(),a=join4(q);const s=q.get(a[0].token),p=s.match.players[0],cards=s.match.draft.pool.filter(c=>legal(p,c));
 const pick=card=>({uid:card.uid,slot:card.kind==='unit'?0:p.squad.findIndex(u=>canEquip(u,card)),passiveSlot:0,revision:s.revision});
 q.stage(a[0].token,{...pick(cards[0]),seq:1});
 const result=q.pick(a[0].token,pick(cards[1]));
 assert.equal(result.match.draft.picks[0].uid,cards[1].uid);
 assert.equal(q.get(a[1].token).draftIntent,null);
});

test('match profile lookup is session-bound, excludes self, bots and departed seats, and resolves privacy on demand',()=>{
 const {q}=setup();const guest=id=>({id,name:'Player '+id});
 const a=q.join('bruiser',guest('a')),b=q.join('rogue',guest('b')),c=q.join('ranged',guest('c'));
 const h='a'.repeat(32);let publicB=true;
 const resolve=id=>id==='b'&&publicB?h:null;
 assert.throws(()=>q.profiles(a.token,'a',resolve),/No active match/);
 q.ready(a.token,{ready:true},'a');q.ready(b.token,{ready:true},'b');q.ready(c.token,{ready:true},'c');
 assert.throws(()=>q.profiles(a.token,'b',resolve),/Session expired/);
 assert.deepEqual(q.profiles(a.token,'a',resolve),{players:[{seat:1,name:'Player b',profile:h},{seat:2,name:'Player c',profile:null}]});
 publicB=false;assert.equal(q.profiles(a.token,'a',resolve).players[0].profile,null);
 q.leave(b.token,'b');assert.deepEqual(q.profiles(a.token,'a',resolve).players,[{seat:2,name:'Player c',profile:null}]);
});

test('queued chassis changes preserve FIFO and deadline, survive recovery, and lock when matched',()=>{
 const {q}=setup(),a=q.join('bruiser'),b=q.join('ranged');
 const changed=q.ready(a.token,{ready:false,type:'rogue'});
 assert.equal(changed.type,'rogue');assert.equal(changed.queueDeadline,a.queueDeadline);assert.equal(changed.queueCount,2);assert.equal(q.get(a.token).type,'rogue');
 assert.throws(()=>q.ready(a.token,{ready:false,type:'invalid'}),/valid starting chassis/);
 q.ready(a.token,{ready:true});const s=q.ready(b.token,{ready:true});
 assert.equal(s.types[0],'rogue');assert.equal(s.types[1],'ranged');
 assert.equal(q.ready(a.token,{ready:false,type:'bruiser'}).types[0],'rogue');
});

test('public combat seed is independent of private draft draws across matches',()=>{
 const a=setup({}, {makeDraftRandom:()=>()=>.1}).q;
 const b=setup({}, {makeDraftRandom:()=>()=>.9}).q;
 const x=join4(a),y=join4(b),s=a.get(x[0].token),t=b.get(y[0].token);
 assert.equal(s.match.seed,t.match.seed);
 assert.notDeepEqual(s.match.draft.originalPool,t.match.draft.originalPool);
 assert.equal(Object.hasOwn(s.match,'random'),false);
 assert.deepEqual(a.get(x[1].token).match,s.match);
});

test('HTTP state polling is independently bounded by the authenticated seat',()=>{
 const {q,advance}=setup(),a=join4(q);
 const read=id=>q.get(id,undefined,undefined,true);
 assert.equal(q.hasPollSession(a[0].token),true);
 assert.equal(q.hasPollSession('unknown'),false);
 for(let i=0;i<12;i++)assert.equal(read(a[0].token).phase,'draft');
 assert.throws(()=>read(a[0].token),e=>e.status===429);
 assert.equal(read(a[1].token).phase,'draft');
 assert.throws(()=>q.get(a[1].token,undefined,'wrong-profile',true),e=>e.status===401);
 advance(334);
 assert.equal(read(a[0].token).phase,'draft');
 assert.throws(()=>read(a[0].token),e=>e.status===429);
});

test('one HTTP service admits and returns state for sixteen concurrent four-human matches',async()=>{
 const {q}=setup(),server=createApp({service:q,trustRailwayIngress:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const seats=[];
 try{
  for(let i=0;i<64;i++){
   const headers={'Content-Type':'application/json','x-real-ip':'192.0.2.'+(i+1)};
   const profile=await fetch(url+'/api/guest',{method:'POST',headers,body:'{}'});assert.equal(profile.status,200);
   const cookie=profile.headers.get('set-cookie').split(';')[0];
   headers.Cookie=cookie;
   const joined=await fetch(url+'/api/quick/join',{method:'POST',headers,body:JSON.stringify({type:'bruiser'})});
   assert.equal(joined.status,200);const state=await joined.json();
   seats.push({...headers,Authorization:'Bearer '+state.token});
  }
  assert.equal(q.counts().matches,16);assert.equal(q.counts().sessions,64);
  const responses=await Promise.all(seats.map(headers=>fetch(url+'/api/quick/state',{headers})));
  for(const response of responses){assert.equal(response.status,200);assert.equal((await response.json()).phase,'draft');}
 }finally{await new Promise(r=>server.close(r));}
});
