import test from 'node:test';
import assert from 'node:assert/strict';
import {bakeObstacleIndex,bakedLineCandidates} from '../src/engine/baked-obstacle-index.js?v=navmesh1';
import {bound,blockedLanding,clearLine,projectileLine,movementLine,segmentBoxHit} from '../src/engine/geometry.js?v=engine-360-r16';
import {terrainLayer} from '../src/engine/terrain.js?v=engine-360-r16';
import {rotation} from '../src/expedition/archetypes.js';
import {generateWorld,randomStream} from '../src/expedition/world.js';
import {deploy,landscape} from '../src/expedition/travel.js';
import {createWorld} from '../server/extraction-world.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';

test('indexed sight, movement and ordered projectile contacts match the full scan on every map family',()=>{
 for(const [i,name] of rotation.entries()){
  const world=generateWorld(i+97,name),arena=landscape(world),reference=landscape(world,{baked:false});
  const random=randomStream(i+77);
  function query(map,a,b,r){
   const all=terrainLayer(map,'projectiles');
   const walls=bakedLineCandidates(map,a,b,r,'projectiles')??all;
   return [clearLine(a,b,map,r),movementLine(a,b,map,r),projectileLine(a,b,map,r),
    walls.filter(o=>segmentBoxHit(a,b,o,r)!==null).map(o=>all.indexOf(o))];
  }
  const p=deploy(world.sites[0].id);
  assert.ok(bakedLineCandidates(arena,p,p,0,'sight').length<arena.obstacles.length);
  assert.equal(bakedLineCandidates(reference,p,p,0,'sight'),null);
  for(let k=0;k<240;k++){
   const o=arena.obstacles[Math.floor(random()*arena.obstacles.length)];
   const a=k%4?{x:o.x+random()*800-400,y:o.y+random()*800-400}:{x:o.x-1e-10,y:o.y};
   const span=k%7?900:9000;
   const b={x:a.x+span*(random()-.5),y:a.y+span*(random()-.5)},r=[0,3,18,36,125][k%5];
   assert.equal(blockedLanding(arena,a,r),blockedLanding(reference,a,r));
   const indexed={...a,type:'bruiser',spellMorphTier:k%3-1},plain={...indexed};
   bound(indexed,arena);bound(plain,reference);
   assert.deepEqual(indexed,plain);
   assert.deepEqual(query(arena,a,b,r),query(reference,a,b,r),name+' line '+k);
  }
  for(const o of arena.terrain){
   const a={x:o.x+1,y:o.y+1},b={x:o.x+6,y:o.y+6};
   assert.equal(clearLine(a,b,arena),clearLine(a,b,reference));
   b.x=o.x-4;
   assert.equal(clearLine(a,b,arena),clearLine(a,b,reference));
  }
 }
});

test('multi-cell projectile contacts preserve wall order, bounds and fallback',()=>{
 const walls=[{x:115,y:55,w:10,h:70},{x:40,y:60,w:80,h:45}].map(Object.freeze);
 const arena=Object.freeze({routeGrid:{cells:new Uint8Array(16),size:100,width:4},obstacles:Object.freeze(walls)});
 bakeObstacleIndex(arena);
 const a={x:25,y:50},b={x:150,y:140};
 assert.deepEqual(bakedLineCandidates(arena,a,b,3,'projectiles'),walls);
 for(const r of [NaN,-1,100])assert.equal(bakedLineCandidates(arena,a,b,r,'projectiles'),null);
 const mixed=Object.freeze({...arena,terrain:Object.freeze([Object.freeze({x:15,y:25,w:5,h:5,tags:Object.freeze(['solid'])})])});
 bakeObstacleIndex(mixed);
 assert.equal(bakedLineCandidates(mixed,a,b,0,'sight'),null);
});

test('checkpoint restoration rebuilds indexed sight and projectile geometry',()=>{
 const w=createWorld(128),p=deploy(w.world.sites[0].id);
 const {run}=restoreWorld(captureWorld(w,extractionRate(),'lines'));
 for(const layer of ['sight','projectiles','voluntary']){
  const query=arena=>bakedLineCandidates(arena,p,p,5,layer);
  assert.ok(query(run.arena));
  assert.deepEqual(query(run.arena),query(w.arena));
 }
});

test('cover stays local to sight and a wall push can reach the next bin',()=>{
 const walls=[{x:50,y:50,w:48,h:100},{x:104,y:50,w:10,h:100}].map(Object.freeze);
 const patch=Object.freeze({x:210,y:210,w:40,h:40,tags:Object.freeze(['obscure'])});
 const arena=Object.freeze({routeGrid:{cells:new Uint8Array(16),size:100,width:4},
  obstacles:Object.freeze(walls),terrain:Object.freeze([patch])});
 const reference={...arena};
 bakeObstacleIndex(arena);
 const near={x:220,y:220},far={x:325,y:325};
 assert.equal(bakedLineCandidates(arena,far,far,0,'sight').length,0);
 assert.equal(clearLine(near,far,arena),false);
 assert.equal(blockedLanding(arena,near,8),false);
 assert.equal(projectileLine(near,far,arena),true);
 const u={type:'rogue',x:78,y:90},v={...u};
 bound(u,arena);bound(v,reference);
 assert.deepEqual(u,v);
 assert.notEqual(u.x,78);
});
