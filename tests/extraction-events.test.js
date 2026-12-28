import {escortSalvage} from '../src/expedition/scenery-loot.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld,join,advance,leave} from '../server/extraction-world.js';
import {eventPlan,eventFrame,updateEvents,eventDeaths,eventGoals,guardianTypes,dusk} from '../server/extraction-events.js';
import {snapshot} from '../server/extraction-stream.js';
import {patrols,chunkOf,wave,undeadBudget} from '../server/extraction-pressure.js';
import {deploy} from '../src/expedition/travel.js';
import {spotted} from '../src/expedition/cover.js';
import {classifySpawn} from '../server/extraction-spawning.js';
import {updateRelics} from '../src/expedition/relics.js';
import {collect,restock} from '../src/expedition/loot.js';
import {createStaticDelivery} from '../server/static-delivery.js';
import {defended} from '../src/expedition/orders.js';
import {makeChassis} from '../src/simulation.js';

function setup(seed=18,kind='warden'){
 const r=createWorld(seed),e=r.dynamic.plan.find(e=>e.kind===kind&&!e.theme),a=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser','rogue','ranged']});
 r.clock=r.state.time=e.start+1;
 const home=deploy(e.site);
 // A bounded approach, not a teleport into the guardian's immediate view.
 for(const [i,u] of a.team.entries())Object.assign(u,{x:home.x+1050+i*60,y:home.y});
 return {r,e,a,home};
}
test('nine seeded shifts schedule distinct guardian, carrier, bell and cache windows; only public landmark rumors',()=>{
 for(let seed=0;seed<20;seed++){
  const r=createWorld(seed);
  assert.deepEqual(r.dynamic.plan,eventPlan(r.seed,r.world,r.stock.cycle));
  assert.equal(new Set(r.dynamic.plan.map(e=>e.encounter??e.key)).size,r.dynamic.plan.some(e=>e.theme==='tower')?35:36);
  for(const e of r.dynamic.plan){assert.ok(e.start<e.end&&e.end<=5400);assert.equal(typeof e.site,'number');}
  for(const e of r.dynamic.plan.filter(e=>e.kind==='warden'||e.kind==='oracle')){
   const shift=Number(e.key.split('-')[0]);if(e.theme==='tower'){assert.ok(r.world.rooms.some(s=>s.id===e.site));continue;}
   assert.equal(e.site,['king','garrison'].includes(e.theme)?r.world.sites.find(s=>s.name==='Fallen Keep').id:r.stock.cycle[shift].id);
  }
  r.clock=r.dynamic.plan[0].start;
  assert.ok(eventFrame(r).length);
  assert.ok(eventFrame(r).every(e=>Object.keys(e).sort().join()===(e.title?'end,kind,site,title':'end,kind,site')));
 }
});
test('both guardians are real standard AI with distinct shared utilities, unseen admission and one active elite',()=>{
 for(const kind of ['warden','oracle'])for(let seed=8;seed<16;seed++){
  const {r,e,a}=setup(seed,kind);
  updateEvents(r);const u=r.state.units.find(u=>u.eventKind===kind);
  assert.ok(u,kind+' seed '+seed);assert.equal(u.owner,1);
  assert.notEqual(u.chassis.aiPolicy,'shambler');assert.equal(u.type,guardianTypes[kind].type);
  assert.ok(u.maxHp>100);for(const [key,value] of Object.entries(guardianTypes[kind].mods))assert.equal(u.chassis.mods[key],value);
  assert.ok(!spotted(r.arena,a.team,u));assert.ok(!snapshot(r,a).units.some(v=>v.id===u.id));
  assert.ok(r.dynamic.used.has(e.key));updateEvents(r);
  assert.equal(r.state.units.filter(v=>['warden','oracle'].includes(v.eventKind)).length,1);
  eventGoals(r);assert.ok(r.state.exploration.goals[u.id]);
  assert.equal(defended(a,[u]),true);a.stance='Aggressive';assert.equal(defended(a,[u]),false);
  patrols(r);assert.ok(r.state.units.includes(u));
 }
});
test('a guardian participates in full shared combat, rather than a scripted damage loop',()=>{
 const {r,a}=setup(18);
 updateEvents(r);const u=r.state.units.find(u=>u.eventKind==='warden');
 // Put hero and guardian together on a clear rally clearing.
 const p=deploy(r.world.sites[0].id);
 Object.assign(u,p);a.team.forEach((h,i)=>Object.assign(h,{x:p.x+48+i*60,y:p.y}));
 const initial=u.hp;
 let attacked=false,acted=false;
 for(let i=0;i<90;i++){
  r.lastSecond=Math.floor(r.clock);advance(r,r.clock);
  attacked ||= r.state.visualEvents.some(e=>e.sourceId===u.id&&e.kind==='attackRelease');
  acted ||= !!u.cast||u.combatStats.attacks>0;
  if(u.hp<=0)break;
 }
 assert.ok(acted||attacked);assert.ok(u.hp<initial);
});
test('guardian and carrier drops exist once, are recoverable by either party, expire and never respawn after rejoin',()=>{
 for(const kind of ['warden','carrier']){
  const {r,e,a}=setup(18,kind);updateEvents(r);const u=r.state.units.find(u=>u.eventKind===kind);assert.ok(u);
  u.hp=0;eventDeaths(r,[u]);eventDeaths(r,[u]);
  assert.equal(r.stock.drops.length,1);const drop=r.stock.drops[0];
  r.state.units=r.state.units.filter(a=>a!==u);updateEvents(r);assert.ok(!r.state.units.some(u=>u.eventKind===kind));
  const b=join(r,'b',{goal:r.world.sites[1].id,types:['rogue']});
  Object.assign(b.team[0],{x:drop.x,y:drop.y});r.state.time+=2;
  updateRelics(b.bag,b,[]);updateRelics(a.bag,a,[]);
  assert.equal(b.bag.value,drop.value);assert.equal(a.bag.value,0);assert.equal(r.stock.drops.length,0);
  leave(r,'a');leave(r,'b');advance(r,r.clock);
  join(r,'again',{goal:r.world.sites[0].id});updateEvents(r);
  assert.ok(!r.state.units.some(v=>v.eventKind===kind));
 }
 const {r}=setup(19);updateEvents(r);const u=r.state.units.find(u=>u.eventKind==='warden');
 u.hp=0;eventDeaths(r,[u]);r.state.units=r.state.units.filter(v=>v!==u);
 r.clock+=121;updateEvents(r);assert.equal(r.stock.drops.length,0);
});
test('cache bonus uses shared stock and does not duplicate after collection or restock',()=>{
 const {r,e,a}=setup(18,'cache'),c=r.stock.caches.get(e.site),site=r.world.stashes.find(s=>s.id===e.site);
 updateEvents(r);updateEvents(r);
 assert.equal(c.items.filter(i=>i.eventKey===e.key).length,1);
 Object.assign(a.team[0],c.center);collect(a.bag,a,site,a.team[0],c);r.state.time+=3;
 const items=collect(a.bag,a,site,a.team[0],c);assert.ok(items.some(i=>i.eventKey===e.key&&i.value===80));
 updateEvents(r);restock(r.stock,r.world,Math.ceil((r.state.time+1)/600)*600);updateEvents(r);
 assert.ok(!c.items.some(i=>i.eventKey===e.key));assert.ok(r.dynamic.completed.has(e.key));
 const second=setup(19,'cache');updateEvents(second.r);
 second.r.clock=second.e.end;updateEvents(second.r);
 assert.ok(!second.r.stock.caches.get(second.e.site).items.some(i=>i.eventKey===second.e.key));
});
test('settlement bells redirect at most six existing idle shamblers without spawning; dusk preserves quiet windows and cap',()=>{
 const {r,e,a,home}=setup(18,'bell');
 r.state.units=r.state.units.filter(u=>u.owner!==1);
 for(let i=0;i<10;i++){
  const c=makeChassis('bruiser');c.aiPolicy='shambler';
  r.state.units.push({id:2000+i,owner:1,hp:20,x:home.x+200+i*50,y:home.y,chassis:c,focus:null,attack:null});
 }
 updateEvents(r);assert.ok(r.dynamic.migrants.size<=6);assert.ok(r.dynamic.migrants.size>0);
 assert.equal(r.state.units.filter(u=>u.owner===1).length,10);
 assert.ok([...r.noise.values()].some(e=>e.kind==='bell'));
 r.clock=e.end;updateEvents(r);assert.equal(r.dynamic.migrants.size,0);
 assert.equal(wave(1,5310),null); // same shared quiet phase at the end of rotation
 assert.ok(wave(1,5330).interval<wave(1,20).interval);
 assert.equal(wave(1,5330).cap,wave(1,20).cap);
 assert.equal(dusk(4800),0);assert.equal(dusk(5400),1);assert.equal(undeadBudget,36);
 assert.notEqual(chunkOf({x:14400,y:0}),chunkOf({x:0,y:1600}));
});
test('distinct asset is delivered and rotation discards all event state',async()=>{
 const path='/assets/art/arena-skins/expedition/events.webp',expected=readFileSync(new URL('..'+path,import.meta.url));
 let status,headers,body;
 await createStaticDelivery()({method:'GET',url:path,headers:{}},{writeHead(s,h){status=s;headers=h;},end(b){body=b;}},path);
 assert.equal(status,200);assert.equal(headers['Content-Type'],'image/webp');assert.deepEqual(body,expected);assert.ok(body.length<9000);
 const r=createWorld(42);assert.equal(r.dynamic.used.size,0);assert.equal(r.dynamic.actors.size,0);
});
test('expired guardians retire offscreen, and carrier cannot overflow the ordinary undead budget',()=>{
 const {r,e,a}=setup(18);updateEvents(r);
 const u=r.state.units.find(u=>u.eventKind==='warden');
 assert.ok(u);
 r.clock=e.end;u.focus=null;u.attack=null;
 Object.assign(a.team[0],{x:u.x,y:u.y});updateEvents(r);
 assert.ok(r.state.units.includes(u),'visible guardian must not vanish');
 for(const h of a.team)Object.assign(h,{x:u.x+3000,y:u.y});
 updateEvents(r);assert.ok(!r.state.units.includes(u));assert.equal(r.stock.drops.length,0);
 const s=setup(18,'carrier');
 for(let i=0;i<undeadBudget;i++){
  const c=makeChassis('bruiser');c.aiPolicy='shambler';
  s.r.state.units.push({id:4000+i,owner:1,hp:20,x:500,y:500,chassis:c});
 }
 updateEvents(s.r);
 assert.equal(s.r.state.units.filter(u=>u.chassis.aiPolicy==='shambler').length,undeadBudget);
 assert.ok(!s.r.state.units.some(u=>u.eventKind==='carrier'));
});

