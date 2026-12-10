import test from 'node:test';
import assert from 'node:assert/strict';
import {makeChassis,CHASSIS,stats,STEP,spawn,radiusOf} from '../src/simulation.js?v=engine-360-r16';
import {createMenuEncounter,menuSquad,readMenuSquad,saveMenuSquad,readMenuRun,recordMenuSurvival,menuDifficulty,MENU_ENEMY_CAP,MENU_OPENING_ENEMIES,menuSpawnOpacity,MENU_FADE_SECONDS} from '../src/browser/menu-encounter.js';

import {defaultArmoryProfile} from '../src/armory-outfit.js';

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
  const dead=e.step();defeated+=dead.filter(u=>u.owner===1).length;assert.ok(dead.filter(u=>u.owner===1).every(u=>u.bodyModOverride==='withered'));
  const b=e.battle,heroes=b.units.filter(u=>u.owner===0),enemies=b.units.filter(u=>u.owner===1);
  assert.ok(heroes.length<=3);assert.ok(heroes.every(u=>u.hp>0&&u.hp<=u.maxHp&&Number.isFinite(u.x+u.y)));
  assert.ok(enemies.length<=MENU_ENEMY_CAP);assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
  enemies.forEach(u=>{seen.add(u.type);assert.equal(u.bodyModOverride,'withered');});
  assert.ok(heroes.every(u=>u.bodyModOverride===undefined));
  assert.equal(b.events.length,0);assert.equal(b.eliminations.length,0);
 }
 assert.ok(e.battle.time>59);assert.ok(defeated>0);assert.ok(seen.size>=1);
 assert.equal(JSON.stringify(original),saved);assert.equal(CHASSIS.bruiser.damage,16);
});
test('opening shot has visible opponents and promptly produces combat across varied seeds',()=>{
 for(const type of Object.keys(CHASSIS))for(const seed of [1,19,72,2026,918231]){
  const e=createMenuEncounter([makeChassis(type)],seed);
  assert.ok(e.battle.units.some(u=>u.owner===1&&u.x>=0&&u.x<=720&&u.y>=0&&u.y<=520),type+' visible opponent '+seed);
  let attacks=0,defeats=0;for(let i=0;i<600;i++){defeats+=e.step().filter(u=>u.owner===1).length;attacks+=e.battle.visualEvents.filter(v=>v.kind==='attackRelease').length;}
  assert.ok(attacks>0&&defeats>0,type+' combat and defeats '+seed);
 }
});

test('menu challengers have visible approach space around the squad',()=>{
 for(const seed of [1,19,72,2026,918231]){
  const e=createMenuEncounter(['bruiser','rogue','ranged'].map(makeChassis),seed);
  const b=e.battle,heroes=b.units.filter(u=>u.owner===0),enemies=b.units.filter(u=>u.owner===1);
  assert.equal(enemies.length,MENU_OPENING_ENEMIES);
  for(const enemy of enemies)for(const hero of heroes)assert.ok(Math.hypot(hero.x-enemy.x,hero.y-enemy.y)>=128);
  for(let i=0;i<600;i++){
   const existing=new Set(b.units.map(u=>u.id));e.step();
   for(const enemy of b.units.filter(u=>u.owner===1&&!existing.has(u.id)))for(const hero of b.units.filter(u=>u.owner===0))assert.ok(Math.hypot(hero.x-enemy.x,hero.y-enemy.y)>=116,'new enemy has approach space after one tick');
  }
 }
});

