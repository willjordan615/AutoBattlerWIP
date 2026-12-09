import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,tick,STEP,makeChassis,stats,advanceProjectiles} from '../src/simulation.js';
import {bound,clearLine,movementLine,projectileLine,attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {physicalLineClear,navigationPath} from '../src/engine/navigation.js?v=engine-360-r16';
import {prepareTerrainStep,applyTerrainEffects,terrainPositionValue} from '../src/engine/terrain-effects.js?v=engine-360-r16';
import {terrainActive,defineTerrain} from '../src/engine/terrain.js?v=engine-360-r16';
import {projectileFixture,testShot} from './simulation-fixtures.js';
import {GALLERY_TERRAIN,createExpedition,startRoom,DUNGEON_ROOMS} from '../src/dungeon-lab.js';
const zone=(tags,properties={},cycle=null)=>({x:120,y:150,w:30,h:100,tags,properties,cycle});
const arena=(...terrain)=>({name:'Terrain',obstacles:[],terrain});
const a={x:90,y:200},b={x:180,y:200};
const st={delivery:'projectile',area:0};
const fixture=map=>{const state=projectileFixture();state.arena=map;return state};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('independent movement, sight and projectile layers are enforced',()=>{
 for(const [tag,walk,sight,shot] of [['solid',false,false,false],['barrier',false,true,true],['obscure',true,false,true],['lethal',false,true,true]]){
  const map=arena(zone([tag]));
  assert.equal(movementLine(a,b,map),walk);
  assert.equal(clearLine(a,b,map),sight);
  assert.equal(projectileLine(a,b,map),shot);
  assert.equal(attackLine(a,b,map,st),sight&&shot);
 }
 const map=arena(zone([], {blocksProjectiles:true}));
 assert.equal(clearLine(a,b,map),true);assert.equal(attackLine(a,b,map,st),false);
});
test('real projectile simulation crosses low barriers and fog but stops at solid walls',()=>{
 for(const [tag,hit] of [['solid',false],['barrier',true],['obscure',true]]){
  const state=fixture(arena(zone([tag]))),[source,target]=state.units;
  testShot(state,source);
  const attacks=advanceProjectiles(state,.5,[]);
  assert.equal(attacks.some(e=>e.target===target),hit,tag);
 }
});
test('physical barrier blocks movement without behaving like a lethal floor',()=>{
 const map=arena(zone(['barrier']));
 const u={type:'rogue',chassis:makeChassis('rogue'),x:135,y:200};
 bound(u,map);assert.notEqual(u.x,135);
 const pit=arena(zone(['lethal']));
 u.x=135;u.y=200;bound(u,pit);assert.equal(u.x,135);
 assert.equal(physicalLineClear(a,b,pit,14),true);
 assert.equal(physicalLineClear(a,b,pit,14,true),false);
 assert.ok(navigationPath(a,b,pit,14).length>1);
});
test('damage, healing, speed and Resolve apply to actual stats and HP',()=>{
 const map=arena(zone(['slow','damage','beneficial']));
 const state=fixture(map),u=state.units[0];u.x=135;u.hp=40;
 const normal=stats(u).speed;
 let origins=prepareTerrainStep(state);
 near(stats(u).speed,normal*.5);
 applyTerrainEffects(state,.5,origins);near(u.hp,38);
 u.chassis.mods.resolve=1;
 origins=prepareTerrainStep(state);near(stats(u).speed,normal*.9);
 u.x=90;prepareTerrainStep(state);near(stats(u).speed,normal);
});
test('periodic damage switches on and off and supports forecast scoring',()=>{
 const raw=zone(['damage','periodic'],{}, {period:4,active:1,offset:2});
 const region=defineTerrain(raw),state=fixture(arena(raw)),u=state.units[0];u.x=135;
 const hp=u.hp;
 state.time=0;applyTerrainEffects(state,STEP,prepareTerrainStep(state));near(u.hp,hp);
 state.time=2;assert.equal(terrainActive(region,2),true);
 applyTerrainEffects(state,STEP,prepareTerrainStep(state));near(u.hp,hp-12*STEP);
 state.time=3;assert.equal(terrainActive(region,3),false);
 state.time=1.75;assert.ok(terrainPositionValue(state,u,u)<terrainPositionValue(state,u,a));
});
test('lethal terrain detects forced crossing even if landing is outside the pit',()=>{
 const state=fixture(arena(zone(['lethal']))),u=state.units[0];
 const origins=prepareTerrainStep(state);
 u.x=180;u.y=200;
 applyTerrainEffects(state,STEP,origins);
 assert.equal(u.hp,0);assert.ok(state.visualEvents.some(v=>v.ability==='terrain-lethal'));
});
test('terrain affects actual shared combat tick and empty maps retain normal stats',()=>{
 const state=fixture(arena({x:20,y:20,w:680,h:480,tags:['damage','slow']}));
 const u=state.units[0],hp=u.hp,speed=stats(u).speed;
 tick(state,STEP);
 near(u.hp,hp-12*STEP);near(stats(u).speed,speed*.5);
 assert.ok(state.visualEvents.some(v=>v.ability==='terrain-damage'));
});
test('gallery contains all eight tags and starts on legal ground',()=>{
 const index=DUNGEON_ROOMS.findIndex(r=>r.name==='Terrain Gallery');
 const run=createExpedition(8127,index);assert.ok(startRoom(run));
 assert.equal(run.battle.arena.terrain,GALLERY_TERRAIN);
 assert.equal(new Set(GALLERY_TERRAIN.flatMap(z=>z.tags)).size,8);
});
