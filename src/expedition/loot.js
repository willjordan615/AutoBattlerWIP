import {fixtureStock,fixtureTypes} from './fixtures.js?v=mobile16f';
import {applyFixture,fixtureCooldown} from './fixture-effects.js?v=mobile16f';
import {takeCargo} from './cargo.js?v=settlement1';
import {recordLoot} from './loot-events.js?v=rooms1';
import {furnish,fillSmall,refillSides} from './furniture.js?v=land1';
import {heatCycle,sources,heatAt} from './heat.js?v=land1';
import {randomStream,W} from './world.js?v=land1';
import {deploy} from './travel.js?v=land1';

import {scenerySources,fillScenery,scavengerRefill} from './scenery-loot.js?v=scavenge1';
import {searchSites,searchLot} from "./story-sites.js?v=land1";

const key='rabble.expedition.crowns.v1';
const relics=['Sunstone seal','Ivory rook','Amber scarab','Silver astrolabe','Gilded locket','Glass rose','Moon dial','Jade fox','Royal signet'];
const prizes=[
 {name:'Sunfire crown',kind:'treasure',value:150},
 {name:'Ember crown',kind:'treasure',value:50}
];
const extras=[
 {name:'Health potion',value:15,kind:'potion'},
 {name:'Health potion',value:15,kind:'potion'},
 {name:'Iron gauntlets',value:35,kind:'damage'},
 {name:'Wayfarer boots',value:35,kind:'speed'}
];
function shuffled(items,rand){
 const result=items.slice();
 for(let i=result.length-1;i>0;i--){
  const j=Math.floor(rand()*(i+1));
  [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}
export function pack(world){
 const rand=randomStream(world.seed^0x10ad),names=shuffled(relics,rand);
 const caches=new Map(),cycle=heatCycle(world),active=sources(cycle,0);
 // Seed initial gear toward the two hot rooms, with two finds elsewhere.
 const order=shuffled(world.rooms.filter(r=>!r.secondary),rand).sort((a,b)=>heatAt(active,deploy(b.id))-heatAt(active,deploy(a.id)));
 const gear=shuffled(extras,rand);
 order.forEach((room,i)=>{
  const items=[{kind:'relic',name:names[i],value:(room.kind==='house'?25:60)+5*Math.floor(rand()*5)}];
  if(gear[i])items.push({...gear[i]});
  const center=deploy(room.id-W);
  const main={center,items,cycle:0,refillAt:null};
  furnish(main,room,world.seed);
  caches.set(room.id,main);
 });
 for(const room of world.rooms.filter(r=>r.secondary)){
  const main={center:deploy(room.id-W),items:[],cycle:0,refillAt:null};
  furnish(main,room,world.seed);
  main.side=main.side.slice(0,room.settlement?2:1);
  fillSettlement(main,room,world.seed);
  caches.set(room.id,main);
 }
 const scenery=scenerySources(world);
 for(const site of [...(world.stashes??[]),...scenery.sites]){
  const scavenge=site.scavenge??scenery.existing.get(site.id);
  const center=deploy(site.id);
  if(scavenge){center.x+=scavenge.offset.x;center.y+=scavenge.offset.y;}else center.y-=110;
  const source=scavenge?{x:deploy(site.id).x+scavenge.visual.x,y:deploy(site.id).y+scavenge.visual.y}:null;
  const cache={center,items:[],cycle:0,slot:0,type:scavenge?.label??'Chest',side:[],refillAt:null,...(scavenge?{scavenge,source,stand:{x:center.x,y:center.y+35}}:{})};
  if(scavenge)fillScenery(cache,world.seed,!site.scavenge);else fillSmall(cache,world.seed);
  caches.set(site.id,cache);
 }
 for(const site of world.fixtures??[]){
  const center=deploy(site.id);center.y-=120;
  caches.set(site.id,{center,stand:{x:center.x,y:center.y+35},items:fixtureStock(site,0),cycle:0,slot:0,type:fixtureTypes[site.fixture].name,fixture:site.fixture,side:[],refillAt:null});
 }
 const bag={seed:world.seed,cycle,caches,search:null,lootFeed:{serial:0,events:[]},drops:[],items:[],value:0,potions:0,until:0,patient:null,result:null};
 restock(bag,world,0);
 return bag;
}
// A room has a purpose. Specialist finds are scarce and seeded per refill.
function fillSettlement(cache,room,seed){
 if(!room.settlement)return;
 const rand=randomStream(seed^Math.imul(room.id,1297)^Math.imul(cache.cycle,8191));
 if(room.role==='Infirmary'||room.role==='Inn'&&rand()<.5)cache.items.push({...extras[0]});
 else if(room.role==='Market'&&rand()<.65)cache.items.push({name:'Ruby',kind:'relic',weight:1,value:22});
 else if(room.role==='Workshop'&&rand()<.35)cache.items.push({...extras[rand()<.5?2:3]});
 else if(room.role==='Storehouse')cache.items.push({name:'Iron idol',kind:'relic',weight:8,value:24});
}
export const searchSeconds=3,refillSeconds=120;

// Each chest has an independent stream. Skipping several cycles never piles up loot.
export function restock(bag,world,time,occupied){
 if(bag.result)return [];
 const ready=[],active=sources(bag.cycle,time);
 for(const room of searchSites(world)){
  const cache=bag.caches.get(room.id);
  if(room.fixture){
   if(!cache.bellPhase&&cache.refillAt!=null&&time>=cache.refillAt&&!(occupied instanceof Set?occupied.has(room.id):room.id===occupied)){
    cache.cycle++;cache.items=fixtureStock(room,cache.cycle);cache.refillAt=null;ready.push(room);
   }
   continue;
  }
  if(room.scavenge){
   if(cache.refillAt!=null&&time>=cache.refillAt&&!(occupied instanceof Set?occupied.has(room.id):room.id===occupied)){
    cache.cycle++;cache.items=[];fillScenery(cache,bag.seed);cache.refillAt=null;ready.push(room);
   }
   continue;
  }
  const heat=room.outdoor||room.secondary?0:heatAt(active,deploy(room.id));
  if(refillSides(cache,bag.seed,time,heat,(occupied instanceof Set?occupied.has(room.id):room.id===occupied)))ready.push(room);
  if(cache.refillAt!=null){
   // An incoming hotspot can bring a refill forward, never postpone it.
   cache.refillAt=Math.min(cache.refillAt,cache.openedAt+refillSeconds*(1-.5*heat));
   if(time<cache.refillAt||(occupied instanceof Set?occupied.has(room.id):room.id===occupied))continue;
   const rand=randomStream(bag.seed^Math.imul(room.id,0x9e3779b1)^Math.imul(++cache.cycle,0x85ebca6b));
   const name=relics[Math.floor(rand()*relics.length)];
   cache.items=room.outdoor||room.secondary?[]:[{kind:'relic',name,value:(room.kind==='house'?25:60)+5*Math.floor(rand()*5)}];
   if(!room.outdoor&&!room.secondary&&rand()<.25+.65*heat)cache.items.push({...extras[Math.floor(rand()*extras.length)]});
   if(cache.scavenge)fillScenery(cache,bag.seed,true);else fillSmall(cache,bag.seed);
   if(room.secondary)fillSettlement(cache,room,bag.seed);
   cache.refillAt=null;
   if(!ready.includes(room))ready.push(room);
  }
  // Only unclaimed hotspot prizes rotate. Chest contents and carried finds persist.
  const prize=prizes[active.findIndex(p=>p.id===room.id)];
  const current=cache.items.find(item=>item.kind==='treasure');
  if(current?.name!==prize?.name){
   if(current)cache.items.splice(cache.items.indexOf(current),1);
   if(prize)cache.items.push({...prize});
  }
 }
 return ready;
}

// Move the closest formation slot to the latch using normal exploration goals.
function approach(battle,room,cache){
 const {goals,march}=battle.state.exploration;
 if(march?.id!==searchLot(room,W))return;
 if(battle.team.some(u=>u.hp>0&&goals[u.id]?.chest===room.id))return;
 const {x,y}=cache.center;
 const delta=u=>Math.abs(goals[u.id].x-x);
 const opener=battle.team.filter(u=>u.hp>0&&goals[u.id]).sort((a,b)=>delta(a)-delta(b))[0];
 if(opener)goals[opener.id]={...(cache.stand??{x,y:y-40}),chest:room.id};
}
export function label(team,u){
 return u.type+(team.some(v=>v!==u&&v.type===u.type)?' '+(team.indexOf(u)+1):'');
}
// Sample after each combat tick. No movement lock or protection during a search.
export function collect(bag,battle,room,worker=null,cache=bag.caches.get(room?.id)){
 const slot=worker?cache:bag;
 const {time}=battle.state;
 const previous=slot.search;
 slot.search=null;
 if(!cache||bag.result||cache.refillAt!=null)return;
 if(!worker)approach(battle,room,cache);
 const range=u=>Math.hypot(u.x-cache.center.x,u.y-cache.center.y);
 const available=u=>(!worker||u===worker)&&u.hp>0&&range(u)<=55&&!u.attack&&!u.cast&&u.focus==null&&
  !(u.stasisUntil>time||u.ricochetStunUntil>time);
 if(!previous||previous.room!==room.id){
  const u=battle.team.filter(available).sort((a,b)=>range(a)-range(b))[0];
  if(u)slot.search={room:room.id,type:cache.type,id:u.id,name:label(battle.team,u),start:time,x:u.x,y:u.y,hp:u.hp};
  return;
 }
 const u=battle.team.find(a=>a.id===previous.id);
 if(!u||!available(u)||u.hp<previous.hp||Math.hypot(u.x-previous.x,u.y-previous.y)>2)return;
 if(time-previous.start+1e-8<searchSeconds){
  previous.hp=u.hp;slot.search=previous;return;
 }
 if(room.fixture&&room.fixture!=='rack'&&!cache.bellReward){
  if(!applyFixture(battle,room,cache,u))return [];
 }
 cache.openedAt=room.fixture||room.scavenge?(battle.fixtureClock?.()??time):time;
 cache.refillAt=cache.openedAt+(room.scavenge?scavengerRefill:fixtureCooldown(room));
 if(cache.bellReward){cache.bellReward=false;cache.bellPhase=null;}
 const stock=cache.items;
 cache.items=[];
 const {accepted:finds}=takeCargo(bag,battle,u,stock,{x:u.x,y:u.y});
 for(const recipient of battle.team){
  const own=finds.filter(i=>i.looterId===recipient.id);
  recordLoot(bag,battle,cache.source??cache.center,recipient,own,{room:room.id,slot:cache.slot});
 }
 return finds;
}
// Keep the potion in reserve until someone needs it. The pack is shared,
// but the temporary passive belongs to one living fighter only.
export function updatePotions(bag,battle){
 const time=battle.state.time;
 if(bag.patient){
  const u=bag.patient;
  if(time<bag.until&&u.hp>0)return;
  u.chassis.passives=u.chassis.passives.filter(p=>p!=='regen');
  bag.patient=null;
 }
 if(!bag.potions||bag.result)return;
 const eligible=battle.team.filter(u=>u.hp>0&&u.hp<=u.maxHp*.8&&
  !(u.stasisUntil>time)&&!u.chassis.passives.includes('regen'));
 const u=eligible.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.hp-b.hp||a.id-b.id)[0];
 if(!u)return;
 const potion=bag.items.find(i=>i.kind==='potion'&&!i.consumed);
 if(potion)potion.consumed=true;
 bag.potions--;bag.until=time+10;bag.patient=u;
 bag.patientName=label(battle.team,u);
 u.chassis={...u.chassis,passives:[...u.chassis.passives,'regen']};
}
export function balance(storage){
 try{
  const n=Number((storage??globalThis.localStorage).getItem(key));
  return Number.isSafeInteger(n)&&n>=0?n:0;
 }catch{return null;}
}

