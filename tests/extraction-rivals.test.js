import {loaded,starter} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advance,join,leave,lifetime} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';
import {snapshot} from '../server/extraction-stream.js';
import {rivalTarget,updateRivals} from '../server/extraction-rivals.js';
import {occupancy,patrolCells,patrols} from '../server/extraction-pressure.js';
import {choosePatrol,sound} from '../server/extraction-presence.js';
import {deploy} from '../src/expedition/travel.js';

const bots=r=>[...r.parties.values()].filter(p=>p.rival);
function setup(epoch=128){
 const r=createWorld(epoch),posts=r.world.sites.filter(s=>s.kind==='start');
 const enter=i=>join(r,'guest'+i,{goal:posts[i].id});
 const a=enter(0);
 function manage(t){r.clock=t;updateRivals(r,join,leave,lifetime);}
 manage(0);
 return {r,posts,a,enter,manage};
}
test('rival arrivals are staggered, hidden, seeded, and never inflate player counts',()=>{
 assert.deepEqual([0,1,2,3,12].map(rivalTarget),[0,2,1,0,0]);
 const {r,a,enter,manage}=setup();
 manage(11);assert.equal(bots(r).length,0);
 manage(12);assert.equal(bots(r).length,1);
 manage(57);assert.equal(bots(r).length,2);
 assert.equal(enter(0),a);
 assert.equal(snapshot(r).count,1);
 assert.deepEqual(snapshot(r,a).relations,[]);
 const [b,c]=bots(r);
 assert.equal(b.bag.caches,a.bag.caches);assert.equal(b.bag.drops,a.bag.drops);
 assert.notEqual(b.bag.items,c.bag.items);
 assert.ok(b.team.every(u=>u.partyId===b.runId&&u.chassis.aiPolicy!=='shambler'));
 Object.assign(b.team[0],{x:a.team[0].x+60,y:a.team[0].y});
 const [rel]=snapshot(r,a).relations;
 assert.equal(rel.npc,true);assert.match(rel.id,/-AI/);
 command(a,{action:'Relation',partyId:rel.id,value:true});
 assert.ok(r.state.exploration.canAttack(a.team[0],b.team[0]));
 loaded(b);loaded(c);enter(1);manage(58);
 assert.equal(c.directive,'Extract');assert.equal(b.directive,'Rally');
 enter(2);manage(59);
 assert.equal(b.directive,'Extract');assert.equal(snapshot(r).count,3);
 assert.equal(bots(r).length,2);
 leave(r,'guest0');leave(r,'guest1');leave(r,'guest2');
 advance(r,59.1);
 assert.equal(r.parties.size,0);assert.equal(r.state.units.length,0);assert.equal(r.roster.size,0);
});
test('only humans scale waves and distant rivals never call hordes or spawn along exit paths',()=>{
 const {r,a,manage}=setup();manage(12);
 const [b]=bots(r);
 assert.equal(patrolCells(r).length,2);
 assert.equal(occupancy(r.parties.values()).size,1);
 let peak=0;
 for(let i=0;i<100;i++){
  r.clock=90+i;r.state.time=r.clock;patrols(r);
  const local=r.state.units.filter(u=>u.owner===1&&Math.hypot(u.x-b.team[1].x,u.y-b.team[1].y)<1500);
  peak=Math.max(peak,local.length);
 }
 assert.ok(peak>0&&peak<=3);
 loaded(b);command(b,{action:'Extract'},null);assert.equal(patrolCells(r).length,1);
 command(b,{action:'Hold'},null);
 b.team.forEach((u,i)=>Object.assign(u,{x:a.team[i].x,y:a.team[i].y+75}));
 r.clock=10;
 assert.equal(patrolCells(r).length,1);
 assert.equal(snapshot(r,a).wave,false);
});

