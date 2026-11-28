import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,stats,chooseTarget,chooseMovement,holdingOpportunity,clearLine,attackLine,bound,tick,advanceProjectiles} from '../src/simulation.js';
import {projectileFixture} from './simulation-fixtures.js';
import {spawnProjectileVolley} from '../src/engine/projectiles.js?v=engine-360-r9';

test('persistent local obstruction permits an accessible alternate without editing preferences',()=>{
 const b=projectileFixture(ARENAS[0],['bruiser','bruiser','bruiser']);
 const [u,front,rear]=b.units;Object.assign(u,{x:150,y:200,focus:rear.id});Object.assign(front,{x:181,y:200});Object.assign(rear,{x:225,y:200,hp:1});
 for(const k of Object.keys(u.chassis.weights))u.chassis.weights[k]=0;
 u.chassis.weights.kill=20;
 const weights={...u.chassis.weights};
 assert.equal(chooseTarget(b,u,[front,rear],'intent'),rear);
 b.time=.4;assert.equal(chooseTarget(b,u,[front,rear],'intent'),rear);
 b.time=.8;assert.equal(chooseTarget(b,u,[front,rear],'intent'),front);
 u.focus=front.id;assert.equal(chooseTarget(b,u,[front,rear],'action'),front);
 assert.deepEqual(u.chassis.weights,weights);
 u.tauntedBy=rear.id;u.tauntedUntil=2;assert.equal(chooseTarget(b,u,[front,rear],'intent'),rear);
});

test('projectile-width corner obstruction is not attack access or a holding opportunity',()=>{
 const arena={...ARENAS[0],obstacles:[{x:300,y:200,w:40,h:40}]};
 const b=projectileFixture(arena,['ranged','ranged']),[u,e]=b.units;
 Object.assign(u,{x:250,y:198});Object.assign(e,{x:390,y:198});
 const st=stats(u);assert.equal(clearLine(u,e,arena),true);assert.equal(attackLine(u,e,arena,st),false);
 assert.equal(holdingOpportunity(b,u,e,st,[e]),0);
 let access=false;
 for(let i=0;i<240;i++){b.time+=STEP;const dir=chooseMovement(b,u,e,st,[e],STEP);
  u.x+=dir.x*st.speed*STEP;u.y+=dir.y*st.speed*STEP;bound(u,arena);
  if(attackLine(u,e,arena,st)&&Math.hypot(u.x-e.x,u.y-e.y)<=st.range){access=true;break;}}
 assert.ok(access,'must move to a usable position');
});

test('two unsuccessful center-lane terrain contacts trigger bounded recovery',()=>{
 const arena={...ARENAS[0],obstacles:[{x:300,y:200,w:40,h:40}]};
 const b=projectileFixture(arena,['ranged','ranged']),[u,e]=b.units;
 Object.assign(u,{x:250,y:198});Object.assign(e,{x:390,y:198});
 for(const time of [1,2]){b.time=time;spawnProjectileVolley(b,u,e,stats(u));advanceProjectiles(b,1);}
 assert.equal(u.terrainRecovery.streak,2);
 assert.ok(u.terrainRecovery.until>b.time);
 assert.equal(u.terrainRecovery.targetId,e.id);
});

test('ranged pair at a grazing wall cannot repeat blocked releases without moving',()=>{
 const arena={...ARENAS[0],obstacles:[{x:300,y:200,w:40,h:40}]};
 const b=projectileFixture(arena,['ranged','ranged']),[u,e]=b.units;
 Object.assign(u,{x:250,y:198,cd:0});Object.assign(e,{x:390,y:198,cd:0});
 tick(b,STEP);assert.equal(u.attack,null);
 for(let i=0;i<240;i++){if(tick(b,STEP))break;}
 assert.ok(u.combatStats.damage+e.combatStats.damage>0,'pair must resume productive engagement');
});
