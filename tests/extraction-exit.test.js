import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createWorld,join,leave,advance} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';
import {finishRun,gateStatus,exitSeconds} from '../server/extraction-exit.js';
import {openExtractionBank} from '../server/extraction-bank.js';
import {snapshot} from '../server/extraction-stream.js';
import {gateLabel,fighterGate} from '../src/expedition/exit-feedback.js';
import {updatePotions} from '../src/expedition/loot.js';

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
test('30 seconds, staggered independent arrivals, repeat Extract does not restart, no duplicate cargo',()=>{
 const {r,a}=setup(),[u,v,w]=a.team;
 cargo(a,u,100);cargo(a,v,40);cargo(a,w,20);
 arrive(a,u);step(r,a,1);
 assert.equal(exitSeconds,30);
 assert.equal(gateLabel(gateStatus(a)),'Exit 30s · 1/3');
 arrive(a,v);step(r,a,2);
 command(a,{action:'Extract'});
 step(r,a,30.99);assert.equal(a.risk.secured,0);
 step(r,a,31);assert.equal(a.risk.escaped,1);assert.equal(a.risk.secured,100);
 assert.equal(a.bag.value,60);assert.ok(!r.state.units.includes(u));
 assert.equal(fighterGate(gateStatus(a),v.id),' · 1s');
 step(r,a,32);assert.equal(a.risk.secured,140);
 arrive(a,w);step(r,a,33);step(r,a,63);
 assert.equal(a.done,'extracted');assert.equal(a.result.secured,160);assert.equal(a.result.lost,0);
 assert.equal(a.result.escaped,3);assert.equal(a.bag.value,0);assert.equal(a.team.length,0);
 assert.equal(snapshot(r,a).result.secured,160);
});
test('only death stops a committed countdown, even under fire, displacement and new orders',()=>{
 const {r,a}=setup(['bruiser']),[u]=a.team;
 const b=join(r,'b',{goal:r.world.sites[1].id,types:['rogue']});
 cargo(a,u,10);command(a,{action:'Extract'});step(r,a,0);
 assert.equal(gateStatus(a).channels.length,0);
 command(a,{action:'Hold'});assert.equal(gateStatus(a),null);
 arrive(a,u);step(r,a,1);
 command(b,{action:'Default',value:true});
 Object.assign(b.team[0],{x:u.x+60,y:u.y});
 u.hp--;step(r,a,4);
 assert.equal(gateLabel(gateStatus(a)),'Exit 27s · 1/1');
 u.stasisUntil=40;u.x+=4;step(r,a,10);
 u.y+=200;step(r,a,12);
 for(const action of ['Hold','Rally','Flee','Undo','Regroup','Extract']){
  command(a,{action,goal:r.world.sites[0].id,x:u.x,y:u.y});
  assert.equal(a.directive,'Extract');
 }
 step(r,a,30.99);assert.equal(a.risk.secured,0);
 assert.equal(fighterGate(gateStatus(a),u.id),' · 1s');
 step(r,a,31);assert.equal(a.done,'extracted');assert.equal(a.risk.secured,10);
});
test('simultaneous exits finish independently even for hostile squads',()=>{
 const {r,a}=setup(['bruiser']),b=join(r,'b',{goal:r.world.sites[1].id,types:['rogue']});
 const [u]=a.team,[v]=b.team;cargo(a,u,10);cargo(b,v,10);
 command(b,{action:'Default',value:true});
 arrive(a,u);step(r,a,1);arrive(b,v);step(r,b,3);
 step(r,a,31);step(r,b,31);
 assert.equal(a.done,'extracted');assert.equal(gateLabel(gateStatus(b)),'Exit 2s · 1/1');
 step(r,b,33);assert.equal(b.done,'extracted');
});
test('partial survival, death on completion tick, and dropped cargo cannot bank twice',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 cargo(a,u,55);cargo(a,v,20);cargo(a,v,35,'damage');
 arrive(a,u);step(r,a,0);step(r,a,30);assert.equal(a.risk.secured,55);
 arrive(a,v);step(r,a,31);v.hp=0;step(r,a,61,[v]);
 assert.equal(a.done,'partial');assert.equal(a.result.dead,1);assert.equal(a.result.lost,55);
 assert.equal(a.result.secured,55);assert.equal(a.bag.drops[0].value,20);
 finishRun(a,'rotation');assert.equal(a.result.reason,'partial');
});
test('rotation or disconnect expiry during channel forfeits unsecured cargo but records survivors',()=>{
 for(const reason of ['rotation','disconnect','abandoned']){
  const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
  cargo(a,u,100);cargo(a,v,20);arrive(a,u);step(r,a,0);step(r,a,30);
  arrive(a,v);step(r,a,31);step(r,a,33);
  finishRun(a,reason);assert.equal(a.result.secured,100);assert.equal(a.result.lost,20);
  assert.equal(a.result.stranded,1);assert.equal(a.result.seconds,33);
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
 for(let i=0;i<905;i++)advance(r,i/30);
 assert.equal(a.done,'extracted');assert.equal(a.result.secured,25);
});

test('used potion is not deducted twice when carrier exits; surviving fighter can heal',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 cargo(a,u,15,'potion');cargo(a,v,15,'potion');a.bag.potions=2;
 u.hp*=.5;updatePotions(a.bag,a);assert.equal(a.bag.potions,1);
 arrive(a,u);step(r,a,0);step(r,a,30);assert.equal(a.bag.potions,1);assert.equal(a.bag.patient,null);
 v.hp*=.5;updatePotions(a.bag,a);assert.equal(a.bag.patient,v);assert.equal(a.bag.potions,0);
});

test('empty orders preserve the search and losing all cargo closes the gate until recovery',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 command(a,{action:'Rally',goal:r.world.sites[1].id});
 const order=a.order;
 command(a,{action:'Extract'});
 assert.equal(a.order,order);assert.match(a.message,/Collect loot/);
 cargo(a,v,20);arrive(a,u);step(r,a,1);step(r,a,31);
 assert.equal(a.risk.escaped,0);assert.match(gateLabel(gateStatus(a)),/carrier/);
 v.hp=0;step(r,a,32,[v]);
 assert.equal(a.directive,'Rally');assert.equal(a.risk.channels.size,0);
 assert.equal(a.bag.value,0);assert.equal(a.risk.secured,0);
 cargo(a,u,15);arrive(a,u);step(r,a,33);step(r,a,63);
 assert.equal(a.done,'partial');assert.equal(a.risk.secured,15);
});
test('the rest of a squad can follow its carrier after loot is secured',()=>{
 const {r,a}=setup(['bruiser','rogue']),[u,v]=a.team;
 cargo(a,u,20);arrive(a,u);step(r,a,0);step(r,a,30);
 assert.equal(a.risk.secured,20);assert.equal(a.bag.value,0);
 arrive(a,v);step(r,a,31);step(r,a,61);
 assert.equal(a.done,'extracted');assert.equal(a.result.escaped,2);
});
test('a teammate dying on the last tick does not delay a surviving carrier',()=>{
 const {r,a}=setup(['rogue','bruiser']),[u,v]=a.team;
 cargo(a,u,40);cargo(a,v,60);
 arrive(a,u);arrive(a,v);step(r,a,0);
 step(r,a,29.99);assert.equal(a.risk.escaped,0);
 u.hp=0;step(r,a,30,[u]);
 assert.equal(a.done,'partial');assert.equal(a.result.escaped,1);
 assert.equal(a.result.secured,60);assert.equal(a.result.lost,40);
});
