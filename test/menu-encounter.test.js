import test from 'node:test';
import assert from 'node:assert/strict';
import {makeChassis,CHASSIS} from '../src/simulation.js?v=engine-360-r16';
import {createMenuEncounter,menuSquad,readMenuSquad,saveMenuSquad,MENU_ENEMY_CAP} from '../src/browser/menu-encounter.js';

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
  const dead=e.step();defeated+=dead.length;assert.ok(dead.every(u=>u.bodyModOverride==='withered'));
  const b=e.battle,heroes=b.units.filter(u=>u.owner===0),enemies=b.units.filter(u=>u.owner===1);
  assert.equal(heroes.length,3);assert.ok(heroes.every(u=>u.hp===u.maxHp&&Number.isFinite(u.x+u.y)));
  assert.ok(enemies.length<=MENU_ENEMY_CAP);assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
  enemies.forEach(u=>{seen.add(u.type);assert.equal(u.bodyModOverride,'withered');});
  assert.ok(heroes.every(u=>u.bodyModOverride===undefined));
  assert.equal(b.events.length,0);assert.equal(b.eliminations.length,0);
 }
 assert.ok(e.battle.time>59);assert.ok(defeated>0);assert.ok(seen.size>=2);
 assert.equal(JSON.stringify(original),saved);assert.equal(CHASSIS.bruiser.damage,16);
});
test('opening shot has visible opponents and promptly produces combat across varied seeds',()=>{
 for(const type of Object.keys(CHASSIS))for(const seed of [1,19,72,2026,918231]){
  const e=createMenuEncounter([makeChassis(type)],seed);
  assert.ok(e.battle.units.some(u=>u.owner===1&&u.x>=0&&u.x<=720&&u.y>=0&&u.y<=520),type+' visible opponent '+seed);
  let attacks=0,defeats=0;for(let i=0;i<360;i++){defeats+=e.step().length;attacks+=e.battle.visualEvents.filter(v=>v.kind==='attackRelease').length;}
  assert.ok(attacks>0&&defeats>0,type+' combat and defeats '+seed);
 }
});

test('menu challengers have visible approach space around the squad',()=>{
 for(const seed of [1,19,72,2026,918231]){
  const e=createMenuEncounter(['bruiser','rogue','ranged'].map(makeChassis),seed);
  const b=e.battle,heroes=b.units.filter(u=>u.owner===0),enemies=b.units.filter(u=>u.owner===1);
  assert.equal(enemies.length,2);
  for(const enemy of enemies)for(const hero of heroes)assert.ok(Math.hypot(hero.x-enemy.x,hero.y-enemy.y)>=128);
  for(let i=0;i<600;i++){
   const existing=new Set(b.units.map(u=>u.id));e.step();
   for(const enemy of b.units.filter(u=>u.owner===1&&!existing.has(u.id)))for(const hero of b.units.filter(u=>u.owner===0))assert.ok(Math.hypot(hero.x-enemy.x,hero.y-enemy.y)>=116,'new enemy has approach space after one tick');
  }
 }
});