test('survival pressure ramps smoothly while keeping enemies slow and bounded',()=>{
 const a=menuDifficulty(0),b=menuDifficulty(120),c=menuDifficulty(360),d=menuDifficulty(3600);
 assert.equal(a.cap,12);assert.equal(a.batch,2);assert.ok(a.interval<=.6);assert.equal(a.hp,10);assert.equal(a.damage,1);assert.equal(a.speed,24);
 for(const [x,y] of [[a,b],[b,c],[c,d]]){assert.ok(y.hp>=x.hp&&y.damage>=x.damage&&y.cap>=x.cap&&y.interval<=x.interval);}
 assert.ok(d.speed<=32&&d.cap===MENU_ENEMY_CAP&&d.batch===4&&d.interval>=.30);
 const e=createMenuEncounter([makeChassis('bruiser')],1);
 for(const u of e.battle.units.filter(u=>u.owner===1)){assert.ok(Math.abs(stats(u).speed-a.speed)<1e-8);assert.ok(Math.abs(u.maxHp-a.hp)<1e-8);}
 // A forced late timestamp exercises the actual spawn scaling, not only the curve.
 e.battle.time=360;e.battle.units=e.battle.units.filter(u=>u.owner===0);e.step();
 const enemy=e.battle.units.find(u=>u.owner===1);assert.ok(enemy&&enemy.maxHp>=c.hp-1);
 assert.ok(stats(enemy).speed<=32);
});
test('real casualties stop the survival run and allow a delayed clean restart',()=>{
 const squad=[makeChassis('rogue')],e=createMenuEncounter(squad,1);
 const hero=e.battle.units.find(u=>u.owner===0);hero.hp=0;
 const dead=e.step();assert.ok(dead.some(u=>u.owner===0));assert.equal(e.finished,true);assert.equal(e.restartReady,false);
 const elapsed=e.survivalSeconds;for(let i=0;i<90;i++)e.step();
 assert.equal(e.restartReady,true);assert.equal(e.survivalSeconds,elapsed);
 assert.equal(createMenuEncounter(squad,1).battle.units.find(u=>u.owner===0).hp,CHASSIS.rogue.hp);
 const ordinary=spawn([{name:'a',hp:100,squad},{name:'b',hp:100,squad}],undefined,1,1);
 assert.ok(ordinary.units.every(u=>u.bodyModOverride===undefined&&u.menuOutfitOverride===undefined));
});
test('last completed squad and outfit snapshot own their local best record',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const squad=[makeChassis('ranged')];squad[0].mods.damage=4;squad[0].mods.chain=2;
 const outfit=defaultArmoryProfile();outfit.ranged={...outfit.ranged,bodyMod:'withered'};
 saveMenuSquad(storage,squad,outfit);const run=readMenuRun(storage);
 assert.deepEqual(run.squad,squad);assert.deepEqual(run.outfit,outfit);
 squad[0].mods.damage=0;outfit.ranged.bodyMod='skeletal';
 const e=createMenuEncounter(run.squad,1,run.outfit),u=e.battle.units.find(u=>u.owner===0);
 assert.equal(u.chassis.mods.damage,4);assert.equal(u.chassis.mods.chain,2);assert.equal(u.menuOutfitOverride.bodyMod,'withered');
 recordMenuSurvival(storage,run,93.8,21);assert.deepEqual(readMenuRun(storage).record,{seconds:93,kills:21});
 recordMenuSurvival(storage,run,12,3);assert.deepEqual(readMenuRun(storage).record,{seconds:93,kills:21});
 saveMenuSquad(storage,squad,outfit);recordMenuSurvival(storage,run,999,999);
 assert.deepEqual(readMenuRun(storage).record,{seconds:0,kills:0});
});

test('horde opens densely and replenishes in groups without exceeding active cap',()=>{
 for(const seed of [1,19,72,2026,918231]){
  const e=createMenuEncounter(['bruiser','rogue','ranged'].map(makeChassis),seed);
  const count=()=>e.battle.units.filter(u=>u.owner===1).length;
  assert.equal(count(),MENU_OPENING_ENEMIES);
  let peak=count(),group=false;
  for(let i=0;i<150;i++){
   const before=new Set(e.battle.units.map(u=>u.id));
   e.step();
   const b=e.battle,newEnemies=b.units.filter(u=>u.owner===1&&!before.has(u.id));
   group||=newEnemies.length>=2;peak=Math.max(peak,count());
   assert.ok(count()<=menuDifficulty(b.time).cap);
  }
  assert.ok(group,'batch spawn '+seed);
  assert.ok(peak>=8,'crowded opening '+seed);
 }
});

test('all courtyard arrivals start at the perimeter and fade by age, never by reused id',()=>{
 const atEdge=(u,tolerance=0)=>Math.min(u.x-20,700-u.x,u.y-20,500-u.y)<=radiusOf(u)+3+tolerance;
 for(const seed of [1,19,72,2026,918231]){
  const e=createMenuEncounter(['bruiser','rogue','ranged'].map(makeChassis),seed);
  for(const u of e.battle.units.filter(u=>u.owner===1)){
   assert.ok(atEdge(u,.1));assert.equal(menuSpawnOpacity(u,0),0);
   assert.equal(menuSpawnOpacity(u,MENU_FADE_SECONDS/2),.5);
   assert.equal(menuSpawnOpacity(u,MENU_FADE_SECONDS),1);
  }
  for(let i=0;i<600;i++){
   const before=new Set(e.battle.units.map(u=>u.id));e.step();
   for(const u of e.battle.units.filter(u=>u.owner===1&&!before.has(u.id))){
    assert.ok(atEdge(u,10),'new enemy comes from perimeter');
    assert.ok(menuSpawnOpacity(u,e.battle.time)<1);
   }
  }
  assert.equal(menuSpawnOpacity({owner:0,menuSpawnTime:0},0),1);
 }
});
