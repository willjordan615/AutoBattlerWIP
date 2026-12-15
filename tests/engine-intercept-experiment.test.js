import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,advanceProjectiles,resolveAttackModules,stats,startAttack,advanceAttack,ATTACK_TIMING,meleeAttackTargets} from '../src/simulation.js';
import {interceptCooldown,interceptRange,interceptLandingPlan,interceptMeleeRelease} from '../src/engine/intercept.js';
import {sampleArmoryMobility} from '../src/character-motion.js';
import {projectileFixture,testShot} from './simulation-fixtures.js';

function fixture(piercing=0,legacy=false){
 const state=projectileFixture(ARENAS[0],['ranged','ranged','bruiser']);
 const [enemy,ally,guard]=state.units;
 state.time=1;state.interceptRework=!legacy;
 ally.owner=guard.owner=1;
 Object.assign(enemy,{x:100,y:200});
 Object.assign(ally,{x:180,y:200});
 Object.assign(guard,{x:145,y:225});
 guard.chassis.mods.intercept=1;
 testShot(state,enemy,{remaining:150,piercing});
 return {state,enemy,ally,guard};
}
test('Intercept uses Dash range and diminishing cooldown scaling',()=>{
 const {guard}=fixture();
 const initial=interceptRange(guard);
 assert.ok(Math.abs(initial-Math.max(64,stats(guard).speed*.4*1.3*1.35))<1e-8);
 assert.equal(interceptCooldown(guard),4);
 guard.chassis.tactics={pathfinder:1};
 assert.equal(interceptCooldown(guard),3);
 assert.equal(interceptRange(guard),initial);
 guard.chassis.mods.intercept=2;
 assert.equal(interceptCooldown(guard),2.5);
 assert.equal(interceptRange(guard),initial*1.5);
 delete guard.chassis.tactics.pathfinder;
 assert.equal(interceptCooldown(guard),3);
});
test('ordinary projectile is physically intercepted and only triggering direct damage is blocked',()=>{
 const {state,ally,guard,enemy}=fixture();
 state.moduleTelemetry={};
 const hits=advanceProjectiles(state,.3);
 assert.deepEqual(hits.map(h=>h.target.id),[guard.id]);
 assert.ok(hits[0].interceptBlocked);
 const resolved=resolveAttackModules(state,hits);
 assert.equal(resolved[0].damage,0);
 assert.equal(guard.mobilityCd.intercept,5);
 assert.equal(state.moduleTelemetry[guard.id].intercept.blocks,1);
 assert.ok(state.visualEvents.some(e=>e.ability==='intercept'&&e.allyId===ally.id));
 assert.ok(state.visualEvents.some(e=>e.cue==='interceptBlock'));
 const unrelated=resolveAttackModules(state,[{source:enemy,target:guard,rawDamage:14,damage:10}]);
 assert.ok(unrelated[0].damage>0);
});
test('Pierce still reaches the ally after a successful block',()=>{
 const {state,ally,guard}=fixture(1);
 const resolved=resolveAttackModules(state,advanceProjectiles(state,.3));
 assert.deepEqual(resolved.map(h=>h.target.id),[guard.id,ally.id]);
 assert.equal(resolved[0].damage,0);
 assert.ok(resolved[1].damage>0);
});
test('out of range, cooldown, and legacy control do not move the defender',()=>{
 for(const mode of ['range','cooldown','legacy']){
  const {state,ally,guard}=fixture(0,mode==='legacy');
  if(mode==='range')guard.y=300;
  if(mode==='cooldown')guard.mobilityCd={intercept:2};
  const hits=advanceProjectiles(state,.3);
  assert.deepEqual(hits.map(h=>h.target.id),[ally.id],mode);
  assert.ok(!hits[0].interceptBlocked,mode);
 }
});
test('melee footprint is re-evaluated with the interposed fighter',()=>{
 const state=projectileFixture(ARENAS[0],['bruiser','ranged','bruiser']);
 const [enemy,ally,guard]=state.units;
 state.time=1;ally.owner=guard.owner=1;
 Object.assign(enemy,{x:100,y:200,cd:0});
 Object.assign(ally,{x:165,y:200});
 Object.assign(guard,{x:160,y:245});
 guard.chassis.mods.intercept=1;
 assert.ok(startAttack(state,enemy,ally));
 const hits=[];
 const windup=ATTACK_TIMING.bruiser.windup;
 advanceAttack(state,enemy,ally,stats(enemy),windup*.6,hits);
 assert.equal(hits.length,0,'must intervene before release');
 assert.equal(enemy.attack.phase,'windup');
 assert.equal(enemy.attack.interceptorId,guard.id);
 assert.equal(guard.interceptHold.sourceId,enemy.id);
 advanceAttack(state,enemy,ally,stats(enemy),windup*.4,hits);
 assert.deepEqual(hits.map(h=>h.target.id),[guard.id]);
 assert.ok(hits[0].interceptBlocked,'guard was moved into the hit rather than already standing in it');
 assert.equal(resolveAttackModules(state,hits)[0].damage,0);
});
test('intercept pose reuses Dash and carries a temporary shield flag on all chassis',()=>{
 for(const type of ['bruiser','rogue','ranged']){
  assert.ok(sampleArmoryMobility(type,'intercept',.4).interceptShield);
  assert.ok(!sampleArmoryMobility(type,'intercept',1).interceptShield);
  assert.ok(!sampleArmoryMobility(type,'dash',.4).interceptShield);
 }
});

