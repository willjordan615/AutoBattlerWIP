import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join} from '../server/extraction-world.js';
import {takeCargo,carryLimit,loadOf,cargoFrame,canImprove} from '../src/expedition/cargo.js';
import {updateRelics} from '../src/expedition/relics.js';
import {updatePotions} from '../src/expedition/loot.js';
import {snapshot} from '../server/extraction-stream.js';
import {removeCargo} from '../server/extraction-exit.js';
import {generateWorld,W,open} from '../src/expedition/world.js';
import {rotation} from '../src/expedition/archetypes.js';
import {deploy} from '../src/expedition/travel.js';
import {nearbySettlement,findSettlementPatrol,settlementPlan} from '../server/extraction-settlement-pressure.js';
import {classifySpawn} from '../server/extraction-spawning.js';
import {patrols,undeadBudget} from '../server/extraction-pressure.js';

const loot=(name,value,weight,kind='relic')=>({kind,name,value,weight});
function party(types=['bruiser']){
 const r=createWorld(123),p=join(r,'a',{goal:r.world.sites[0].id,types});
 return {r,p,u:p.team[0],bag:p.bag};
}
function value(bag){return bag.items.reduce((sum,i)=>sum+i.value,0);}
test('finite pack replaces bulky low-value cargo with lighter valuables and healing; swaps create real public drops',()=>{
 const {p,u,bag,r}=party();
 const low=Array.from({length:3},(_,i)=>loot('Iron idol '+i,10,8));
 assert.equal(takeCargo(bag,p,u,low,u).accepted.length,3);assert.equal(loadOf(bag,u.id),24);
 const ruby=loot('Ruby',40,1),potion=loot('Health potion',15,2,'potion');
 u.hp*=.5;
 assert.equal(takeCargo(bag,p,u,[ruby,potion],u).accepted.length,2);
 assert.ok(loadOf(bag,u.id)<=carryLimit);assert.equal(bag.potions,1);
 assert.ok(bag.items.includes(ruby)&&bag.items.includes(potion));assert.equal(bag.drops[0].items.length,1);
 assert.equal(bag.value,value(bag));assert.equal(p.risk.dropped,10);
 updatePotions(bag,p);assert.equal(bag.potions,0);assert.equal(bag.value,value(bag));assert.ok(loadOf(bag,u.id)<=carryLimit);
 const s=snapshot(r,p);assert.equal(s.bag.cargo[0].used,loadOf(bag,u.id));
 const previous=bag.items.slice();const rejected=loot('Junk',1,8);
 const out=takeCargo(bag,p,u,[rejected],u);assert.equal(out.accepted.length,0);assert.ok(bag.drops.some(d=>d.items.includes(rejected)));
 assert.deepEqual(bag.items,previous);
});
test('distribute to a nearby ally but not a distant one; duplicate gear is not stacked on one fighter',()=>{
 const {p,u,bag}=party(['bruiser','rogue']),v=p.team[1];
 const near={x:u.x+45,y:u.y};Object.assign(v,{x:u.x+1000,y:u.y});
 takeCargo(bag,p,u,[loot('A',50,24)],u);
 const next=loot('B',10,8);assert.equal(takeCargo(bag,p,u,[next],u).accepted.length,0);assert.equal(loadOf(bag,v.id),0);
 Object.assign(v,near);assert.equal(takeCargo(bag,p,u,[loot('C',10,8)],u).accepted[0].looterId,v.id);
 const gear=()=>loot('Iron gauntlets',35,0,'damage');
 takeCargo(bag,p,u,[gear(),gear(),gear()],u);
 assert.equal(bag.items.filter(i=>i.kind==='damage').length,2);
 assert.equal(u.chassis.mods.damage,1);assert.equal(v.chassis.mods.damage,1);
 assert.ok(loadOf(bag,u.id)<=24&&loadOf(bag,v.id)<=24);
});
test('capacity applies to floor recovery; leftover remains exactly once and extraction banks only retained items',()=>{
 const {r,p,u,bag}=party();
 takeCargo(bag,p,u,[loot('A',50,24)],u);
 const cheap=loot('Tin cup',2,5),good=loot('Royal statue',150,24);
 bag.drops.push({x:u.x,y:u.y,ready:0,items:[cheap,good],value:152,owner:'other'});
 r.state.time=1;updateRelics(bag,p,[]);
 assert.ok(bag.items.includes(good));assert.ok(!bag.items.includes(cheap));
 assert.ok(bag.drops.some(d=>d.items.includes(cheap)));
 assert.equal(bag.value,value(bag));assert.ok(loadOf(bag,u.id)<=24);
 const secured=bag.value;removeCargo(p,u,true);assert.equal(p.risk.secured,secured);assert.equal(bag.value,0);
 removeCargo(p,u,true);assert.equal(p.risk.secured,secured);
});
test('settlement clusters have distinct occupations and reachable doors, retain nine heat sites and eight stashes',()=>{
 for(const type of rotation)for(let seed=0;seed<10;seed++){
  const w=generateWorld(seed,type);assert.equal(w.settlements.length,4);
  assert.equal(w.rooms.filter(r=>!r.secondary).length,9);assert.equal(w.stashes.length,8);
  for(const hub of w.settlements){
   assert.ok(hub.rooms.length>=7&&hub.rooms.length<=10);
   const houses=hub.rooms.slice(1).map(id=>w.rooms.find(r=>r.id===id));
   assert.ok(houses.every(r=>r.settlement===hub.id&&r.plan.doors.every(d=>open(w,d.id))));
   assert.ok(houses.some(r=>r.role==='Market')&&houses.some(r=>r.role==='Infirmary'));
  }
 }
});
test('resident patrols use hidden placement and share local population limit',()=>{
 const {r,p,u}=party(),hub=r.world.settlements[0];
 Object.assign(u,deploy(hub.id));r.clock=100;r.state.time=100;
 assert.equal(nearbySettlement(r,u).id,hub.id);
 const points=findSettlementPatrol(r,hub,u,5,[u],[]);
 assert.ok(points.length>0);
 for(const point of points)assert.ok(classifySpawn(r,point,[u],points.filter(x=>x!==point)));
 assert.ok(settlementPlan(1,20).cap>settlementPlan(1,0).cap);
 patrols(r);assert.ok(r.state.units.filter(x=>x.owner===1).length<=undeadBudget);
});