test('themed encounters share one warning, admit unseen for two parties and reconcile each relic once',()=>{
 for(const [seed,title] of [[4,'Fallen Garrison'],[1,'Funeral Procession · Vigil']]){
  const r=createWorld(seed),e=r.dynamic.plan.find(a=>a.title===title);
  r.clock=r.state.time=e.start+1;
  const p=deploy(e.site);
  for(const i of [0,1]){
   const party=join(r,String(i),{goal:r.world.sites[i].id,types:['bruiser']});
   Object.assign(party.team[0],{x:p.x+1450,y:p.y+i*100});
  }
  updateEvents(r);eventGoals(r);
  const pair=r.state.units.filter(u=>u.eventKind);
  assert.deepEqual(pair.map(u=>u.eventKind),title==='Fallen Garrison'?
   ['warden','oracle','banner','shield','shield','banner']:
   ['warden','candle','wreath','coffin','candle','oracle','wreath','candle']);
  assert.equal(pair.filter(u=>u.chassis.aiPolicy==='shambler').length,pair.length-2);
  assert.equal(eventFrame(r).filter(a=>a.title===title).length,1);
  for(const a of r.parties.values())for(const u of pair){
   assert.equal(!!spotted(r.arena,a.team,u),false);
   assert.equal(r.state.exploration.mayPursue(u,a.team[0],r.clock),false);
  }
  eventDeaths(r,pair);eventDeaths(r,pair);updateEvents(r);
  assert.equal(r.stock.drops.length,2+pair.filter(u=>escortSalvage(u.eventKind)).length);assert.equal(r.stock.drops.filter(d=>d.value>=85).length,2);assert.equal(r.dynamic.actors.size,0);
  assert.equal(eventFrame(r).length,0);
 }
});
test('procession travels together with compressed ticks and retires unseen',()=>{
 for(const seed of [1,19,26,41]){
  const r=createWorld(seed),e=r.dynamic.plan.find(a=>a.theme==='vigil');
  const a=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
  r.clock=r.state.time=e.start+1;
  const p=deploy(e.site);
  Object.assign(a.team[0],{x:p.x+1450,y:p.y});
  updateEvents(r);
  Object.assign(a.team[0],deploy(r.world.sites[0].id));
  for(let i=0;i<300;i++){
   r.lastSecond=Math.floor(r.clock+.1);
   advance(r,r.clock+.1,.1);
  }
  const file=[...r.dynamic.actors.values()];
  assert.equal(file.length,8);
  const f=file[0].formation;
  assert.ok(f.lead>14);
  for(const [id,actor] of r.dynamic.actors){
   const u=r.state.units.find(a=>a.id===id),goal=f.path[f.lead-2*actor.rank];
   assert.ok(Math.hypot(u.x-goal.x,u.y-goal.y)<70);
  }
  r.clock=e.end;updateEvents(r);
  assert.equal(r.dynamic.actors.size,0);assert.equal(r.stock.drops.length,0);
 }
});

