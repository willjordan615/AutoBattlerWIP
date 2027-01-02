import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,stats,makeChassis} from '../src/simulation.js';
import {projectileFixture} from './simulation-fixtures.js';
import {terrainUtilityClear,recordTerrainTransit,groundProtected,wakeSafe,groundDanger,unimpededTerrainSpeed} from '../src/engine/terrain-mobility.js?v=engine-360-r16';
import {prepareTerrainStep,checkLethalTerrain,applyTerrainEffects,terrainPositionValue} from '../src/engine/terrain-effects.js?v=engine-360-r16';
import {environmentalAttacks} from '../src/engine/effects.js?v=engine-360-r16';
import {legalUtilityLanding,legalBalancedLanding} from '../src/engine/utility-timing.js?v=engine-360-r16';
import {planTerrainRoute,forecastWalk,executeRouteDash} from '../src/engine/terrain-route.js?v=engine-360-r16';
import {moveTowardGoal} from '../src/engine/goal-navigation.js?v=engine-360-r16';
import {utilityMove,tacticalAssessment} from '../src/engine/utilities.js?v=engine-360-r16';
const zone=(tags,x=120,y=150,w=30,h=100)=>({x,y,w,h,tags});
function fixture(...terrain){
 const state=projectileFixture();state.arena={name:'Test terrain',obstacles:[],terrain};
 const [u,e]=state.units;Object.assign(u,{x:90,y:200});Object.assign(e,{x:330,y:200});
 return {state,u,e};
}
test('only protected movement utilities can cross pits, with physically clear and nonlethal landings',()=>{
 const {state,u}=fixture(zone(['lethal']));
 const p={x:180,y:200};
 for(const key of ['dash','backstep','dodge']){
  assert.ok(legalUtilityLanding(state,u,p,key),key);
  assert.ok(legalBalancedLanding(state,u,p,key),key);
  assert.equal(terrainUtilityClear(state,u,{x:135,y:200},key),false);
 }
 for(const key of ['flank','intercept','followthrough'])assert.equal(terrainUtilityClear(state,u,p,key),false,key);
 state.arena.terrain=[zone(['solid'])];
 assert.equal(terrainUtilityClear(state,u,p,'dash'),false);
});
test('protected movement bypasses lethal transit, but later forced movement does not',()=>{
 for(const key of ['dash','backstep','dodge']){
  const {state,u}=fixture(zone(['lethal']));
  const hp=u.hp,origins=prepareTerrainStep(state),from={x:u.x,y:u.y};
  u.x=180;recordTerrainTransit(state,u,from,key);
  checkLethalTerrain(state,origins);assert.equal(u.hp,hp,key);
  u.x=90;applyTerrainEffects(state,STEP,origins);
  assert.equal(u.hp,0,key);
 }
});
test('ground protection expires and does not suppress an attached burn effect',()=>{
 const {state,u,e}=fixture(zone(['damage'],75,150,150,100));
 const hp=u.hp;
 const origins=prepareTerrainStep(state);
 recordTerrainTransit(state,u,{x:u.x,y:u.y},'dash');
 state.zones=[{x:u.x,y:u.y,radius:30,dps:8,owner:e.owner,source:e,until:2}];
 u.effects.burn={source:e,dps:4,until:2};
 assert.ok(groundProtected(state,u));
 applyTerrainEffects(state,STEP,origins);assert.equal(u.hp,hp);
 const protectedHits=environmentalAttacks(state,STEP);
 assert.ok(!protectedHits.some(h=>h.target===u&&h.moduleDamage?.hazardous));
 assert.ok(protectedHits.some(h=>h.target===u&&h.moduleDamage?.burning));
 state.time+=.2;
 assert.equal(groundProtected(state,u),false);
 applyTerrainEffects(state,STEP,prepareTerrainStep(state));assert.ok(u.hp<hp);
 assert.ok(environmentalAttacks(state,STEP).some(h=>h.target===u&&h.moduleDamage?.hazardous));
});
test('Wake provides temporary allied shelter against nonlethal ground and Hazardous patches only',()=>{
 const {state,u,e}=fixture(zone(['damage'],75,150,300,100));
 const hp=u.hp,enemyHp=e.hp;
 state.zones=[
  {x:200,y:200,radius:160,slow:true,dps:0,owner:u.owner,source:u,until:1.2},
  {x:u.x,y:u.y,radius:30,dps:8,owner:e.owner,source:e,until:2}
 ];
 assert.ok(wakeSafe(state,u));assert.equal(wakeSafe(state,e),false);
 assert.equal(groundDanger(state,u),0);
 assert.ok(groundDanger(state,e)>0);
 applyTerrainEffects(state,STEP,prepareTerrainStep(state));
 assert.equal(u.hp,hp);assert.ok(e.hp<enemyHp);
 assert.ok(!environmentalAttacks(state,STEP).some(h=>h.target===u&&h.moduleDamage?.hazardous));
 state.time=1.3;assert.equal(wakeSafe(state,u),false);
 applyTerrainEffects(state,STEP,prepareTerrainStep(state));assert.ok(u.hp<hp);
 assert.ok(environmentalAttacks(state,STEP).some(h=>h.target===u&&h.moduleDamage?.hazardous));
});
test('Wake cannot protect lethal ground, even if a patch overlaps it',()=>{
 const {state,u}=fixture(zone(['lethal'],75,150,50,100));
 state.zones=[{x:u.x,y:u.y,radius:20,slow:true,owner:u.owner,source:u,until:1.2}];
 assert.ok(wakeSafe(state,u));assert.ok(groundDanger(state,u)>0);
 applyTerrainEffects(state,STEP,prepareTerrainStep(state));assert.equal(u.hp,0);
});
test('terrain slow is removed from protected burst speed without removing ordinary slow effects',()=>{
 const {state,u}=fixture(zone(['slow'],75,150,90,100));
 const normal=stats(u).speed;
 prepareTerrainStep(state);
 assert.equal(stats(u).speed,normal*.5);
 assert.equal(unimpededTerrainSpeed(u,stats(u).speed),normal);
 u.effects.slowUntil=5;u.effects.slowStrength=.2;
 assert.equal(unimpededTerrainSpeed(u,stats(u).speed),normal*.8);
});
test('production Dash chooses a traversable gap using its actual utility action',()=>{
 const {state,u,e}=fixture(zone(['lethal'],125,150,15,100));
 u.chassis=makeChassis('rogue');u.type='rogue';u.chassis.mods.dash=1;
 u.x=90;e.x=260;u.cd=1;
 const st=stats(u),ctx=tacticalAssessment(state,u,e,st,[e]);
 assert.ok(utilityMove(state,u,e,st,STEP,[e],ctx));
 assert.equal(u.revisedMobilityKey,'dash');assert.ok(u.x>155);
 assert.ok(groundProtected(state,u));
});

