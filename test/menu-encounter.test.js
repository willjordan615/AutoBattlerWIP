import test from 'node:test';
import assert from 'node:assert/strict';
import {makeChassis,CHASSIS} from '../src/simulation.js?v=engine-360-r16';
import {createMenuEncounter,menuSquad,readMenuSquad,saveMenuSquad,menuCamera,MENU_ENEMY_CAP} from '../src/browser/menu-encounter.js';

test('menu squad stores only copied builds and falls back safely',()=>{
 const squad=[makeChassis('rogue')];squad[0].mods.damage=3;squad[0].passives=['dash'];squad[0].mods.dash=1;
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 assert.equal(readMenuSquad(storage).length,3);
 saveMenuSquad(storage,squad);const restored=readMenuSquad(storage);
 assert.deepEqual(restored,squad);restored[0].mods.damage=8;
 assert.equal(squad[0].mods.damage,3);
 assert.equal(readMenuSquad(storage)[0].mods.damage,3);
 assert.deepEqual(menuSquad([{type:'invalid'}]).map(c=>c.type),Object.keys(CHASSIS));
});
test('menu encounter stays bounded and active beyond the ordinary round',()=>{
 const original=['bruiser','rogue','ranged'].map(makeChassis);
 const saved=JSON.stringify(original),e=createMenuEncounter(original,2026);
 let defeated=0,seen=new Set();
 for(let i=0;i<1800;i++){
  defeated+=e.step().length;
  const b=e.battle,heroes=b.units.filter(u=>u.owner===0),enemies=b.units.filter(u=>u.owner===1);
  assert.equal(heroes.length,3);assert.ok(heroes.every(u=>u.hp===u.maxHp&&Number.isFinite(u.x+u.y)));
  assert.ok(enemies.length<=MENU_ENEMY_CAP);assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
  enemies.forEach(u=>seen.add(u.type));
  assert.equal(b.events.length,0);assert.equal(b.eliminations.length,0);
 }
 assert.ok(e.battle.time>59);assert.ok(defeated>0);assert.ok(seen.size>=2);
 assert.equal(JSON.stringify(original),saved);assert.equal(CHASSIS.bruiser.damage,16);
});
test('menu camera maintains aspect and arena bounds across orientation changes',()=>{
 const units=[{owner:0,hp:100,x:440,y:330}];
 let previous=null;
 for(const aspect of [.45,.75,2.5,1.2,.5]){
  const c=menuCamera({aspect,headroom:112,units,previous});
  assert.ok(Math.abs(c.width/c.height-aspect)<1e-8);
  assert.ok(c.left>=0&&c.left+c.width<=720+1e-6);
  assert.ok(c.top>=-112&&c.top+c.height<=520+1e-6);
  previous=c;
 }
});

test('opening shot has visible opponents and promptly produces combat across varied seeds',()=>{
 for(const type of Object.keys(CHASSIS))for(const seed of [1,19,72,2026,918231]){
  const e=createMenuEncounter([makeChassis(type)],seed),c=menuCamera({aspect:390/844,headroom:112,units:e.battle.units});
  assert.ok(e.battle.units.some(u=>u.owner===1&&u.x>=c.left&&u.x<=c.left+c.width&&u.y>=c.top&&u.y<=c.top+c.height),type+' visible opponent '+seed);
  let attacks=0,defeats=0;for(let i=0;i<360;i++){defeats+=e.step().length;attacks+=e.battle.visualEvents.filter(v=>v.kind==='attackRelease').length;}
  assert.ok(attacks>0&&defeats>0,type+' combat and defeats '+seed);
 }
});
