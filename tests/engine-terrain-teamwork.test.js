import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,tick,STEP,distance} from '../src/simulation.js';
import {hazardPosition,wakeTeamProposal,rallyTravelProposal} from '../src/engine/terrain-decisions.js?v=engine-360-r16';
import {selectObjective} from '../src/engine/objectives.js?v=engine-360-r16';
import {perceivedOpponents,exploreWithoutTarget} from '../src/engine/exploration.js?v=engine-360-r16';
import {groundDanger,wakeSafe} from '../src/engine/terrain-mobility.js?v=engine-360-r16';
const damage=(x,y,w,h)=>({x,y,w,h,tags:['damage'],properties:{damagePerSecond:20}});
function fixture(team=['rogue','bruiser'],foes=['bruiser']){
 const b=spawn([{name:'A',hp:100,squad:team.map(makeChassis)},{name:'B',hp:100,squad:foes.map(makeChassis)}],ARENAS[0],9182);
 b.arena={obstacles:[],terrain:[],navigationMode:'exact'};b.objectivePolicy='unified-v2';b.moduleTelemetry={};
 return b;
}
test('an uncommitted fighter chooses to exit harmful ground before starting another attack',()=>{
 const b=fixture(['bruiser']),[u,e]=b.units;b.arena.terrain=[damage(200,200,85,120)];
 Object.assign(u,{x:207,y:260,cd:0});Object.assign(e,{x:252,y:260,cd:2});
 const p=hazardPosition(b,u,e,stats(u),[e]);
 assert.ok(p&&groundDanger(b,u,p.point,1)===0,JSON.stringify(p));
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'hazard-position');
 const x=u.x;tick(b,STEP);
 assert.equal(u.attack,null);
 assert.ok(u.x<x,JSON.stringify({x:u.x,plan:u.objectivePlan}));
 for(let i=0;i<30;i++)tick(b,STEP);
 assert.equal(groundDanger(b,u,u,1),0);
});
test('ranged fighter selects a safe attack location against a rival in a damaging area',()=>{
 const b=fixture(['ranged']),[u,e]=b.units;b.arena.terrain=[damage(220,170,180,180)];
 Object.assign(u,{x:100,y:260,cd:1});Object.assign(e,{x:345,y:260,cd:1});
 const p=hazardPosition(b,u,e,stats(u),[e]);
 assert.ok(p,JSON.stringify(p));assert.ok(distance(p.point,e)<=stats(u).range);
 assert.equal(groundDanger(b,u,p.point,1),0);
});
test('Wake carrier does not abandon a useful safe attack merely because ground is damaging',()=>{
 const b=fixture(['bruiser']),[u,e]=b.units;b.arena.terrain=[damage(200,200,85,120)];
 Object.assign(u,{x:207,y:260,cd:0});Object.assign(e,{x:252,y:260,cd:2});
 u.chassis.passives.push('wake');
 assert.equal(hazardPosition(b,u,e,stats(u),[e]),null);
});
test('local sight reports enable assistance without knowledge through walls or distant allies',()=>{
 const b=fixture(),[u,a,e]=b.units;
 b.exploration={partyOwner:0,awarenessDistance:100,goals:{}};
 Object.assign(u,{x:120,y:260});Object.assign(a,{x:230,y:260});Object.assign(e,{x:315,y:260});
 assert.ok(perceivedOpponents(b,u).includes(e));
 b.arena.obstacles=[{x:275,y:200,w:10,h:120}];
 assert.ok(!perceivedOpponents(b,u).includes(e));
 b.arena.obstacles=[];a.x=290;
 assert.ok(!perceivedOpponents(b,u).includes(e));
});
test('a faster traveler waits for a nearby Wake carrier and follows its real trail',()=>{
 const b=fixture(),[u,a,e]=b.units;e.hp=0;b.arena.terrain=[damage(205,20,85,480)];
 const goal={x:460,y:260};
 b.exploration={partyOwner:0,awarenessDistance:200,goals:{[u.id]:goal,[a.id]:{x:460,y:300}}};
 Object.assign(u,{x:196,y:260});Object.assign(a,{x:150,y:260});a.chassis.passives.push('wake');
 a.navigation={travelGoal:b.exploration.goals[a.id],path:[goal]};
 const p=wakeTeamProposal(b,u,stats(u),[],goal);
 assert.equal(p?.kind,'wake-wait',JSON.stringify(p));
 const x=u.x;exploreWithoutTarget(b,u,stats(u),STEP);
 assert.equal(u.objectivePlan.kind,'wake-wait');assert.equal(u.x,x);
 a.x=252;b.time+=.2;b.zones=[{x:218,y:260,owner:0,source:a,radius:20,dps:0,slow:true,until:b.time+1.2}];
 const q=wakeTeamProposal(b,u,stats(u),[],goal);
 assert.equal(q?.kind,'wake-follow',JSON.stringify(q));assert.ok(wakeSafe(b,u,q.point));
 exploreWithoutTarget(b,u,stats(u),STEP);
 assert.equal(u.objectivePlan.kind,'wake-follow');assert.ok(u.x>x);
 b.time+=2;assert.notEqual(wakeTeamProposal(b,u,stats(u),[],goal)?.kind,'wake-follow');
});
test('rally wait is bounded and does not stall a lone or already-arrived fighter',()=>{
 const b=fixture(),[u,a,e]=b.units;e.hp=0;
 Object.assign(u,{x:240,y:260});Object.assign(a,{x:120,y:260});
 const goal={x:550,y:260},ag={x:550,y:300};
 a.navigation={travelGoal:ag,path:[ag]};
 assert.equal(rallyTravelProposal(b,u,stats(u),[],goal)?.kind,'rally-wait');
 u.objectivePlan={kind:'rally-wait',started:0};b.time=1;
 assert.equal(rallyTravelProposal(b,u,stats(u),[],goal),null);
 a.hp=0;assert.equal(rallyTravelProposal(b,u,stats(u),[],goal),null);
});