test('Wake carrier ignores fire and Hazardous continuously without needing a patch',()=>{
 const {state,u,e}=fixture(zone(['damage'],75,150,150,100));
 u.chassis.passives.push('wake');
 const hp=u.hp;
 state.zones=[{x:u.x,y:u.y,radius:30,dps:8,owner:e.owner,source:e,until:5}];
 state.time=2;
 applyTerrainEffects(state,STEP,prepareTerrainStep(state));
 assert.equal(u.hp,hp);assert.equal(groundDanger(state,u),0);
 assert.ok(!environmentalAttacks(state,STEP).some(h=>h.target===u&&h.moduleDamage?.hazardous));
 assert.equal(forecastWalk(state,u,[{x:200,y:200}]).damage,0);
 state.arena.terrain=[zone(['lethal'],75,150,150,100)];
 applyTerrainEffects(state,STEP,prepareTerrainStep(state));assert.equal(u.hp,0);
});
test('walking forecast accounts for Wake expiry at arrival, not planning time',()=>{
 const {state,u}=fixture(zone(['damage'],75,150,150,100));
 const p={x:150,y:200};
 state.zones=[{x:120,y:200,radius:80,slow:true,owner:u.owner,source:u,until:10}];
 const live=forecastWalk(state,u,[p]);
 assert.equal(live.damage,0);assert.ok(live.protectedSeconds>0);
 state.zones[0].until=.1;
 assert.ok(forecastWalk(state,u,[p]).damage>0);
});
test('route planner considers Dash readiness and a legal staging point',()=>{
 const {state,u}=fixture(zone(['lethal'],125,20,15,480));
 u.chassis=makeChassis('rogue');u.type='rogue';u.chassis.mods.dash=1;
 const goal={x:210,y:200};
 const plan=planTerrainRoute(state,u,goal);
 assert.ok(plan?.steps.some(s=>s.kind==='dash'));
 u.mobilityCd.dash=state.time+10;
 assert.equal(planTerrainRoute(state,u,goal),null);
 u.mobilityCd.dash=state.time+.5;
 assert.ok(planTerrainRoute(state,u,goal)?.steps.some(s=>s.kind==='dash'));
});
test('goal-directed travel executes a planned Dash with real cooldown and terrain rules',()=>{
 const {state,u}=fixture(zone(['lethal'],125,20,15,480));
 u.chassis=makeChassis('rogue');u.type='rogue';u.chassis.mods.dash=1;
 const goal={x:210,y:200},hp=u.hp;
 for(let i=0;i<300&&u.x<208;i++){
  state.time+=STEP;state.tick++;u.stateTime=state.time;
  const origins=prepareTerrainStep(state);
  moveTowardGoal(state,u,goal,stats(u).speed,STEP);
  applyTerrainEffects(state,STEP,origins);
  assert.equal(u.hp,hp);
 }
 assert.ok(u.x>=208);assert.ok(u.mobilityCd.dash>0);
 assert.equal(u.revisedMobilityKey,'dash');
});

test('sight-only patches leave walk costs exact, including dynamic damage and mixed ground',()=>{
 const path=[{x:220,y:200},{x:275,y:222}];
 function walk(terrain){
  const {state,u}=fixture(...terrain);
  state.zones=[{x:210,y:200,owner:9,dps:12,radius:20,until:999}];
  return forecastWalk(state,u,path);
 }
 const fog=zone(['obscure'],80,100,300,300);
 const mixed=[zone(['slow']),zone(['damage'],135)];
 assert.deepEqual(walk([fog]),walk([]));
 assert.ok(walk([fog]).damage>0);
 assert.deepEqual(walk([fog,...mixed]),walk(mixed));
 assert.ok(walk(mixed).seconds>walk([]).seconds);
 assert.equal(walk([fog,zone(['lethal'])]).seconds,Infinity);
});
