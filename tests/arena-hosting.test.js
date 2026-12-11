import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {validateArenaEquipment,pickArenaHost,openArenaHosting,memoryArenaHosting} from '../server/arena-hosting.js';
import {createQuickPlay,MATCH_INTRO_MS} from '../server/quick-play.js';
import {ARENA_SKINS} from '../src/browser/arena-skin-catalog.js';
const ids=['a','b','c','d'],players=ids.map(name=>({name})),humans=ids.map(guestId=>({guestId,arenaEquipment:{skin:'courtyard'}}));
test('strict arena selections are data-only; omitted selections use courtyard',()=>{
 assert.deepEqual(validateArenaEquipment(null),{skin:'courtyard'});
 for(const m of ARENA_SKINS){const a=validateArenaEquipment({skin:m.id});assert.equal(a.skin,m.id);assert.equal(a.floor,m.slots.floor.default);}
 for(const v of [{skin:'unknown'},{skin:'glassmire',floor:'invalid'},{skin:'glassmire',weight:100},{skin:'courtyard',geometry:{}},[]])assert.equal(validateArenaEquipment(v),null);
});
test('lottery allocates exactly four tickets per human weight; bots have one ticket',()=>{
 const store=memoryArenaHosting();for(let n=0;n<3;n++)store.completed(['a']);
 assert.deepEqual(Array.from({length:28},(_,i)=>pickArenaHost(humans,players,store,()=>i).seat),[...Array(16).fill(0),...Array(4).fill(1),...Array(4).fill(2),...Array(4).fill(3)]);
 store.hosted('a');assert.equal(store.misses('a'),0);
 const mixed=[humans[0],null,null,null];
 assert.deepEqual(Array.from({length:7},(_,i)=>pickArenaHost(mixed,players,store,n=>n===7?i:0).seat),[0,0,0,0,1,2,3]);
 const selected=pickArenaHost(mixed,players,store,n=>n===7?5:1);
 assert.equal(selected.seat,2);assert.equal(selected.selection.skin,ARENA_SKINS[0].id);
});
test('private persistent counters survive reopening and cascade with account deletion',()=>{
 const db=new DatabaseSync(':memory:');db.exec("PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY); INSERT INTO accounts VALUES ('a'),('b')");
 try{let store=openArenaHosting(db);store.completed(['a','a','b','missing']);store.completed(['a']);store=openArenaHosting(db);assert.equal(store.misses('a'),2);assert.equal(store.misses('b'),1);assert.equal(store.misses('missing'),0);store.hosted('a');assert.equal(store.misses('a'),0);db.exec("DELETE FROM accounts WHERE id='b'");assert.equal(store.misses('b'),0);}finally{db.close();}
});
test('Quick Play snapshots one host and equipment across viewers and reconnects; host reset only at creation',()=>{
 let n=0;const store=memoryArenaHosting();store.completed(['a']);store.completed(['a']);const q=createQuickPlay({makeSeed:()=>42,makeToken:()=>String(++n),drawHost:()=>0,arenaHosting:store});
 assert.throws(()=>q.join('rogue',{id:'x',name:'X'},null,false,{skin:'fake'}),/Invalid arena/);
 const a=q.join('rogue',{id:'a',name:'A'},null,false,{skin:'infernal-foundry'}),b=q.join('ranged',{id:'b',name:'B'},null,false,{skin:'glassmire'}),c=q.join('bruiser',{id:'c',name:'C'}),d=q.join('rogue',{id:'d',name:'D'});
 const states=[a,b,c,d].map((x,i)=>q.get(x.token,undefined,ids[i]));
 const host=states[0].arenaHost;assert.equal(host.seat,0);assert.equal(host.name,'A');assert.equal(host.selection.skin,'infernal-foundry');assert.equal(store.misses('a'),0);
 for(const s of states){assert.deepEqual(s.arenaHost,host);assert.deepEqual(Object.keys(s.arenaHost).sort(),['name','seat','selection']);}
 assert.deepEqual(q.get(a.token,states[0].revision,'a').arenaHost,host);
 q.leave(a.token,'a');assert.deepEqual(q.get(b.token,undefined,'b').arenaHost,host);
});

test('opening phase shows host before draft and gives the first human the full clock',()=>{
 let now=1000,n=0;const q=createQuickPlay({now:()=>now,makeSeed:()=>42,makeToken:()=>String(++n),drawHost:()=>0,openingMs:MATCH_INTRO_MS});
 const a=q.join('rogue',{id:'intro-player',name:'Host'},null,false,{skin:'infernal-foundry'});
 const start=q.ready(a.token,{ready:true},'intro-player');
 assert.equal(start.phase,'intro');assert.equal(start.turn,null);assert.equal(start.clocks[0],20000);
 assert.equal(start.deadline,1000+MATCH_INTRO_MS);assert.equal(start.openingAt,1000);assert.equal(start.arenaHost.selection.skin,'infernal-foundry');
 assert.ok(!start.match.draft?.pool?.length);
 assert.throws(()=>q.pick(a.token,{revision:start.revision,skip:true},'intro-player'),/Not your draft turn/);
 now=1000+MATCH_INTRO_MS-1;assert.equal(q.get(a.token,undefined,'intro-player').phase,'intro');
 now=1000+MATCH_INTRO_MS;const draft=q.get(a.token,undefined,'intro-player');
 assert.equal(draft.phase,'draft');assert.equal(draft.turn,0);assert.equal(draft.clocks[0],20000);assert.equal(draft.deadline,1000+MATCH_INTRO_MS+20000);
 assert.ok(draft.match.draft.pool.length);assert.deepEqual(draft.arenaHost,start.arenaHost);
 now=1100+MATCH_INTRO_MS;assert.equal(q.get(a.token,undefined,'intro-player').clocks[0],19900);
});
