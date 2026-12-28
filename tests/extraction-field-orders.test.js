import {loaded} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';
import {idleChoice} from '../server/extraction-autonomy.js';
import {deploy} from '../src/expedition/travel.js';
import {open} from '../src/expedition/world.js';
import {physicalLineClear} from '../src/engine/navigation.js';

function setup(epoch,types){
 const r=createWorld(epoch),goal=r.world.sites.find(s=>s.kind==='start').id;
 const p=join(r,'a',{goal,types});
 r.lastSecond=0; // isolate orders from new waves, keep actual shared combat
 const run=n=>{for(let i=0;i<n;i++)advance(r,0);};
 return {r,p,goal,run};
}
for(const action of ['Loot','Investigate'])test(action+' preserves the selected building when two doors face one tile',()=>{
 const {p,r}=setup(123);
 const inn=r.world.rooms.find(s=>s.id===2206),crypt=r.world.rooms.find(s=>s.id===2314);
 assert.equal(inn.plan.doors[0].id,crypt.plan.doors[0].id);
 command(p,{action,goal:inn.id});
 for(const u of p.team)Object.assign(u,p.state.exploration.goals[u.id]);
 resolveParty(p,[]);
 assert.equal(p.room?.id,inn.id);
 resolveParty(p,[]);
 assert.ok(p.bag.jobs.length);
 assert.ok(!p.bag.caches.get(crypt.id).worker);
});
test('losing the selected cache does not redirect the search to the neighboring building',()=>{
 const {p}=setup(123);
 command(p,{action:'Loot',goal:2206});
 const cache=p.bag.caches.get(2206);
 for(const c of [cache,...cache.side])c.refillAt=90;
 for(const u of p.team)Object.assign(u,p.state.exploration.goals[u.id]);
 resolveParty(p,[]);
 assert.equal(p.room,null);
});
test('a squad surrounded by obscured tile centers can leave without finding hidden loot',()=>{
 const {r,p,run}=setup(127);
 const positions=[[744,8105],[600,8200],[657,8199]];
 p.team.forEach((u,i)=>{[u.x,u.y]=positions[i];});
 const choice=idleChoice(p);
 assert.equal(choice?.kind,'explore');
 assert.ok(open(r.world,choice.goal));
 assert.ok(physicalLineClear(p.team[0],deploy(choice.goal),r.arena,25));
 run(240);
 assert.ok(p.team.some((u,i)=>Math.hypot(u.x-positions[i][0],u.y-positions[i][1])>100));
});
test('passive fighters move out of player fire without retaliating',()=>{
 const {r,p,goal,run}=setup(128,['bruiser']);
 const b=join(r,'b',{goal,types:['bruiser'],hostility:'Hostile'});
 const [u]=p.team,[v]=b.team,{x,y}=u;
 Object.assign(v,{x,y:y+36});
 command(p,{action:'Default',value:'Passive'});
 command(p,{action:'Hold'});
 run(120);
 assert.equal(p.hostility,'Passive');
 assert.equal(v.hp,v.maxHp);
 assert.ok(!u.attack&&u.focus==null);
 assert.ok(Math.hypot(u.x-x,u.y-y)>80);
 assert.ok(Math.hypot(u.x-x,u.y-(y+36))>120);
});
test('a player attacker is a threat when choosing a flee direction',()=>{
 const {r,p,goal,run}=setup(128,['bruiser']);
 const b=join(r,'b',{goal,types:['bruiser'],hostility:'Hostile'});
 const [u]=p.team,[v]=b.team,{x,y}=u;
 Object.assign(v,{x,y:y+36});run(4);
 command(p,{action:'Flee',x,y});
 const dest=p.state.exploration.goals[u.id];
 assert.ok(Math.hypot(dest.x-x,dest.y-y)>400);
 run(45);assert.ok(Math.hypot(u.x-x,u.y-(y+36))>60);assert.ok(!u.attack);
});
test('avoidance keeps a traveling trio together while forced runs stay independent',()=>{
 const {r,p,run}=setup(131);
 const [u,v]=p.team;
 command(p,{action:'Avoid',x:u.x-110,y:u.y});
 run(240);
 assert.ok(Math.hypot(u.x-v.x,u.y-v.y)<250);
 assert.ok(r.state.exploration.marches.has(p.owner));
 loaded(p);
 for(const action of ['Flee','Extract']){
  command(p,{action,x:u.x+900,y:u.y});run(1);
  assert.ok(!r.state.exploration.marches.has(p.owner));
 }
});
test('a map waypoint cannot accidentally replace a gate run or queue behind Flee',()=>{
 const {p,r,goal}=setup(128);
 const other=r.world.sites.find(s=>s.kind==='start'&&s.id!==goal);
 loaded(p);
 for(const action of ['Flee','Extract']){
  command(p,{action,...deploy(other.id)});
  const saved=p.order;
  command(p,{action:'Queue',goal});
  assert.equal(p.directive,action);
  assert.equal(p.order,saved);
  assert.deepEqual(p.queue,[]);
 }
 command(p,{action:'Rally',goal});
 assert.equal(p.directive,'Rally');
});
