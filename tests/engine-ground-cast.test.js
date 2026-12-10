import test from 'node:test';
import assert from 'node:assert/strict';
import {stats,STEP,tick,advanceProjectiles,ARENAS} from '../src/simulation.js';
import {projectileFixture} from './simulation-fixtures.js';
import {groundCastProposal} from '../src/engine/ground-cast.js?v=engine-360-r16';
import {startGroundAttack,advanceAttack} from '../src/engine/combat.js?v=engine-360-r16';
import {groundDanger} from '../src/engine/terrain-mobility.js?v=engine-360-r16';
import {hazardPosition} from '../src/engine/terrain-decisions.js?v=engine-360-r16';
function fixture(){
 const b=projectileFixture(ARENAS[0]);b.hazardousGroundCast=true;b.arena={name:'Ability placement',obstacles:[],terrain:[],navigationMode:'exact'};
 const [u,e]=b.units;Object.assign(u,{x:100,y:200,cd:0});Object.assign(e,{x:275,y:200,cd:1});u.chassis.mods.hazardous=1;
 return {b,u,e};
}
test('ground cast can extend ordinary Hazardous coverage without changing attack range',()=>{
 const {b,u,e}=fixture(),st=stats(u),p=groundCastProposal(b,u,st,[e]);
 assert.ok(p);assert.ok(Math.hypot(p.castPoint.x-u.x,p.castPoint.y-u.y)<=st.range);
 assert.equal(groundCastProposal(b,u,st,[e]).kind,'ground-cast');
 b.hazardousGroundCast=false;assert.equal(groundCastProposal(b,u,st,[e]),null);
});
test('ground cast competes with direct attack and does not target immune opponents',()=>{
 const {b,u,e}=fixture(),st=stats(u);
 e.chassis.passives.push('wake');assert.equal(groundCastProposal(b,u,st,[e]),null);
 e.chassis.passives=[];e.x=200;assert.equal(groundCastProposal(b,u,st,[e]),null);
});
test('location activation requires normal projectile travel and creates ordinary terrain',()=>{
 const {b,u,e}=fixture(),st=stats(u),p=groundCastProposal(b,u,st,[e]).castPoint;
 assert.ok(startGroundAttack(b,u,p,st));assert.equal(b.zones.length,0);
 advanceAttack(b,u,e,st,1,[]);assert.equal(b.zones.length,0);assert.ok(u.cd>0);
 const hits=advanceProjectiles(b,1);
 assert.equal(hits.length,0);assert.equal(b.zones.length,1);
 assert.ok(groundDanger(b,e,e,1)>0);assert.ok(hazardPosition(b,e,u,stats(e),[u]));
 e.chassis.passives.push('wake');assert.equal(groundDanger(b,e,e,1),0);
});
test('ground cast cannot deposit a patch through an obstacle',()=>{
 const {b,u,e}=fixture(),st=stats(u),p=groundCastProposal(b,u,st,[e]).castPoint;
 assert.ok(startGroundAttack(b,u,p,st));advanceAttack(b,u,e,st,1,[]);
 b.arena.obstacles=[{x:170,y:170,w:20,h:60}];advanceProjectiles(b,1);
 assert.equal(b.zones.length,0);
});
test('shared loop selects and executes eligible ground cast',()=>{
 const {b,u,e}=fixture();
 tick(b,STEP);assert.ok(u.attack?.groundPoint||u.objectivePlan?.kind==='ground-cast',JSON.stringify(u.objectivePlan));
});

test('Hazardous ground casting is enabled in the shared production policy',()=>{
 const {b,u,e}=fixture();delete b.hazardousGroundCast;
 assert.ok(groundCastProposal(b,u,stats(u),[e]));
 tick(b,STEP);assert.ok(u.attack?.groundPoint||u.objectivePlan?.kind==='ground-cast');
});
