import test from 'node:test';
import assert from 'node:assert/strict';
import {encounter,stepBattle,packPressure,assignPoint,evacuate} from '../src/expedition/undead.js';
import {directive,respondToPressure} from '../src/expedition/orders.js';
import {generateWorld} from '../src/expedition/world.js';
import {landscape,deploy} from '../src/expedition/travel.js';

const world=generateWorld(7),arena=landscape(world),start=deploy(world.sites[0].id);
for(const mode of ['Hold','Rally','Loot']){
 test('Extraction defends during '+mode,()=>{
  const b=encounter(arena,start,7);
  b.nextGroup=999;
  b.state.units=b.team=[b.team.find(u=>u.type==='bruiser')];
  b.stance='Defensive';
  directive(b,mode);
  const goal={x:b.team[0].x,y:start.y};
  b.state.exploration.goals[b.team[0].id]=goal;
  const z=b.live.spawnAt({x:b.team[0].x,y:start.y+32,type:'bruiser',bodyMod:'skeletal'});
  for(let i=0;i<120&&z.hp>0;i++){respondToPressure(b,world);stepBattle(b);}
  assert.equal(z.hp,0);
  stepBattle(b);
  assert.equal(b.directive,mode);
  assert.equal(b.state.exploration.goals[b.team[0].id],goal);
 });
}
test('Patrol pressure follows surviving squad size',()=>{
 assert.deepEqual([0,1,2,3].map(packPressure),[0,.5,.75,1]);
});
for(const mode of ['Extract','Flee']){
 test(mode+' ignores an attacking skeleton',()=>{
  const b=encounter(arena,start,7);
  b.nextGroup=999;
  const z=b.live.spawnAt({x:b.team[0].x,y:start.y+32,type:'bruiser'});
  directive(b,'Rally');
  stepBattle(b);
  directive(b,mode);
  for(let i=0;i<80;i++){respondToPressure(b,world);stepBattle(b);}
  assert.equal(z.hp,z.maxHp);
  assert.ok(b.team.every(u=>u.focus==null&&!u.attack));
 });
}
test('Gate arrivals leave independently without party pacing',()=>{
 const b=encounter(arena,start,7);
 directive(b,'Extract');assignPoint(b,world.sites[0].id);
 assert.equal(b.state.exploration.march,null);
 const first=b.team[0];
 b.team[1].y+=150;b.team[2].y+=160;
 assert.equal(evacuate(b),1);
 assert.ok(!b.state.units.includes(first)&&first.hp>0);
 assert.equal(b.team.length,2);
 assert.equal(evacuate(b),0);
 directive(b,'Rally');assert.equal(b.state.objectivePolicy,undefined);
});
test('Flee redirects a runner under fire at the waypoint',()=>{
 const b=encounter(arena,start,7);
 b.nextGroup=999;
 directive(b,'Flee');assignPoint(b,world.sites[0].id);
 const u=b.team[0],z=b.live.spawnAt({x:u.x,y:start.y+32,type:'bruiser'});
 z.focus=u.id;
 const x=u.x,y=u.y;
 for(let i=0;i<20;i++){respondToPressure(b,world);stepBattle(b);}
 assert.ok(Math.hypot(u.x-x,u.y-y)>5);
 assert.equal(z.hp,z.maxHp);
});
test('Extract moves even with an attacking skeleton and lagging teammate',()=>{
 const b=encounter(arena,start,7);
 b.nextGroup=999;
 directive(b,'Extract');assignPoint(b,world.sites.find(s=>s.kind==='exit').id);
 const u=b.team[0],z=b.live.spawnAt({x:u.x,y:start.y+32,type:'bruiser'});
 const x=u.x,y=u.y;
 for(let i=0;i<25;i++){respondToPressure(b,world);stepBattle(b);}
 assert.ok(Math.hypot(u.x-x,u.y-y)>8);
 assert.equal(z.hp,z.maxHp);
});