test('early interception can block a projectile before the threatened ally is reached',()=>{
 const {state,ally,guard}=fixture();
 state.projectiles[0].x=120;
 assert.ok(ally.x-state.projectiles[0].x>state.projectiles[0].speed*.05+14);
 const hits=advanceProjectiles(state,.05);
 assert.deepEqual(hits.map(h=>h.target.id),[guard.id]);
 assert.ok(hits[0].interceptBlocked);
 assert.equal(resolveAttackModules(state,hits)[0].damage,0);
 assert.ok(state.visualEvents.some(e=>e.ability==='intercept'&&e.allyId===ally.id));
});
test('an obstacle that blocks the threatening path does not trigger an interception',()=>{
 const {state,guard}=fixture();
 state.arena={name:'Wall test',obstacles:[{x:154,y:180,w:5,h:40}]};
 state.projectiles[0].x=120;
 const hits=advanceProjectiles(state,.3);
 assert.equal(hits.length,0);
 assert.equal(guard.mobilityCd.intercept,undefined);
});

function crowdedFixture(){
 const state=projectileFixture(ARENAS[0],['bruiser','ranged','bruiser']);
 const [enemy,ally,guard]=state.units;
 state.time=1;state.interceptRangeFloor=48;state.interceptPush=true;ally.owner=guard.owner=1;
 Object.assign(enemy,{x:100,y:200});
 Object.assign(ally,{x:166,y:200});
 Object.assign(guard,{x:130,y:238});
 guard.chassis.mods.intercept=1;
 return {state,enemy,ally,guard};
}
test('shared Intercept movement budget pays twice the necessary opposing displacement',()=>{
 const {state,enemy,guard}=crowdedFixture(),p={x:130,y:200};
 const original={x:enemy.x,y:enemy.y};
 const plan=interceptLandingPlan(state,guard,p);
 // 38 travel + 2*5.01 push exceeds 48.
 assert.equal(plan,null);
 guard.y=234;
 const shorter=interceptLandingPlan(state,guard,p);
 assert.ok(shorter&&shorter.push>0);
 assert.ok(Math.abs(shorter.cost-(shorter.travel+2*shorter.push))<1e-8);
 assert.ok(shorter.cost<=interceptRange(guard,state.interceptRangeFloor));
 assert.deepEqual({x:enemy.x,y:enemy.y},original,'planning is side-effect free');
 state.interceptPush=false;
 assert.equal(interceptLandingPlan(state,guard,p),null);
});
test('Resolve and Anchor increase displacement cost without shortening ordinary travel',()=>{
 const {state,enemy,guard}=crowdedFixture(),p={x:130,y:200};
 guard.y=234;
 assert.ok(interceptLandingPlan(state,guard,p));
 enemy.chassis.mods.resolve=1;
 assert.equal(interceptLandingPlan(state,guard,p),null);
 enemy.chassis.mods.resolve=0;enemy.anchorUntil=2;
 assert.equal(interceptLandingPlan(state,guard,p),null);
});
test('interposition cannot push opponents into walls or push allied tokens',()=>{
 const {state,enemy,guard}=crowdedFixture(),p={x:130,y:200};
 guard.y=234;
 state.arena={name:'Push wall',obstacles:[{x:76,y:175,w:5,h:50}]};
 assert.equal(interceptLandingPlan(state,guard,p),null);
 state.arena=ARENAS[0];enemy.owner=guard.owner;
 assert.equal(interceptLandingPlan(state,guard,p),null);
});
test('a successful pushed melee interception still requires the actual attack footprint',()=>{
 const {state,enemy,ally,guard}=crowdedFixture();
 Object.assign(ally,{x:133.5,y:200});
 Object.assign(guard,{x:135,y:244});
 const before={x:enemy.x,y:enemy.y},st=stats(enemy);
 const original=meleeAttackTargets(state,enemy,0,st);
 assert.deepEqual(original,[ally]);
 state.moduleTelemetry={};state.interceptPush=false;
 assert.equal(interceptMeleeRelease(state,enemy,0,st,original).blocker,null);
 state.interceptPush=true;
 const {victims,blocker}=interceptMeleeRelease(state,enemy,0,st,original);
 assert.equal(blocker,guard);
 assert.deepEqual(victims,[guard]);
 const m=state.moduleTelemetry[guard.id].intercept;
 assert.ok(m.movementBudgetSpent<=interceptRange(guard,state.interceptRangeFloor));
 assert.ok(m.pushDistance>0,'must actually displace the enemy');
 assert.ok(Math.abs(Math.hypot(enemy.x-before.x,enemy.y-before.y)-m.pushDistance)<1e-6);
});
