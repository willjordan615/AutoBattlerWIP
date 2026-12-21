import {updateRelics} from '../src/expedition/relics.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pack,collect,restock,settle,balance,updatePotions} from '../src/expedition/loot.js';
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
test('every room supports a timed search with personal gear and shared value',()=>{
 const bag=pack(w);
 assert.deepEqual(bag,pack(generateWorld(617)));
 for(const room of w.rooms){
  const b=setup(room),before=b.team.map(stats);
  assert.equal(collect(bag,b,room),undefined);
  assert.equal(bag.search,null);
  assignPoint(b,room.id-W);
  let finds;
  for(let n=0;n<500&&!finds;n++){
   stepBattle(b);
   finds=collect(bag,b,room);
  }
  assert(finds,room.name);
  assert.equal(collect(bag,b,room),undefined);
  b.team.forEach((u,i)=>{
   const owns=kind=>finds.some(item=>item.kind===kind&&item.looterId===u.id);
   assert.equal(stats(u).damage,before[i].damage+(owns('damage')?2:0));
   assert.equal(stats(u).speed,before[i].speed+(owns('speed')?18:0));
  });
 }
 assert(bag.items.length>=33&&bag.items.length<=51);
 assert.equal(bag.items.filter(i=>i.kind==='treasure').length,2);
 assert.equal(bag.potions,2);
 assert.equal(bag.value,bag.items.reduce((n,i)=>n+i.value,0));
});
test('interruptions discard progress and a replacement needs three full seconds',()=>{
 const room=w.rooms[0];
 for(const change of [{hp:0},{hp:1},{focus:0},{attack:{}},{cast:{}},{stasisUntil:5},{ricochetStunUntil:5},{x:0},'move',null]){
  const bag=pack(w),b=setup(room),[a,c]=b.team;
  const {x,y}=bag.caches.get(room.id).center;
  Object.assign(a,{x,y});Object.assign(c,{x:x+45,y});
  collect(bag,b,room);
  assert.equal(bag.search.id,a.id);
  b.state.time=2.99;
  if(change)Object.assign(a,change==='move'?{y:y+5}:change);
  collect(bag,b,change?room:null);
  assert.equal(bag.search,null);
  assert.equal(bag.value,0);
  a.hp=0;b.state.time=3;
  collect(bag,b,room);
  b.state.time=5.99;
  assert.equal(collect(bag,b,room),undefined);
  b.state.time=6;
  assert.equal(collect(bag,b,room)[0].looterId,c.id);
 }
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
test('chests remain open until vacant and due, then restock once per visit',()=>{
 const room=w.rooms[0],b=setup(room),bag=pack(w);
 const cache=bag.caches.get(room.id),{x,y}=cache.center;
 Object.assign(b.team[0],{x,y});
 collect(bag,b,room);b.state.time=3;
 const first=collect(bag,b,room);
 assert.equal(cache.items.length,0);
 assert.equal(cache.refillAt,123);
 assert.deepEqual(restock(bag,w,62.99),[]);
 assert.deepEqual(restock(bag,w,130,room.id),[]);
 b.state.time=130;assert.equal(collect(bag,b,room),undefined);
 assert.equal(bag.search,null);
 assert.deepEqual(restock(bag,w,131),[room]);
 assert.deepEqual(restock(bag,w,500),[]);
 assert.equal(cache.cycle,1);
 assert.notEqual(cache.items[0],first[0]);
 b.state.time=501;collect(bag,b,room);
 b.state.time=504;const second=collect(bag,b,room);
 assert.equal(bag.value,[...first,...second].reduce((v,i)=>v+i.value,0));
 assert.deepEqual(restock(bag,w,624),[room]);
 assert.equal(cache.cycle,2);
});

test('dead opener drops both kinds of relic, recovery transfers ownership, wipe drops them again',()=>{
 const bag=pack(w),room=w.rooms.find(r=>r.id===bag.cycle[0].id),b=setup(room);
 const [a,c]=b.team;
 const {x,y}=bag.caches.get(room.id).center;
 Object.assign(a,{x,y});
 collect(bag,b,room);b.state.time=3;
 const finds=collect(bag,b,room);
 const value=bag.value,extra=finds.find(i=>i.kind!=='relic'&&i.kind!=='treasure');
 assert(finds.length>=5);
 a.hp=0;
 const dead=stepBattle(b);
 assert(dead.includes(a));
 updateRelics(bag,b,dead);
 assert.equal(bag.value,extra.value);
 assert.equal(bag.drops[0].items.length,finds.length-1);
 assert.equal(bag.drops[0].x,a.x);
 b.state.time+=2;
 updateRelics(bag,b,[]);
 assert.equal(bag.drops.length,1);
 b.state.exploration.goals[c.id]={x,y};
 for(let tick=0;tick<300&&bag.drops.length;tick++)updateRelics(bag,b,stepBattle(b));
 assert.equal(bag.drops.length,0);
 assert.equal(bag.value,value);
 assert.equal(bag.items.filter(i=>i.looterId===c.id).length,finds.length-1);
 c.hp=0;
 updateRelics(bag,b,stepBattle(b));
 assert.equal(bag.drops.length,1);
 assert.equal(bag.value,extra.value);
 assert.equal(settle(bag,false).earned,0);
});
test('walls prevent recovery and unrecovered relics do not bank',()=>{
 const bag=pack(w),b=setup(w.rooms[0]),[a,c]=b.team;
 b.arena={obstacles:[{x:100,y:100,w:20,h:100}],terrain:[]};
 Object.assign(a,{x:80,y:150,hp:0});Object.assign(c,{x:140,y:150});
 bag.items=[{kind:'relic',looterId:a.id,value:90}];bag.value=90;
 updateRelics(bag,b,[a]);b.state.time=2;updateRelics(bag,b,[]);
 assert.equal(bag.drops.length,1);
 assert.equal(settle(bag,true,{getItem:()=>0}).earned,0);
});
test('reserve potion targets only the lowest health fraction, then rechecks after a death',()=>{
 const bag=pack(w),b=setup(w.rooms[0]),[a,c]=b.team;
 bag.potions=2;
 a.hp=a.maxHp*.85;updatePotions(bag,b);assert.equal(bag.potions,2);
 a.hp=a.maxHp*.7;c.hp=c.maxHp*.5;
 updatePotions(bag,b);
 assert.equal(bag.patient,c);
 assert(!a.chassis.passives.includes('regen'));
 assert(c.chassis.passives.includes('regen'));
 updatePotions(bag,b);assert.equal(bag.potions,1);
 c.hp=0;updatePotions(bag,b);
 assert.equal(bag.patient,a);assert.equal(bag.potions,0);
});
