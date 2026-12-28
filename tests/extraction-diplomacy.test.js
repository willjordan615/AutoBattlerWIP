import {loaded} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance,leave} from '../server/extraction-world.js';
import {snapshot} from '../server/extraction-stream.js';
import {command} from '../server/extraction-party.js';
import {perceivedOpponents} from '../src/engine/exploration.js';
import {sweep} from '../src/expedition/sweep.js';

function pair(seed=128){
 const r=createWorld(seed),opts={goal:r.world.sites.find(s=>s.kind==='start').id,types:['bruiser']};
 const a=join(r,'a',opts),b=join(r,'b',opts),[u,v]=r.state.units;
 v.x=u.x;v.y=u.y+36;
 const run=n=>{for(let i=0;i<n;i++)advance(r,0);};
 return {r,a,b,u,v,opts,run};
}
const relation=(a,b,value)=>command(a,{action:'Relation',partyId:b.runId,value});
test('peaceful even in aggressive stance, asymmetric attack, defense and ceasefire',()=>{
 const {r,a,b,u,v,run}=pair();
 command(a,{action:'Stance',value:'Aggressive'});
 command(b,{action:'Hold'});
 run(60);
 assert.equal(u.hp,u.maxHp);assert.equal(v.hp,v.maxHp);
 relation(a,b,true);
 assert.deepEqual(perceivedOpponents(r.state,v),[]);
 run(40);
 assert.ok(snapshot(r,b).relations[0].alert);
 assert.ok(v.hp<v.maxHp&&u.hp<u.maxHp);
 relation(a,b,false);
 const hp=v.hp;
 run(100);
 assert.equal(v.hp,hp);
 assert.equal(snapshot(r,b).relations[0].alert,false);
 assert.ok(!v.attack&&!u.attack);
});
test('override survives reconnect and never follows a seat',()=>{
 const {r,a,b,opts,v}=pair();
 command(a,{action:'Default',value:true});relation(a,b,false);
 command(a,{action:'Investigate',goal:opts.goal});
 assert.equal(join(r,'a',{}).directive,'Investigate');
 assert.equal(snapshot(r,a).relations[0].hostile,false);
 v.x+=1500;
 assert.deepEqual(snapshot(r,a).relations,[]);
 relation(a,b,true);
 assert.equal(a.overrides.get(b.runId),false);
 leave(r,'b');
 const c=join(r,'c',opts);
 assert.equal(b.owner,c.owner);assert.equal(a.overrides.size,0);
 assert.equal(snapshot(r,a).relations[0].hostile,true);
 assert.equal(pair(129).a.hostile,false);
});
test('both parties can fight a shared undead target without harming each other',()=>{
 const {r,u,v,run}=pair();
 const z=r.factory.live.spawnAt({x:u.x+30,y:u.y+15,type:'bruiser',bodyMod:'skeletal'});
 z.id=r.nextId++;z.owner=1;r.state.units.push(z);
 run(2);
 assert.equal(u.focus,z.id);assert.equal(v.focus,z.id);
 run(65);assert.ok(z.hp<z.maxHp);
});
for(const action of ['Flee','Extract'])test(action+' overrides a hostile order under fire',()=>{
 const {a,b,u,v,run}=pair();
 relation(a,b,true);relation(b,a,true);
 loaded(a);run(3);command(a,{action,x:u.x+1200,y:u.y});
 const {x,y}=u;run(18);
 assert.ok(!u.attack&&u.focus==null&&v.hp===v.maxHp);
 assert.ok(Math.hypot(u.x-x,u.y-y)>1);
});
test('priority selects stock and tactical orders replace a search',()=>{
 const {a,r,u}=pair();
 const room=r.world.rooms[0],main=a.bag.caches.get(room.id);
 main.side[1].items.push({kind:'potion',value:15});
 main.items=main.items.filter(i=>i.kind!=='potion');
 command(a,{action:'Priority',value:'Healing'});
 sweep(a.bag,a,room);
 assert.equal(main.side[1].worker,u);
 command(a,{action:'Avoid',x:u.x+100,y:u.y});
 assert.equal(a.directive,'Avoid');assert.equal(main.side[1].worker,null);
 command(a,{action:'Regroup',leader:u.id});
 assert.equal(a.directive,'Regroup');
});

test('neutral fighters do not absorb arrows and peace cancels a shot in flight',()=>{
 for(const peace of [false,true]){
  const {r,a,b,u,v,opts,run}=pair();
  const c=join(r,'c',{...opts,types:['ranged']});
  const archer=c.team[0];
  archer.x=u.x;archer.y=u.y-70;v.y=u.y+70;
  relation(c,b,true);
  for(let i=0;i<45&&!r.state.projectiles.length;i++)run(1);
  assert.ok(r.state.projectiles.length);
  if(peace)relation(c,b,false);
  run(30);
  assert.equal(u.hp,u.maxHp);
  assert.equal(v.hp===v.maxHp,peace);
  assert.equal(a.alerts.size,0);
 }
});