test('urn procession waits for six free undead slots and never replenishes fallen escorts',()=>{
 const r=createWorld(2),e=r.dynamic.plan.find(a=>a.theme==='ashes');
 const a=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
 const home=deploy(e.site);
 Object.assign(a.team[0],{x:home.x+1600,y:home.y});
 r.clock=r.state.time=e.start+1;
 for(let i=0;i<31;i++)r.state.units.push({id:i,hp:1,x:0,y:0,owner:1,chassis:{aiPolicy:'shambler'}});
 updateEvents(r);assert.equal(r.dynamic.actors.size,0);
 r.state.units.pop();updateEvents(r);
 assert.equal(r.dynamic.actors.size,8);
 assert.equal(r.state.units.filter(u=>u.chassis.aiPolicy==='shambler').length,undeadBudget);
 const urn=r.state.units.find(u=>u.eventKind==='urn');
 assert.ok(urn);eventDeaths(r,[urn]);updateEvents(r);
 assert.equal(r.dynamic.actors.size,7);assert.equal(r.stock.drops.length,1);assert.equal(r.stock.drops[0].items[0].name,'Funerary medallion');
 eventDeaths(r,[urn]);assert.equal(r.stock.drops.length,1);
});

import {roster,drawRoster} from '../server/extraction-roster.js';
import {mapSeed} from '../server/extraction-world.js';

