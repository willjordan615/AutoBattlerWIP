import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createWorld,join,leave,advance} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';
import {exitTick,finishRun,gateStatus,exitSeconds} from '../server/extraction-exit.js';
import {openExtractionBank} from '../server/extraction-bank.js';
import {snapshot} from '../server/extraction-stream.js';
import {gateLabel,fighterGate} from '../src/expedition/exit-feedback.js';
import {updatePotions} from '../src/expedition/loot.js';
import {deploy} from '../src/expedition/travel.js';

function setup(types=['bruiser','rogue','ranged']){
 const r=createWorld(128),a=join(r,'a',{goal:r.world.sites[0].id,types});
 return {r,a};
}
function arrive(a,u){
 if(a.directive!=='Extract')command(a,{action:'Extract'});
 Object.assign(u,a.state.exploration.goals[u.id]);
}
function cargo(a,u,value,kind='relic'){
 a.bag.items.push({name:kind,kind,value,looterId:u.id});a.bag.value+=value;
}
function step(r,a,time,dead=[]){
 r.state.time=time;
 resolveParty(a,dead);
 if(Object.hasOwn(a.state,'units')){r.state.units=a.state.units;delete a.state.units;}
}
test('five seconds, staggered independent arrivals, repeat Extract does not restart, no duplicate cargo',()=>{
 const {r,a}=setup(),[u,v,w]=a.team;
 cargo(a,u,100);cargo(a,v,40);cargo(a,w,20);
 arrive(a,u);step(r,a,1);
 assert.equal(gateLabel(gateStatus(a)),'Exit 5s · 1/3');
 arrive(a,v);step(r,a,2);
 command(a,{action:'Extract'});
 step(r,a,5.99);assert.equal(a.risk.secured,0);
 step(r,a,6);assert.equal(a.risk.escaped,1);assert.equal(a.risk.secured,100);
 assert.equal(a.bag.value,60);assert.ok(!r.state.units.includes(u));
 assert.equal(fighterGate(gateStatus(a),v.id),' · 1s');
 step(r,a,7);assert.equal(a.risk.secured,140);
 arrive(a,w);step(r,a,8);step(r,a,13);
 assert.equal(a.done,'extracted');assert.equal(a.result.secured,160);assert.equal(a.result.lost,0);
 assert.equal(a.result.escaped,3);assert.equal(a.bag.value,0);assert.equal(a.team.length,0);
 assert.equal(snapshot(r,a).result.secured,160);
});
test('damage, motion, stasis, leaving and cancelling reset a gate channel',()=>{
 const {r,a}=setup(['bruiser']),[u]=a.team;
 cargo(a,u,10);arrive(a,u);step(r,a,0);step(r,a,3);
 u.hp--;step(r,a,4);assert.equal(gateStatus(a).channels[0].blocked,'hit');
 step(r,a,5);u.x+=4;step(r,a,6);assert.equal(gateStatus(a).channels[0].blocked,'moved');
 u.stasisUntil=10;step(r,a,7);assert.equal(gateStatus(a).channels[0].blocked,'stunned');
 arrive(a,u);step(r,a,11);u.y+=130;step(r,a,12);assert.equal(gateStatus(a).channels.length,0);
 arrive(a,u);step(r,a,13);command(a,{action:'Hold'});assert.equal(gateStatus(a),null);
 command(a,{action:'Extract'});arrive(a,u);step(r,a,14);step(r,a,18.9);assert.equal(a.done,undefined);
 step(r,a,19);assert.equal(a.done,'extracted');
});
test('simultaneous neutral exits do not contest; asymmetric hostile squad does',()=>{
 const {r,a}=setup(['bruiser']),b=join(r,'b',{goal:r.world.sites[1].id,types:['rogue']});
 const [u]=a.team,[v]=b.team;cargo(a,u,10);cargo(b,v,10);arrive(a,u);Object.assign(v,{x:u.x+60,y:u.y});
 step(r,a,1);assert.equal(gateStatus(a).contested,false);
 command(b,{action:'Default',value:true});step(r,a,2);
 assert.equal(gateStatus(a).contested,true);assert.equal(gateLabel(gateStatus(a)),'Gate contested');
 command(b,{action:'Default',value:false});command(b,{action:'Extract'});arrive(b,v);
 step(r,a,3);step(r,b,3);step(r,a,8);step(r,b,8);
 assert.equal(a.done,'extracted');assert.equal(b.done,'extracted');
});
test('partial survival, death on completion tick, and dropped cargo cannot bank twice',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 cargo(a,u,55);cargo(a,v,20);cargo(a,v,35,'damage');
 arrive(a,u);step(r,a,0);step(r,a,5);assert.equal(a.risk.secured,55);
 arrive(a,v);step(r,a,6);v.hp=0;step(r,a,11,[v]);
 assert.equal(a.done,'partial');assert.equal(a.result.dead,1);assert.equal(a.result.lost,55);
 assert.equal(a.result.secured,55);assert.equal(a.bag.drops[0].value,20);
 finishRun(a,'rotation');assert.equal(a.result.reason,'partial');
});
test('rotation or disconnect expiry during channel forfeits unsecured cargo but records survivors',()=>{
 for(const reason of ['rotation','disconnect','abandoned']){
  const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
  cargo(a,u,100);cargo(a,v,20);arrive(a,u);step(r,a,0);step(r,a,5);
  arrive(a,v);step(r,a,6);step(r,a,8);
  finishRun(a,reason);assert.equal(a.result.secured,100);assert.equal(a.result.lost,20);
  assert.equal(a.result.stranded,1);assert.equal(a.result.seconds,8);
  leave(r,'a');assert.ok(!r.state.units.includes(v));
 }
});
test('durable account bank is cumulative, idempotent, isolated and cascades account deletion',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec("PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY); INSERT INTO accounts VALUES('a'),('b');");
 let bank=openExtractionBank(db);
 assert.equal(bank.record('a','run1',55).total,55);
 assert.equal(bank.record('a','run1',55).total,55);
 assert.equal(bank.record('a','run1',20).total,55);
 assert.equal(bank.record('a','run1',100,{reason:'partial'}).total,100);
 bank=openExtractionBank(db);
 assert.equal(bank.record('a','run1',100,{reason:'partial'}).total,100);
 assert.equal(bank.read('a').result.reason,'partial');
 assert.equal(bank.read('b').total,0);
 bank.clear('a');assert.equal(bank.read('a').result,null);
 bank.record('a','run1',100,{reason:'partial'});assert.equal(bank.read('a').result,null);
 assert.equal(bank.record('a','run2',10).total,110);
 db.exec("DELETE FROM accounts WHERE id='a'");assert.equal(bank.read('a').total,0);db.close();
});

