import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,stats,chooseTarget,chooseMovement,holdingOpportunity,clearLine,attackLine,bound,tick,advanceProjectiles} from '../src/simulation.js';
import {projectileFixture} from './simulation-fixtures.js';
import {engagementPenalty,observeEngagement,observeExposedIdle,exposedIdleUrgent} from '../src/engine/targeting.js?v=engine-360-r11';
import {spawnProjectileVolley} from '../src/engine/projectiles.js?v=engine-360-r11';

function preferenceFixture(){
 const b=projectileFixture(ARENAS[0],['bruiser','bruiser','bruiser']);
 const [u,front,rear]=b.units;Object.assign(u,{x:150,y:200,focus:rear.id});Object.assign(front,{x:181,y:200});Object.assign(rear,{x:225,y:200,hp:1});
 for(const k of Object.keys(u.chassis.weights))u.chassis.weights[k]=0;
 u.chassis.weights.kill=2;
 return {b,u,front,rear,enemies:[front,rear]};
}
test('persistent obstruction gradually discounts a preferred target without editing weights',()=>{
 const {b,u,front,rear,enemies}=preferenceFixture();
 // A moderate preference can be overcome by the bounded soft penalty.
 // Isolate pursuit appraisal while the attack clock is unavailable.
 u.cd=1;u.chassis.weights.kill=1.6;const weights={...u.chassis.weights};
 const chooseGradually=()=>{observeEngagement(b,u,enemies);return chooseTarget(b,u,enemies,'action');};
 assert.equal(chooseGradually(),rear);
 b.time=.4;assert.equal(chooseGradually(),rear);
 b.time=.8;assert.equal(chooseGradually(),rear);
 let chosen=rear;
 for(let i=3;i<=12&&chosen===rear;i++){b.time=i*.4;chosen=chooseGradually();}
 assert.equal(chosen,front);
 u.focus=front.id;assert.equal(chooseTarget(b,u,enemies,'action'),front);
 assert.deepEqual(u.chassis.weights,weights);
 u.tauntedBy=rear.id;u.tauntedUntil=b.time+2;assert.equal(chooseTarget(b,u,enemies,'intent'),rear);
});
test('bounded frustration does not force a switch against a strong drafted preference',()=>{
 const {b,u,rear,enemies}=preferenceFixture();u.cd=1;u.chassis.weights.kill=3;
 const weights={...u.chassis.weights};
 // Isolate soft viability from the separate exposed-idle emergency override.
 for(let i=0;i<=20;i++){
  b.time=i*.4;observeEngagement(b,u,enemies);
  assert.equal(chooseTarget(b,u,enemies,'action'),rear);
 }
 assert.ok(engagementPenalty(b,u,rear)>1);
 assert.ok(engagementPenalty(b,u,rear)<=2.4);
 assert.deepEqual(u.chassis.weights,weights);
});

test('a newly accessible target regains its full preference immediately',()=>{
 const {b,u,front,rear,enemies}=preferenceFixture();
 u.engagementViability={[rear.id]:{value:3,updated:0}};
 assert.equal(chooseTarget(b,u,enemies),front);
 rear.x=205;assert.equal(chooseTarget(b,u,enemies),rear);
});
test('approach progress and actual attacks do not accumulate frustration',()=>{
 const {b,u,rear,enemies}=preferenceFixture();rear.x=360;
 for(let i=0;i<8;i++){b.time=i*.4;u.x=150+i*12;chooseTarget(b,u,enemies,'intent');}
 assert.equal(u.engagementViability?.[rear.id],undefined);
 for(let i=8;i<16;i++){b.time=i*.4;u.combatStats.attacks++;chooseTarget(b,u,enemies,'intent');}
 assert.equal(u.engagementViability?.[rear.id],undefined);
});
test('circling without closing builds a target-specific penalty even with no physical blocker',()=>{
 const {b,u,front,rear}=preferenceFixture();Object.assign(rear,{x:360,y:260});Object.assign(front,{x:360,y:420});
 let chosen=rear;
 for(let i=0;i<=14;i++){
  b.time=i*.4;u.x=360+100*Math.cos(i*.15);u.y=260+100*Math.sin(i*.15);
  chosen=chooseTarget(b,u,[rear],'intent');
 }
 assert.equal(chosen,rear);assert.ok(u.engagementViability[rear.id].value>1);
 b.time+=15;assert.equal(chooseTarget(b,u,[rear],'action'),rear);
 assert.equal(engagementPenalty(b,u,rear),0);
});
test('progress on a stable terrain detour is not mistaken for circling',()=>{
 const {b,u,rear}=preferenceFixture();rear.x=360;
 const goal={x:75,y:125};u.navigation={targetId:rear.id,destination:goal,path:[goal]};
 for(let i=0;i<8;i++){b.time=i*.4;u.x=150-i*8;u.y=200-i*8;chooseTarget(b,u,[rear],'intent');}
 assert.equal(u.engagementViability?.[rear.id],undefined);
});

test('a deliberate hold while the preferred opponent approaches is productive',()=>{
 const {b,u,rear}=preferenceFixture();u.holdingPosition=true;rear.x=350;
 for(let i=0;i<8;i++){b.time=i*.4;rear.x=350-i*8;chooseTarget(b,u,[rear],'intent');}
 assert.equal(engagementPenalty(b,u,rear),0);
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

test('exposed stalled fighter chooses an accessible opponent without changing draft weights',()=>{
 const {b,u,front,rear,enemies}=preferenceFixture();u.chassis.weights.kill=20;
 const weights={...u.chassis.weights};
 b.time=1;chooseTarget(b,u,enemies,'intent');
 b.time=1.3;assert.equal(chooseTarget(b,u,enemies,'intent'),front);
 u.focus=front.id;assert.equal(chooseTarget(b,u,enemies,'action'),front);
 assert.deepEqual(u.chassis.weights,weights);
 u.tauntedBy=rear.id;u.tauntedUntil=2;assert.equal(chooseTarget(b,u,enemies,'action'),rear);
});
test('exposed fighter with no reciprocal access repositions rather than idling',()=>{
 const b=projectileFixture(ARENAS[0],['bruiser','ranged']),[u,e]=b.units;
 Object.assign(u,{x:180,y:200,focus:e.id});Object.assign(e,{x:290,y:200});
 b.time=1;observeExposedIdle(b,u,[e]);b.time=1.3;observeExposedIdle(b,u,[e]);
 assert.ok(exposedIdleUrgent(b,u));
 const dir=chooseMovement(b,u,e,stats(u),[e],STEP);
 assert.ok(Math.hypot(dir.x,dir.y)>.9);assert.equal(u.holdingPosition,false);
});
