import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,createWorld,join,leave,lifetime,rotation} from '../server/extraction-world.js';
import {occupancy,wave} from '../server/extraction-pressure.js';
import {snapshot} from '../server/extraction-stream.js';
import {command} from '../server/extraction-party.js';
import {applySnapshot} from '../src/expedition/shared.js';
import {pack} from '../src/expedition/loot.js';
import {finishRun} from '../server/extraction-exit.js';

function setup(){
 const r=createWorld(128,0);
 const starts=r.world.sites.filter(s=>s.kind==='start');
 const a=join(r,'one',{goal:starts[0].id});
 const b=join(r,'two',{goal:starts[1].id});
 return {r,a,b};
}
test('active player squad limit spans all posts and excludes rivals and completed runs',()=>{
 const limit=20;
 const r=createWorld(128),posts=r.world.sites.filter(s=>s.kind==='start');
 const enter=i=>join(r,'p'+i,{goal:posts[i%posts.length].id});
 join(r,'rival',{goal:posts[0].id},{key:'rival'});
 const first=enter(0);
 for(let i=1;i<limit;i++)enter(i);
 const next=r.nextId;
 assert.equal(enter(0),first);
 assert.throws(()=>enter(limit),/Map full \(20 squads\)/);
 assert.equal(r.nextId,next);
 assert.ok(!r.parties.has('p'+limit));
 assert.equal(snapshot(r).count,limit);
 finishRun(first,'eliminated');
 assert.equal(enter(limit).owner,first.owner);
 assert.throws(()=>enter(limit+1),/Map full/);
 leave(r,'p1');
 assert.ok(enter(limit+1));
 assert.equal(snapshot(r).count,limit);
});
test('hour and a half boundary, quiet periods and distinct squad counts',()=>{
 assert.equal(lifetime,5400);
 assert.equal(rotation(5399999),0);assert.equal(rotation(5400000),1);
 assert.equal(wave(0,20),null);
 assert.equal(wave(1,70),null);
 assert.ok(wave(1,20).interval>wave(2,20).interval);
 const {r,a,b}=setup();
 assert.equal(join(r,'one',{}),a);
 assert.equal(occupancy(r.parties.values()).size,2);
 assert.equal(snapshot(r,a).count,2);
 assert.equal(snapshot(r,a).units.length,3);
 assert.equal(a.bag.caches,b.bag.caches);
 assert.notEqual(a.bag.items,b.bag.items);
 leave(r,'two');
 assert.equal(snapshot(r,a).count,1);
 assert.ok(!r.state.units.some(u=>u.owner===b.owner));
});
test('nearby parties share one fight, positions and casualties',()=>{
 const {r,a,b}=setup();
 b.team.forEach((u,i)=>{u.x=a.team[i].x;u.y=a.team[i].y+40;});
 assert.equal([...occupancy(r.parties.values())][0].length,2);
 command(b,{action:'Hold'});
 command(a,{action:'Relation',partyId:b.runId,value:true});
 assert.equal(a.directive,'Rally');
 const first=snapshot(r,a);
 assert.equal(first.units.length,6);
 const client={state:{}};
 applySnapshot(client,pack(r.world),JSON.parse(JSON.stringify(first)));
 assert.equal(client.team.length,3);
 const before=r.state.units.reduce((n,u)=>n+u.hp,0);
 for(let i=0;i<75;i++)advance(r,i/30);
 assert.ok(r.state.units.reduce((n,u)=>n+u.hp,0)<before);
 const one=snapshot(r,a),two=snapshot(r,b);
 assert.deepEqual(one.units.map(u=>[u.id,u.hp]),two.units.map(u=>[u.id,u.hp]));
});
test('unoccupied chunks do not spawn; quiet windows permit bounded wandering patrols',()=>{
 const {r,a}=setup();leave(r,'two');
 advance(r,7);
 assert.ok(r.state.units.filter(u=>u.owner===1).length<=3);
 advance(r,22);
 assert.ok(r.state.units.some(u=>u.owner===1));
 advance(r,70);
 assert.ok(r.state.units.filter(u=>u.owner===1).length<=36);
 leave(r,'one');advance(r,120);assert.equal(r.state.units.length,0);
});

test('two squads cannot collect or cancel the same chest search',async()=>{
 const {sweep,cancelSweep}=await import('../src/expedition/sweep.js');
 const {r,a,b}=setup(),room=r.world.rooms[0],cache=a.bag.caches.get(room.id);
 a.team=[a.team[0]];b.team=[b.team[0]];
 for(const p of [a,b]){
  const u=p.team[0];u.x=cache.center.x;u.y=cache.center.y;
 }
 sweep(a.bag,a,room);sweep(b.bag,b,room);
 cancelSweep(b.bag);
 assert.equal(cache.worker,a.team[0]);
 r.state.time+=4;
 sweep(b.bag,b,room);
 assert.equal(b.bag.items.length,0);
 assert.ok(sweep(a.bag,a,room).length);
 assert.equal(cache.items.length,0);
});
test('map rotation produces a fresh map with no old squads',()=>{
 const boundary=5400000;
 const {r}=setup();
 const fresh=createWorld(rotation((r.epoch+1)*boundary));
 assert.notEqual(fresh.seed,r.seed);
 assert.equal(snapshot(fresh).count,0);
 assert.equal(snapshot(fresh).left,5400);
});

test('more than ten squads can drop into the same occupied post and fight',()=>{
 const r=createWorld(128,0);
 const goal=r.world.sites.find(s=>s.kind==='start').id;
 for(let i=0;i<12;i++)join(r,String(i),{goal});
 assert.equal(r.state.units.length,36);
 const first=r.parties.get('0').team[1];
 for(const u of r.state.units)assert.ok(Math.hypot(u.x-first.x,u.y-first.y)<200);
 const owners=new Set(r.state.units.map(u=>u.owner));
 assert.equal(owners.size,12);
 assert.ok(!owners.has(1));
 advance(r,0);
 assert.equal(snapshot(r,r.parties.get('9')).count,12);
 assert.equal(join(r,'9',{goal}),r.parties.get('9'));
 assert.throws(()=>join(r,'extra',{goal:-1}),/watch post/);
 const released=r.parties.get('5').owner;
 leave(r,'5');
 assert.equal(join(r,'extra',{goal}).owner,released);
 const hp=()=>r.state.units.filter(u=>u.owner!==1).reduce((sum,u)=>sum+u.hp,0);
 const initial=hp();
 command(r.parties.get('0'),{action:'Default',value:true});
 for(let i=1;i<=60&&hp()===initial;i++)advance(r,i/30);
 assert.ok(hp()<initial);
});

test('watch post warnings follow live players and ignore undead',()=>{
 const r=createWorld(128,0);
 const goal=r.world.sites.find(s=>s.kind==='start').id;
 const a=join(r,'a',{goal});
 join(r,'b',{goal});
 leave(r,'b');
 assert.deepEqual(snapshot(r).occupied,[goal]);
 r.state.units.push({...a.team[0],owner:1});
 for(const u of a.team)u.x+=1000;
 assert.deepEqual(snapshot(r).occupied,[]);
});