test('real shared combat ticks complete a quiet gate channel without local timing',()=>{
 const {r,a}=setup(['bruiser']),u=a.team[0];
 cargo(a,u,25);arrive(a,u);
 for(let i=0;i<155;i++)advance(r,i/30);
 assert.equal(a.done,'extracted');assert.equal(a.result.secured,25);
});

test('used potion is not deducted twice when carrier exits; surviving fighter can heal',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 cargo(a,u,15,'potion');cargo(a,v,15,'potion');a.bag.potions=2;
 u.hp*=.5;updatePotions(a.bag,a);assert.equal(a.bag.potions,1);
 arrive(a,u);step(r,a,0);step(r,a,5);assert.equal(a.bag.potions,1);assert.equal(a.bag.patient,null);
 v.hp*=.5;updatePotions(a.bag,a);assert.equal(a.bag.patient,v);assert.equal(a.bag.potions,0);
});

test('empty orders preserve the search and losing all cargo closes the gate until recovery',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 command(a,{action:'Rally',goal:r.world.sites[1].id});
 const order=a.order;
 command(a,{action:'Extract'});
 assert.equal(a.order,order);assert.match(a.message,/Collect loot/);
 cargo(a,v,20);arrive(a,u);step(r,a,1);step(r,a,6);
 assert.equal(a.risk.escaped,0);assert.match(gateLabel(gateStatus(a)),/carrier/);
 v.hp=0;step(r,a,7,[v]);
 assert.equal(a.directive,'Rally');assert.equal(a.risk.channels.size,0);
 assert.equal(a.bag.value,0);assert.equal(a.risk.secured,0);
 cargo(a,u,15);arrive(a,u);step(r,a,8);step(r,a,13);
 assert.equal(a.done,'partial');assert.equal(a.risk.secured,15);
});
test('the rest of a squad can follow its carrier after loot is secured',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 cargo(a,u,20);arrive(a,u);step(r,a,0);step(r,a,5);
 assert.equal(a.risk.secured,20);assert.equal(a.bag.value,0);
 arrive(a,v);step(r,a,6);step(r,a,11);
 assert.equal(a.done,'extracted');assert.equal(a.result.escaped,2);
});
