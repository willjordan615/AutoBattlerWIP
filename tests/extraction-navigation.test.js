import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {deploy} from '../src/expedition/travel.js';
import {navigationPath,physicalLineClear} from '../src/engine/navigation.js';
import {loaded} from './extraction-fixtures.js';

test('Borderlands shrine crate connects to Crown Gate in both directions at full clearance',()=>{
 const r=createWorld(131),room=r.world.rooms.find(s=>s.id===654);
 const crate=r.stock.caches.get(room.id).side.find(c=>c.type==='Crate').stand;
 const exit=deploy(r.world.sites.find(s=>s.kind==='exit').id);
 const gate={x:exit.x+28,y:exit.y};
 const clear=(a,b)=>physicalLineClear(a,b,r.arena,14,true);
 assert.equal(clear(crate,deploy(room.plan.lot)),false);
 for(const [start,end] of [[crate,gate],[gate,crate]]){
  const path=navigationPath(start,end,r.arena,14);
  assert.ok(path);
  assert.deepEqual(path.at(-1),end);
  assert.ok(path.every((point,i)=>clear(i?path[i-1]:start,point)));
  assert.deepEqual(navigationPath(start,end,r.arena,14),path);
 }
});

test('disconnected tiles cannot trigger an unrestricted cross-map detour',()=>{
 const arena={
  routeGrid:{width:4,size:100,cells:[1,0,1,1],doors:{}},
  partitionNavigation:true,obstacles:[{x:100,y:0,w:100,h:100}]
 };
 assert.equal(navigationPath({x:50,y:50},{x:350,y:50},arena,14),null);
});

test('two looters can leave the divided shrine and finish an uncontested extraction',()=>{
 const r=createWorld(131),goal=r.world.sites.find(s=>s.kind==='start').id;
 const p=join(r,'one',{goal,types:['rogue','rogue']});
 const furniture=r.stock.caches.get(654).side;
 for(const [i,type] of ['Shelf','Crate'].entries()){
  Object.assign(p.team[i],furniture.find(c=>c.type===type).stand);
 }
 loaded(p,103);
 command(p,{action:'Extract'});
 // Hold the population clock steady while advancing movement and gate channels.
 r.lastSecond=0;
 for(let i=0;i<4500&&!p.done;i++)advance(r,0,.1);
 assert.equal(p.done,'extracted');
 assert.equal(p.risk.escaped,2);
 assert.equal(p.risk.secured,103);
});