test('aggression controls player engagement distance independently of hostility',()=>{
 const {r,a,u,v}=pair();
 const x=u.x;
 for(const [value,range] of [['Defensive',90],['Normal',216],['Aggressive',360]]){
  command(a,{action:'Stance',value});
  assert.equal(u.orderRange,range);
  v.x=x+range-1;v.y=u.y;
  assert.equal(perceivedOpponents(r.state,u).includes(v),false);
  command(a,{action:'Default',value:'Hostile'});
  assert.equal(perceivedOpponents(r.state,u).includes(v),true);
  v.x=x+range+1;
  assert.equal(perceivedOpponents(r.state,u).includes(v),false);
  command(a,{action:'Default',value:'Neutral'});
  assert.equal(u.orderRange,range);
 }
});

test('Passive suppresses player overrides and retaliation, preserves undead combat and survives reconnect',()=>{
 const {r,a,b,u,v,run}=pair();
 relation(a,b,true);
 relation(b,a,true);
 run(2);
 assert.equal(u.focus,v.id);
 command(a,{action:'Default',value:'Passive'});
 run(45);
 assert.ok(u.hp<u.maxHp);
 assert.equal(v.hp,v.maxHp);
 assert.equal(u.focus,null);
 assert.ok(!u.attack);
 assert.equal(snapshot(r,join(r,'a',{})).hostility,'Passive');
 assert.equal(snapshot(r,a).relations[0].hostile,false);
 const z=r.factory.live.spawnAt({x:u.x+32,y:u.y,type:'bruiser',bodyMod:'skeletal'});
 z.id=r.nextId++;z.owner=1;r.state.units.push(z);
 assert.ok(perceivedOpponents(r.state,u).includes(z));
 assert.ok(!perceivedOpponents(r.state,u).includes(v));
 command(a,{action:'Default',value:'Neutral'});
 relation(a,b,false);
 assert.ok(perceivedOpponents(r.state,u).includes(v));
});
test('hostility selection applies on deployment and invalid modes are ignored',()=>{
 const r=createWorld(128),goal=r.world.sites[0].id;
 const p=join(r,'a',{goal,hostility:'Passive',stance:'Aggressive'});
 command(p,{action:'Default',value:'invalid'});
 assert.equal(snapshot(r,p).hostility,'Passive');
 assert.equal(p.stance,'Aggressive');
});

function gateFight(types=['bruiser'],camper='bruiser',gap=38){
 const r=createWorld(128),goal=r.world.sites.find(s=>s.kind==='start').id;
 const a=join(r,'carrier',{goal,types}),b=join(r,'camper',{goal,types:[camper]});
 const [u,w]=a.team,[v]=b.team;
 loaded(a);command(a,{action:'Extract'});
 Object.assign(u,a.state.exploration.goals[u.id]);
 Object.assign(v,{x:u.x,y:u.y+gap});
 command(b,{action:'Hold'});
 r.lastSecond=0;
 const run=n=>{for(let i=0;i<n;i++)advance(r,0);};
 return {r,a,b,u,v,w,run};
}
test('a gate arrival defends against campers while a late teammate keeps running',()=>{
 const {r,a,b,u,v,w,run}=gateFight(['bruiser','rogue']);
 Object.assign(w,{x:u.x-800,y:u.y});
 command(b,{action:'Default',value:'Hostile'});
 run(91);
 assert.ok(u.hp<u.maxHp&&v.hp<v.maxHp);
 assert.ok(Math.abs(a.risk.channels.get(u.id).progress-3)<1e-8);
 assert.equal(a.risk.channels.has(w.id),false);
 assert.equal(r.state.exploration.canAttack(w,v),false);
 assert.equal(w.focus,null);assert.ok(w.x>u.x-800);
});
test('a ranged camper can be answered beyond the defensive stance radius',()=>{
 const {a,b,u,v,run}=gateFight(['ranged'],'ranged',160);
 command(a,{action:'Stance',value:'Defensive'});
 command(b,{action:'Rally',goal:a.order.goal});
 command(b,{action:'Default',value:'Hostile'});
 run(91);
 assert.ok(u.hp<u.maxHp&&v.hp<v.maxHp);
 assert.equal(a.directive,'Extract');
});
test('gate defense never starts a fight and Passive still permits a lethal ambush',()=>{
 const {a,b,u,v,run}=gateFight();
 command(a,{action:'Default',value:'Hostile'});
 run(60);
 assert.equal(u.hp,u.maxHp);assert.equal(v.hp,v.maxHp);
 command(a,{action:'Default',value:'Passive'});
 command(b,{action:'Default',value:'Hostile'});
 u.hp=1;run(60);
 assert.equal(v.hp,v.maxHp);assert.equal(a.done,'defeat');
 assert.equal(a.risk.secured,0);
});