test('occupied posts defer deployment and late worlds do not backfill',()=>{
 const {r,posts,manage}=setup();
 for(const post of posts)r.state.units.push({...deploy(post.id),owner:1,hp:10});
 manage(12);assert.equal(bots(r).length,0);
 r.state.units=r.state.units.filter(u=>u.owner!==1);
 manage(22);assert.equal(bots(r).length,1);
 manage(lifetime-600);assert.equal(bots(r).length,1);
 loaded(bots(r)[0]);manage(lifetime-480);assert.equal(bots(r)[0].directive,'Extract');
 const late=setup();late.manage(lifetime-600);assert.equal(bots(late.r).length,0);
 assert.equal(bots(r).length,1);
});
test('satisfied crews walk out through real channels, wounded crews retreat and dead carriers drop once',()=>{
 const {r,a,manage}=setup();manage(12);manage(57);
 const [b,c]=bots(r);
 const loot=(p,value)=>{p.bag.items.push({looterId:p.team[0].id,kind:'relic',value});p.bag.value=value;};
 loot(b,b.rival.goal);loot(c,25);
 const victim=c.team[0];victim.hp=0;
 resolveParty(c,[victim]);resolveParty(c,[victim]);
 assert.equal(a.bag.drops.length,1);assert.equal(a.bag.drops[0].value,25);
 for(const u of c.team)u.hp=1;
 manage(58);
 assert.equal(b.directive,'Extract');assert.notEqual(c.directive,'Extract');
 loaded(c);manage(58.5);assert.equal(c.directive,'Extract');
 assert.equal(b.risk.secured,0);
 for(const u of b.team)Object.assign(u,b.state.exploration.goals[u.id]);
 resolveParty(b,[]);assert.equal(b.risk.secured,0);
 r.state.time+=30;resolveParty(b,[]);
 assert.equal(b.done,'extracted');assert.equal(b.risk.secured,b.rival.goal);
 manage(59);assert.ok(!r.roster.has(b.runId));assert.ok(!r.parties.has(b.rival.key));
 assert.equal(a.risk.secured,0);
});
test('same 30/15/10 Hz sequence reproduces shared combat and autonomous travel',()=>{
 function run(){
  const {r,a}=setup();
  for(const hz of [30,15,10])for(let i=0;i<hz*2;i++)advance(r,12+r.state.time,1/hz);
  const [b]=bots(r);
  assert.ok(b.order||b.room||b.team.some(u=>u.focus!=null));
  return [snapshot(r,a),snapshot(r,b),r.state.units.map(u=>[u.id,u.x,u.y,u.hp])];
 }
 assert.deepEqual(run(),run());
});
function wander(obstacles=[],patch={}){
 const paths={1:{x:1550,y:1000}};
 const r={arena:{obstacles,terrain:[],bounds:{right:5000,bottom:5000}},state:{time:9,exploration:{patrols:paths}},random:()=>.3,noise:new Map()};
 const u={id:2,x:1000,y:1000,hp:10},v={id:1,x:1300,y:1000,hp:10,...patch};
 choosePatrol(r,u,[],[v]);
 return {r,u,v,paths};
}
test('loose drift leaves a gap and never follows through walls, chains, fighters or scripted groups',()=>{
 const {r,u,v,paths}=wander();
 assert.ok(u.drifting);assert.ok(paths[2].x>u.x&&paths[2].x<=v.x-95);
 const x=paths[2].x;v.x=1640;assert.equal(paths[2].x,x);
 assert.ok(!wander([{x:1100,y:850,w:45,h:300}]).u.drifting);
 for(const patch of [{eventKind:'guard'},{attack:{}},{focus:33},{drifting:true},{fixtureBell:7},{lastSeen:{}},{hp:0},{x:1550},{x:1040}])
  assert.ok(!wander([],patch).u.drifting);
 sound(r,{x:800,y:1000},'combat');choosePatrol(r,u,[],[v]);
 assert.ok(paths[2].x<u.x);
});

test('the real worker settles only the human account on rotation with rivals present',{timeout:12000},async t=>{
 const {Worker}=await import('node:worker_threads');
 const url=new URL('../server/extraction-worker.js',import.meta.url);
 const worker=new Worker(`
  const {parentPort}=require('node:worker_threads');
  let now=128*5400000;
  Date.now=()=>now;
  let pulse;
  global.setInterval=fn=>{pulse=fn;};
  parentPort.on('message',m=>{
   if(m.step){now+=m.step;pulse();}
  });
  import(${JSON.stringify(url.href)}).then(()=>parentPort.postMessage({ready:true}));
 `,{eval:true});
 t.after(()=>worker.terminate());
 const awards=[],key='person',goal=createWorld(128).world.sites.find(s=>s.kind==='start').id;
 await new Promise((resolve,reject)=>{
  worker.on('error',reject);
  worker.on('message',m=>{
   try{
    if(m.ready){
     worker.postMessage({key,kind:'connect'});
     worker.postMessage({key,kind:'command',deployment:starter(128),cmd:{action:'Join',goal,epoch:128}});
     for(const step of [250,12000,45000])worker.postMessage({kind:'pulse',step});
     worker.postMessage({key,kind:'connect',step:5400000});
    }else{
     if(m.worldCheckpoint){
      for(const effect of m.effects){assert.equal(effect.key,key);if(effect.award)awards.push(effect.award.result.reason);}
      return;
     }
     assert.equal(m.key,key);
     if(!m.text)return;
     const data=JSON.parse(m.text);
     assert.ok(!data.error);
     if(data.epoch===129){
      assert.equal(data.count,0);
      assert.deepEqual(awards,['rotation']);resolve();
     }else if(data.active)assert.equal(data.count,1);
    }
   }catch(e){reject(e);}
  });
 });
});
