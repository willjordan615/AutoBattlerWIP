import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,makeChassis,ARENAS,stats,STEP,tick} from '../src/simulation.js';
import {selectObjective} from '../src/engine/objectives.js?v=engine-360-r16';
import {groundDanger} from '../src/engine/terrain-mobility.js?v=engine-360-r16';
import {forecastWalk} from '../src/engine/terrain-route.js?v=engine-360-r16';
import {tradeThroughPatch} from '../src/engine/ground-commitment.js?v=engine-360-r16';

function setup(x=330){
 const b=spawn(['bruiser','ranged'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],8127);
 b.arena={obstacles:[],terrain:[]};
 const [u,e]=b.units;
 Object.assign(u,{x:200,y:220,move:{x:1,y:0}});
 Object.assign(e,{x,y:220,cd:.3,focus:u.id});e.chassis.mods.hazardous=1;
 const st=stats(u),plan=()=>selectObjective(b,u,e,st,[e]);
 const patch=(extra={})=>b.zones.push({x:200,y:220,radius:21,owner:e.owner,source:e,dps:2,until:2.5,...extra});
 return {b,u,e,plan,patch,st};
}
test('a fresh nonlethal patch does not turn a moving pursuer away from a safe attack position',()=>{
 const {b,u,plan,patch}=setup();
 const approach=plan();assert.equal(approach.kind,'engage');
 patch({spellKey:'quake',dps:4});b.time+=STEP;
 assert.equal(plan(),approach);
 u.x+=15;b.time+=.31;assert.equal(plan(),approach);
 u.x+=4;b.time+=STEP;patch({x:272});assert.notEqual(plan(),approach);
});
test('lethal exposure, blocked paths and loss of progress invalidate transit',()=>{
 for(const mode of ['lethal','blocked','stalled']){
  const {b,u,plan,patch}=setup();const old=plan();
  patch({dps:8});b.time+=STEP;assert.equal(plan(),old);
  if(mode==='lethal')u.hp=3;
  if(mode==='blocked')b.arena.obstacles=[{x:245,y:180,w:10,h:80}];
  b.time+=mode==='stalled'?.24:STEP;
  assert.notEqual(plan(),old,mode);
 }
});
test('a safe exit persists past the refresh interval until arrival or new damage at its destination',()=>{
 const {b,u,patch,plan}=setup(244);patch({spellKey:'quake',dps:4});
 const exit=plan();assert.equal(exit.kind,'hazard-position');
 b.time+=.16;assert.equal(plan(),exit);
 b.time+=.18;assert.equal(plan(),exit);
 b.time+=STEP;patch({...exit.point});assert.notEqual(plan(),exit);
});
test('a renewable patch permits a productive attack, without ignoring overlapping lethal damage or Quake',()=>{
 const {b,u,e,plan,patch,st}=setup(244);
 patch();u.cd=.6;assert.equal(tradeThroughPatch(b,u,e,st),false);
 u.cd=0;assert.ok(tradeThroughPatch(b,u,e,st));assert.equal(plan().kind,'engage');
 e.focus=null;assert.equal(tradeThroughPatch(b,u,e,st),false);e.focus=u.id;
 e.cd=4;assert.equal(tradeThroughPatch(b,u,e,st),false);e.cd=.3;
 patch();u.hp=9;assert.equal(tradeThroughPatch(b,u,e,st),false);
 u.hp=u.maxHp;patch({spellKey:'quake'});assert.equal(tradeThroughPatch(b,u,e,st),false);
});
test('the real attack clock starts while trading on a renewable patch',()=>{
 const {b,u,patch}=setup(244);patch();u.cd=0;
 tick(b,STEP);assert.equal(u.attack?.phase,'windup');assert.ok(u.hp<u.maxHp);
});
test('patch culling preserves exact walk and point damage at boundaries, expiry and Wake',()=>{
 const {b,u,patch}=setup();patch();patch({until:.18});patch({x:600});patch({x:650});patch({owner:u.owner});
 const path=[{x:290,y:220}];
 const full=forecastWalk(b,u,path);
 assert.equal(groundDanger(b,u,u,1),4);
 b.zones=b.zones.slice(0,2);assert.deepEqual(forecastWalk(b,u,path),full);
 u.chassis.passives.push('wake');assert.equal(groundDanger(b,u,u,1),0);assert.equal(forecastWalk(b,u,path).damage,0);
});
test('an unopposed traveler crosses survivable damage but changes course when the trip turns fatal',()=>{
 const {b,u,st,patch}=setup();const goal={x:360,y:220};
 u.x=227;patch({x:220,dps:12,spellKey:'quake'});
 const travel=()=>selectObjective(b,u,null,st,[],goal);
 assert.equal(travel().kind,'travel');
 u.hp=5;b.time+=STEP;
 // A nearer lateral exit can still be reached even when the long crossing cannot.
 b.zones[0].x=245;b.zones[0].radius=16;
 assert.equal(travel().kind,'hazard-position');
});
