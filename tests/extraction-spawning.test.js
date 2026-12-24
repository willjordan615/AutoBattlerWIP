import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {patrols,undeadBudget} from '../server/extraction-pressure.js';
import {classifySpawn,findPack,markVisited,roomQuiet,walkable} from '../server/extraction-spawning.js';
import {choosePatrol,sound,recentNoise,combatNoise,noiseLifetime} from '../server/extraction-presence.js';
import {snapshot} from '../server/extraction-stream.js';
import {visible,spotted,sightRadius} from '../src/expedition/cover.js';
import {createContactReveal} from '../src/expedition/contact-reveal.js';
import {rng} from '../src/simulation.js';
import {open,W,H} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';

const hero=(x,y,id=1)=>({x,y,id,hp:100,owner:0});
function fixture(obstacles=[],terrain=[]){
 return {clock:100,world:{blocked:new Set(),water:new Set(),bridges:new Set()},arena:{bounds:{right:14400,bottom:19200},obstacles,terrain,contactSight:480},roomLots:new Map(),roomVisited:new Map(),random:rng(123)};
}
test('every eye matters, clearance rejects close emergence, and solid cover outranks wheat',()=>{
 const p={x:1600,y:1000},a=hero(1000,1000),b=hero(1650,1000,2);
 const openRun=fixture();
 assert.equal(classifySpawn(openRun,p,[a]),null);
 assert.equal(classifySpawn(openRun,{x:1900,y:1000},[a]).tier,0);
 assert.equal(classifySpawn(openRun,{x:1900,y:1000},[a,b]),null);
 const wall=fixture([{x:1275,y:800,w:50,h:400}]);
 assert.equal(classifySpawn(wall,p,[a]).tier,1);
 assert.equal(classifySpawn(wall,p,[a,b]),null);
 assert.equal(classifySpawn(wall,{x:1300,y:1000},[a]),null);
 const wheat=fixture([],[{x:1500,y:830,w:240,h:320,tags:['obscure']}]);
 assert.equal(classifySpawn(wheat,p,[a]).tier,2);
 assert.equal(classifySpawn(wheat,p,[a,hero(1700,1000,2)]),null);
 assert.equal(classifySpawn(wheat,p,[a],[{x:1640,y:1000}]),null);
});
test('buildings require clear exits and cannot refill with zombies just after a visit',()=>{
 const run=fixture(),p={x:1800,y:1800},exit={x:1800,y:2200},lot=4+4*W;
 run.roomLots.set(lot,{center:p,exit});run.world.blocked.add(lot);
 const eyes=[hero(1100,1800)];
 run.arena.obstacles.push({x:1600,y:1600,w:36,h:400},{x:1964,y:1600,w:36,h:400},
  {x:1600,y:1960,w:124,h:40},{x:1876,y:1960,w:124,h:40});
 assert.equal(classifySpawn(run,p,eyes).tier,3);
 assert.deepEqual(classifySpawn(run,p,eyes).exit,exit);
 markVisited(run,[hero(1800,2000)]);assert.equal(classifySpawn(run,p,eyes),null);
 run.clock+=roomQuiet+1;markVisited(run,eyes);assert.equal(classifySpawn(run,p,eyes).tier,3);
 run.arena={...run.arena,obstacles:[...run.arena.obstacles,{x:1724,y:1960,w:152,h:40}]};
 assert.equal(classifySpawn(run,p,eyes),null);
});
test('unsafe packs are deferred rather than forced into view',()=>{
 const run=fixture(),anchor=hero(7200,9600);
 const eyes=[anchor];
 for(let i=0;i<16;i++)eyes.push(hero(anchor.x+950*Math.cos(i*Math.PI/8),anchor.y+950*Math.sin(i*Math.PI/8),i+2));
 const points=findPack(run,anchor,6,eyes,[],[{x:0,y:0},{x:1000,y:0}]);
 assert.deepEqual(points,[]);
});
function scenario(seed,count){
 const r=createWorld(seed,22),sites=r.world.sites.filter(s=>s.kind==='start'),positions=[];
 for(let i=0;i<W*H;i++)if(open(r.world,i)&&positions.every(p=>Math.hypot(p.x-deploy(i).x,p.y-deploy(i).y)>2200))positions.push(deploy(i));
 for(let i=0;i<count;i++){
  const p=join(r,String(i),{goal:sites[i%3].id});
  if(count>3)p.team.forEach((u,j)=>{u.x=positions[i].x+64*(j-1);u.y=positions[i].y;});
 }
 return r;
}
test('seeded shared-world packs have zero visible births and repeat exactly, including 12 squads',()=>{
 let births=0;
 for(const seed of [128,129,130,131,132,133]){
  for(const count of [1,4,12]){
   const r=scenario(seed,count),again=scenario(seed,count);
   patrols(r);patrols(again);
   const heroes=r.state.units.filter(u=>u.owner!==1),zombies=r.state.units.filter(u=>u.owner===1);
   births+=zombies.length;
   assert.ok(zombies.length<=undeadBudget);
   assert.deepEqual(zombies.map(u=>[u.id,u.x,u.y,u.type]),again.state.units.filter(u=>u.owner===1).map(u=>[u.id,u.x,u.y,u.type]));
   for(const u of zombies){
    assert.ok(walkable(u,r.arena));
    assert.ok(!heroes.some(h=>visible(r.arena,h,u)));
    assert.ok(u.menuSpawnTime==null);
    for(const p of r.parties.values())assert.ok(!snapshot(r,p).units.some(a=>a.id===u.id));
   }
  }
 }
 assert.ok(births>100,births);
});
test('an existing hidden shambler appears on genuine sight entry, not a new spawn',()=>{
 const r=scenario(128,1),p=r.parties.get('0');
 patrols(r);
 const u=r.state.units.find(u=>u.owner===1);assert.ok(u);
 assert.ok(!snapshot(r,p).units.some(a=>a.id===u.id));
 u.x=p.team[0].x+100;u.y=p.team[0].y;
 assert.ok(spotted(r.arena,p.team,u));
 assert.ok(snapshot(r,p).units.some(a=>a.id===u.id));
});
test('noise attracts idle locals, expires, never creates actors or overrides a live target',()=>{
 const r=scenario(128,1),p=r.parties.get('0');
 const h=p.team[0],u={...h,id:12345,owner:1,focus:null,attack:null,x:h.x+100,y:h.y};
 r.state.units.push(u);u.patrolHome={x:u.x,y:u.y};
 combatNoise(r,[{kind:'attackRelease',x:h.x,y:h.y}]);
 assert.equal(r.noise.size,1);
 const num=r.state.units.length;
 choosePatrol(r,u,[h]);
 assert.ok(r.state.exploration.patrols[u.id]);
 assert.ok(Math.hypot(r.state.exploration.patrols[u.id].x-h.x,r.state.exploration.patrols[u.id].y-h.y)<100);
 assert.equal(r.state.units.length,num);
 u.focus=h.id;choosePatrol(r,u,[h]);assert.ok(!r.state.exploration.patrols[u.id]);
 r.state.time+=noiseLifetime+1;recentNoise(r);assert.equal(r.noise.size,0);
 r.stock.lootFeed.events=[{id:1,time:r.state.time,x:h.x,y:h.y}];r.stock.lootFeed.serial=1;
 recentNoise(r);assert.equal([...r.noise.values()][0].kind,'loot');
});
test('visibility transition is subtle, immediate for threats and baseline reconnect, and bounded',()=>{
 const reveal=createContactReveal(),h=hero(1000,1000),z={...hero(1660,1000,42),owner:1,maxHp:100};
 reveal.observe([h],0,true);
 reveal.observe([h,z],50);
 assert.equal(reveal.opacity(z,50),.78);assert.equal(reveal.opacity(z,270),1);
 assert.equal(reveal.opacity(z,50,true),1);
 reveal.observe([h,{...z,focus:1}],70);assert.equal(reveal.opacity(z,70),1);
 reveal.observe([h],80);assert.equal(reveal.size(),0);
 reveal.observe([h,z],90,true);assert.equal(reveal.opacity(z,90),1);
});
test('idle wander and migration remain limited; remembered pursuit expires',()=>{
 const r=fixture();
 r.state={time:20,exploration:{patrols:{}}};r.noise=new Map();
 const u={x:4000,y:4000,id:77,owner:1,hp:10,focus:null},home={x:u.x,y:u.y};
 const h=hero(5500,4000);
 choosePatrol(r,u,[h]);
 const first=r.state.exploration.patrols[u.id];
 assert.ok(first);assert.ok(Math.hypot(first.x-home.x,first.y-home.y)<=400.001);
 assert.ok(u.migrateAt>20);
 u.x=first.x;u.y=first.y;r.state.time=21;
 choosePatrol(r,u,[h]);const wander=r.state.exploration.patrols[u.id];
 assert.ok(wander);assert.ok(Math.hypot(wander.x-u.patrolHome.x,wander.y-u.patrolHome.y)<=800);
 u.lastSeen={x:u.x+200,y:u.y,until:24};r.state.time=23;choosePatrol(r,u,[h]);
 assert.equal(r.state.exploration.patrols[u.id],u.lastSeen);
 r.state.time=25;choosePatrol(r,u,[h]);assert.equal(u.lastSeen,undefined);
 assert.notEqual(r.state.exploration.patrols[u.id]?.until,24);
});
test('quiet solo windows allow bounded roamers even with noise, occupied chunks accumulate only bounded packs',()=>{
 const r=scenario(129,1),h=r.parties.get('0').team[0];
 r.clock=70;sound(r,h,'combat');patrols(r);
 assert.ok(r.state.units.filter(u=>u.owner===1).length<=3);
 r.clock=92;patrols(r);assert.ok(r.state.units.some(u=>u.owner===1));
 for(let t=93;t<125;t++){r.clock=t;r.state.time=t;patrols(r);}
 assert.ok(r.state.units.filter(u=>u.owner===1).length<=undeadBudget);
 const fresh=createWorld(r.epoch+1,0);assert.equal(fresh.noise.size,0);assert.equal(fresh.roomVisited.size,0);
});

