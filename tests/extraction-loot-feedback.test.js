import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld,join} from '../server/extraction-world.js';
import {snapshot} from '../server/extraction-stream.js';
import {pack,restock,collect} from '../src/expedition/loot.js';
import {sweep,cancelSweep} from '../src/expedition/sweep.js';
import {updateRelics} from '../src/expedition/relics.js';
import {lootCursor,lootFrame,recordLoot} from '../src/expedition/loot-events.js';
import {applySnapshot} from '../src/expedition/shared.js';
import {createLootVisual,drawLootDrops} from '../src/expedition/loot-visual.js';
import {createStaticDelivery} from '../server/static-delivery.js';

function setup(seed=128){
 const r=createWorld(seed),goal=r.world.sites.find(s=>s.kind==='start').id;
 const a=join(r,'a',{goal,types:['bruiser']}),b=join(r,'b',{goal,types:['rogue']});
 const room=r.world.rooms[0],cache=r.stock.caches.get(room.id);
 Object.assign(a.team[0],{x:cache.center.x,y:cache.center.y});
 Object.assign(b.team[0],{x:cache.center.x,y:cache.center.y});
 a.room=b.room=room;
 return {r,a,b,room,cache};
}
test('confirmed collection has an exact source and reward; concurrent observers see one shared event',()=>{
 for(const seed of [128,129,130]){
  const {r,a,b,room,cache}=setup(seed),items=cache.items.map(i=>({name:i.name,kind:i.kind,value:i.value}));
  const cursor=lootCursor();
  assert.deepEqual(cursor(b.runId,snapshot(r,b).loot,true),[]);
  sweep(a.bag,a,room);
  sweep(b.bag,b,room);
  assert.equal(snapshot(r,b).furniture[0].start,0);
  r.state.time=2.99;assert.equal(sweep(a.bag,a,room).length,0);
  assert.equal(snapshot(r,a).loot.serial,0);
  r.state.time=3;sweep(a.bag,a,room);sweep(b.bag,b,room);
  const s=snapshot(r,a,[],[],false),e=s.loot.events[0];
  assert.equal(a.bag.value,items.reduce((n,i)=>n+i.value,0));
  assert.equal(b.bag.value,0);assert.equal(s.loot.events.length,1);
  assert.deepEqual(e.items,items);
  assert.deepEqual(e.container,{room:room.id,slot:0});
  assert.equal(e.x,cache.center.x);assert.equal(e.y,cache.center.y);
  assert.equal(e.looterId,a.team[0].id);
  assert.equal(s.furniture[0].value,-1);
  a.room=null;
  const leaving=snapshot(r,a,[],[],false);
  assert.equal(leaving.furnitureRoom,room.id);assert.equal(leaving.furniture[0].value,-1);
  a.room=room;
  const client={state:{}},bag=pack(r.world);
  applySnapshot(client,bag,s);
  assert.equal(bag.caches.get(room.id).refillAt,1);
  const seen=snapshot(r,b).loot;
  assert.equal(cursor(b.runId,seen).length,1);
  assert.equal(cursor(b.runId,seen).length,0);
  assert.deepEqual(lootCursor()(b.runId,seen,true),[]);
  b.team[0].x+=1500;
  assert.equal(snapshot(r,b).loot.events.length,0);
  cancelSweep(a.bag);cancelSweep(b.bag);
  restock(r.stock,r.world,600,new Set([room.id]));assert.notEqual(cache.refillAt,null);
  restock(r.stock,r.world,601);assert.notEqual(cache.refillAt,null);
  restock(r.stock,r.world,1200);assert.equal(cache.refillAt,null);
  assert.equal(snapshot(r,a).furniture[0].start,null);
  r.state.time=1200;assert.equal(snapshot(r,a).loot.events.length,0);
 }
});
test('interrupted or superseded reservations cannot produce feedback or cancel another worker',()=>{
 const {r,a,b,room,cache}=setup();
 sweep(a.bag,a,room);
 a.team[0].hp=0;r.state.time=1;
 sweep(b.bag,b,room);assert.equal(cache.worker,b.team[0]);
 cancelSweep(a.bag);assert.equal(cache.worker,b.team[0]);
 assert.equal(lootFrame(r.stock,1).serial,0);
 b.team[0].hp--;r.state.time=2;sweep(b.bag,b,room);
 assert.equal(cache.search,null);assert.equal(lootFrame(r.stock,2).serial,0);
 r.state.time=3;sweep(b.bag,b,room);
 r.state.time=6;sweep(b.bag,b,room);
 assert.equal(lootFrame(r.stock,6).events.length,1);
});
test('death drops retain exact item appearance and recovery feedback without duplicate value',()=>{
 const {r,a,b,room,cache}=setup();
 collect(a.bag,a,room);r.state.time=3;collect(a.bag,a,room);
 const original=a.bag.value;
 a.team[0].hp=0;updateRelics(a.bag,a,[a.team[0]]);
 const drop=r.stock.drops[0],data=snapshot(r,b).bag.drops[0];
 assert.equal(data.value,drop.value);assert.equal(data.items[0].name,drop.items.slice().sort((x,y)=>y.value-x.value)[0].name);
 assert.equal(a.bag.value+drop.value,original);
 r.state.time=4;updateRelics(b.bag,b,[]);
 assert.equal(b.bag.value,drop.value);assert.equal(r.stock.drops.length,0);
 assert.equal(snapshot(r,b).loot.events.at(-1).x,drop.x);
 updateRelics(b.bag,b,[]);assert.equal(b.bag.value,drop.value);
});
test('bounded recent feedback, reconnect baseline and run identity suppress duplicate animations',()=>{
 const {r,a}=setup(),u=a.team[0];
 for(let i=0;i<100;i++)recordLoot(a.bag,a,u,u,[{name:'Health potion',kind:'potion',value:15}]);
 assert.equal(r.stock.lootFeed.events.length,48);
 const frame=lootFrame(a.bag,0);assert.equal(frame.events.length,12);
 const cursor=lootCursor();
 assert.equal(cursor(a.runId,frame).length,0);
 recordLoot(a.bag,a,u,u,[{name:'Health potion',kind:'potion',value:15}]);
 assert.equal(cursor(a.runId,lootFrame(a.bag,0)).length,1);
 assert.equal(cursor(a.runId,lootFrame(a.bag,0),true).length,0);
 assert.equal(cursor('new-run',frame).length,0);
 assert.equal(lootFrame(a.bag,2).events.length,0);
});
test('loot atlas is an exact small delivered WebP; rendering scatters, settles, picks up and expires',async()=>{
 const path='/assets/art/extraction-loot.webp',expected=readFileSync(new URL('..'+path,import.meta.url));
 let body,status,headers;
 await createStaticDelivery()({method:'GET',url:path,headers:{}},{writeHead(s,h){status=s;headers=h;},end(b){body=b;}},path);
 assert.equal(status,200);assert.equal(headers['Content-Type'],'image/webp');
 assert.deepEqual(body,expected);assert.equal(body.toString('ascii',8,12),'WEBP');assert.ok(body.length<30000);
 const old=globalThis.Image;globalThis.Image=class{complete=true;naturalWidth=288;};
 try{
  const draws=[],labels=[];
  const g=new Proxy({globalAlpha:1,drawImage(...args){draws.push(args);},fillText(text){labels.push(text);}}, {get(t,k){return t[k]??(()=>{});}});
  const viz=createLootVisual(),e={id:1,x:400,y:600,tx:420,ty:640,looterId:1000,items:[{name:'Iron gauntlets',kind:'damage',value:35}]};
  viz.receive('run',{serial:0,events:[]},true,0);viz.receive('run',{serial:1,events:[e]},false,0);
  for(const now of [100,600,1000])viz.draw(g,now,6,[],()=>true,false);
  assert.equal(draws.length,3);assert.notDeepEqual(draws[0].slice(-4),draws[1].slice(-4));assert.notDeepEqual(draws[1].slice(-4),draws[2].slice(-4));
  assert.ok(labels.includes('+35 Crowns'));assert.ok(labels.includes('+2 damage'));
  viz.draw(g,1900,6,[],()=>true,false);assert.equal(draws.length,3);
  drawLootDrops(g,[{x:400,y:600,items:e.items}],()=>true);assert.equal(draws.length,4);
 }finally{globalThis.Image=old;}
});
