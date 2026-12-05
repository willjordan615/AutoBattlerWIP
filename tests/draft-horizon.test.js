import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,draftPool,catalog} from '../src/headless.js';
import {horizonFeatures,draftStructure,horizonParts} from '../src/draft-horizon.js';
import {forkMatch,continuation,sampleHorizonBoard} from '../scripts/draft-horizon-trials.js';
test('recruitment features measure net squad capacity and investment, without changing the input',()=>{
 const m=createMatch(undefined,22001),p=m.players[0],before=JSON.stringify(p);
 const recruit=catalog.find(c=>c.kind==='unit'&&c.key==='rogue');
 const f=horizonFeatures(p,recruit,0,0,{round:1,opponents:3});
 assert.ok(f['capacity:hp']>0);assert.ok(f['capacity:dps']>0);assert.equal(f['capacity:freeSlots'],1);
 assert.equal(f['investment:recruit:1'],1);assert.equal(JSON.stringify(p),before);
 assert.ok(draftStructure(p,recruit).recruit);
});
test('bounded correction retains profile recruitment and replacement value',()=>{
 const profile={score:35,parts:[{reason:'Profile',points:35}]},neutral={score:35};
 const args={profile,neutral,features:{x:1},structure:{recruit:true,replace:false},models:{horizon:{weights:{x:-1}}}};
 const sum=parts=>parts.reduce((n,p)=>n+p.points,0);
 assert.equal(sum(horizonParts({...args,mode:'horizonGuard'})),33);
 assert.equal(sum(horizonParts({...args,mode:'horizonBlend'})),28);
 assert.deepEqual(horizonParts({...args,mode:'horizonGuard',models:null}),profile.parts);
});
test('same draft continuation is deterministic and does not mutate the source board',()=>{
 const m=createMatch(undefined,22007);draftPool(m);const seat=m.draft.order[m.draft.turn],snapshot=JSON.stringify(m);
 const option={card:m.draft.pool.find(c=>c.kind==='attack'),slot:0,ps:0};
 assert.ok(option.card);
 const a=continuation(m,seat,option,0,2),b=continuation(m,seat,option,0,2);
 assert.deepEqual(a,b);assert.equal(JSON.stringify(m),snapshot);
 assert.ok(Number.isFinite(a.utility)&&a.utility>=0&&a.utility<=1);
 const fork=forkMatch(m);assert.deepEqual(fork.players,m.players);assert.notEqual(fork.players,m.players);
});

test('live skill confidence scales only the learned correction, preserving base personality score',()=>{const profile={score:35,parts:[{reason:'Profile',points:35}]},args={mode:'horizonBlend',profile,neutral:{score:35},features:{x:1},structure:{recruit:false,replace:false},models:{horizon:{weights:{x:.2}}}};const score=confidence=>horizonParts({...args,confidence}).reduce((n,p)=>n+p.points,0);assert.equal(score(0),35);assert.equal(score(.35),37.45);assert.equal(score(.7),39.9);assert.equal(score(1),42);assert.equal(horizonParts(args).at(-1).points,7);});
