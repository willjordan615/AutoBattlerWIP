import test from 'node:test';
import assert from 'node:assert/strict';
import {pack,collect,settle,balance,updatePotions} from '../src/expedition/loot.js';
import {generateWorld,W} from '../src/expedition/world.js';
import {deploy,landscape} from '../src/expedition/travel.js';
import {encounter,stepBattle,assignPoint} from '../src/expedition/undead.js';
import {stats,makeChassis} from '../src/simulation.js';

const w=generateWorld(617);
function setup(room){
 const b=encounter(landscape(w),deploy(room.id),617,{getItem:()=>JSON.stringify(['rogue','bruiser'].map(makeChassis))});
 b.nextGroup=Infinity;
 return b;
}
test('seeded loot, physical entry, single collection and squad equipment',()=>{
 const bag=pack(w);
 assert.deepEqual(bag,pack(generateWorld(617)));
 const b=setup(w.rooms[0]),before=b.team.map(stats);
 for(const room of w.rooms){
  const party=setup(room);
  assert.equal(collect(bag,party,room),undefined);
  assignPoint(party,room.id-W);
  for(let n=0;n<450&&!party.team.some(u=>Math.hypot(u.x-deploy(room.id).x,u.y-deploy(room.id).y+400)<100);n++)stepBattle(party);
  b.team.forEach((u,i)=>Object.assign(u,{x:party.team[i].x,y:party.team[i].y}));
  assert(collect(bag,b,room));
  assert.equal(collect(bag,b,room),undefined);
 }
 assert.equal(bag.items.length,13);
 assert.equal(bag.potions,2);
 b.team.forEach((u,i)=>{
  assert.equal(stats(u).damage,before[i].damage+2);
  assert.equal(stats(u).speed,before[i].speed+18);
 });
 assert.equal(bag.value,bag.items.reduce((n,i)=>n+i.value,0));
});
test('potion uses shared Regen, preserves native Regen and retains its value',()=>{
 const b=setup(w.rooms[0]),bag=pack(w),[a,c]=b.team;
 c.chassis.passives.push('regen');
 bag.potions=1;bag.value=15;
 updatePotions(bag,b);assert.equal(bag.potions,1);
 a.hp=a.maxHp*.5;
 const hp=a.hp;
 while(b.state.time<10.1){updatePotions(bag,b);stepBattle(b);}
 assert(Math.abs(a.hp-hp-20)<.1);
 assert(!a.chassis.passives.includes('regen'));
 assert(c.chassis.passives.includes('regen'));
 assert.equal(bag.potions,0);assert.equal(bag.value,15);
});
test('extraction banks once, defeat pays nothing and unavailable storage is explicit',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const bag=pack(w);bag.value=150;
 settle(bag,true,storage);settle(bag,true,storage);
 assert.equal(balance(storage),150);
 const lost=pack(w);lost.value=200;
 assert.equal(settle(lost,false,storage).earned,0);
 assert.equal(balance(storage),150);
 assert.equal(settle({...pack(w),value:20},true,{getItem:()=>null,setItem(){throw Error();}}).total,null);
});
