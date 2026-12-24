import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld,W} from '../src/expedition/world.js';
import {deploy,landscape} from '../src/expedition/travel.js';
import {encounter,assignPoint,stepBattle} from '../src/expedition/undead.js';
import {directive,defended,escapePoint} from '../src/expedition/orders.js';
import {sweep,cancelSweep} from '../src/expedition/sweep.js';
import {pack} from '../src/expedition/loot.js';
import {stocked,containers} from '../src/expedition/furniture.js';
import {makeChassis} from '../src/simulation.js';
const w=generateWorld(617),arena=landscape(w);
function setup(id,types){
 const b=encounter(arena,deploy(id),617,{getItem:()=>JSON.stringify(types.map(makeChassis))});
 b.nextGroup=Infinity;return b;
}
test('idle parties navigate to all four containers per room and split the work',()=>{
 for(const types of [['bruiser'],['rogue','bruiser','ranged']]){
  const bag=pack(w);
  for(const room of w.rooms.filter(r=>!r.secondary)){
   const b=setup(room.plan.doors[0].id,types),main=bag.caches.get(room.id);
   assignPoint(b,room.id-W);
   const expected=containers(main).flatMap(c=>c.items);
   assert(containers(main).every(c=>c.items.length>=2));
   let max=0;
   for(let n=0;n<1300&&stocked(main);n++){
    stepBattle(b);sweep(bag,b,room);
    max=Math.max(max,bag.jobs.filter(c=>c.search).length);
   }
   assert(!stocked(main),room.name+' '+types+' '+JSON.stringify(containers(main).map(c=>[c.type,c.items.length,c.worker?.x,c.worker?.y,c.center])));
   assert(expected.every(i=>bag.items.includes(i)));
   assert(max>=Math.min(2,types.length));
   cancelSweep(bag);
  }
 }
});
test('forced travel breaks engagement and escapes while the undead remain hostile',()=>{
 for(const mode of ['Flee','Extract']){
  const origin=deploy(w.sites[0].id),b=setup(origin.id,['bruiser']);
  const u=b.team[0],enemy=b.live.spawnAt({x:u.x-180,y:u.y,type:'bruiser'});
  stepBattle(b);assert.equal(u.focus,enemy.id);
  const goal=mode==='Flee'?escapePoint(b,w,u):w.sites.at(-1).id;
  directive(b,mode);assignPoint(b,goal);
  const old=Math.hypot(u.x-deploy(goal).x,u.y-deploy(goal).y);
  stepBattle(b);
  assert.equal(enemy.focus,u.id);
  for(let i=0;i<100;i++){stepBattle(b);assert.equal(u.focus,null);}
  assert(Math.hypot(u.x-deploy(goal).x,u.y-deploy(goal).y)<old-100);
 }
});
test('only aggressive parties accept a visible horde and defensive parties avoid even one',()=>{
 const b=setup(w.sites[0].id,['rogue','bruiser']);
 const hero=b.team[0];
 b.live.spawnAt({x:hero.x,y:hero.y+160});
 assert(!defended(b));
 b.stance='Defensive';assert(defended(b));
 b.stance='Normal';
 for(let i=0;i<3;i++)b.live.spawnAt({x:hero.x+80*i,y:hero.y+240});
 assert(defended(b));
 b.stance='Aggressive';assert(!defended(b));
});
test('undead investigate a fixed last sighting and forget it after five seconds',()=>{
 const b=setup(w.sites[0].id,['bruiser']);
 const u=b.team[0],enemy=b.live.spawnAt({x:u.x-280,y:u.y,type:'bruiser'});
 directive(b,'Hold');stepBattle(b);assert.equal(enemy.focus,u.id);
 const sighting=enemy.lastSeen;
 u.y+=1000;stepBattle(b);
 assert.equal(enemy.focus,null);
 assert.equal(b.state.exploration.patrols[enemy.id],sighting);
 assert(sighting.y!==u.y);
 for(let i=0;i<155;i++)stepBattle(b);
 assert(!enemy.lastSeen);
 assert.notEqual(b.state.exploration.patrols[enemy.id],sighting);
});
test('abandoning a search clears progress and never awards unfinished loot',()=>{
 const room=w.rooms[0],b=setup(room.id,['rogue']),bag=pack(w);
 assignPoint(b,room.id-W);
 for(let n=0;n<350&&!bag.search;n++){stepBattle(b);sweep(bag,b,room);}
 assert(bag.search);
 const job=bag.jobs.find(c=>c.search);
 cancelSweep(bag);directive(b,'Extract');assignPoint(b,w.sites.at(-1).id);
 for(let n=0;n<120;n++)stepBattle(b);
 assert(!job.search&&!job.worker&&job.items.length);
 assert.equal(bag.value,0);
});