test('one to three different set pieces per map, each roster has a live formation and a named relic',()=>{
 const sizes=new Set(),seen=new Set();
 for(let i=0;i<300;i++){
  const chosen=drawRoster(mapSeed(i));
  assert.deepEqual(chosen,drawRoster(mapSeed(i)));
  sizes.add(chosen.size);
  assert.equal(new Set(chosen.values()).size,chosen.size);
  for(const theme of chosen.values()){
   if(seen.has(theme))continue;
   const r=createWorld(i),e=r.dynamic.plan.find(a=>a.theme===theme);
   const a=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
   const home=deploy(e.site);
   Object.assign(a.team[0],{x:home.x+1800,y:home.y});
   r.clock=r.state.time=e.start+1;updateEvents(r);eventGoals(r);
   const units=r.state.units.filter(u=>u.eventKind);
   assert.equal(units.map(u=>u.eventKind).join(' '),roster[theme].ranks);
   assert.equal(!!e.patrol.length,!!roster[theme].road);
   eventDeaths(r,units);
   assert.equal(r.stock.drops.length,2+units.filter(u=>escortSalvage(u.eventKind)).length);
   assert.equal(r.stock.drops.filter(d=>d.value>=85).length,2);
   assert.ok(r.stock.drops.some(d=>d.items[0].name===roster[theme].relic));
   seen.add(theme);
  }
 }
 assert.deepEqual(sizes,new Set([1,2,3]));assert.equal(seen.size,12);
});

test('bell-ringer draws two existing idle undead per toll and death releases the entire group',()=>{
 const r=createWorld(9),e=r.dynamic.plan.find(a=>a.theme==='tower');
 const a=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
 const home=deploy(e.site);
 Object.assign(a.team[0],{x:home.x+1450,y:home.y});
 for(let i=0;i<9;i++)r.state.units.push({id:3000+i,owner:1,hp:1,x:home.x+400+i*70,y:home.y,chassis:{aiPolicy:'shambler'},focus:i===0?1:null});
 for(const [elapsed,count] of [[0,2],[1,2],[5,4],[10,6],[15,6]]){
  r.clock=r.state.time=e.start+elapsed;updateEvents(r);
  assert.equal(r.dynamic.migrants.size,count);
  assert.equal(r.dynamic.migrants.has(3000),false);
 }
 const u=r.state.units.find(a=>a.eventKind==='ringer');
 assert.ok(u);assert.equal(r.state.units.length,16);
 const ids=[...r.dynamic.migrants];
 u.hp=0;eventDeaths(r,[u]);
 assert.equal(r.dynamic.bell,null);
 for(const id of ids)assert.equal(r.state.exploration.patrols[id],undefined);
 r.clock=r.state.time=e.start+360;updateEvents(r);
 assert.equal(r.dynamic.migrants.size,0);
 assert.equal(r.stock.drops.length,0);
});

