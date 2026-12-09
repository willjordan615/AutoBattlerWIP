import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,makeChassis,stats,STEP,distance,tick} from '../src/simulation.js';
import {createMatch,assign,catalog,canEquip} from '../src/headless.js';
import {objectiveCompetence,utilityRechargeCopies,utilityRechargeSeconds,RECHARGE_UTILITIES} from '../src/engine/tactical-appraisal.js?v=engine-360-r16';
import {applyDraftCard,moduleCards} from '../src/dungeon-draft.js';
import {engagementRoute,routeReachTime,routeBurstPoints} from '../src/engine/engagement-route.js?v=engine-360-r16';
import {evaluateUtilityWindow,legalBalancedLanding} from '../src/engine/utility-timing.js?v=engine-360-r16';
import {utilityMove,tacticalAssessment,disengageDirection} from '../src/engine/utilities.js?v=engine-360-r16';
import {executeRouteDash} from '../src/engine/terrain-route.js?v=engine-360-r16';
import {physicalLineClear} from '../src/engine/navigation.js?v=engine-360-r16';
import {attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
function fixture(key='dash'){
 const squad=[makeChassis('rogue')];
 applyDraftCard(squad,0,moduleCards.find(c=>c.key===key));
 const b=spawn([{name:'A',hp:100,squad},{name:'B',hp:100,squad:[makeChassis('bruiser')]}]);
 b.arena={name:'Offset passage',navigationMode:'exact',obstacles:[{x:300,y:20,w:30,h:330}],terrain:[]};
 const [u,e]=b.units;
 Object.assign(u,{x:260,y:310,cd:0,focus:e.id});Object.assign(e,{x:385,y:310,cd:1,focus:u.id});
 b.moduleTelemetry={};return {b,u,e,st:stats(u)};
}
test('engagement route ends at an actual attack position around a wall',()=>{
 const {b,u,e,st}=fixture(),route=engagementRoute(b,u,e,st);
 assert.ok(route&&route.path.length>1,JSON.stringify(route));
 assert.ok(distance(route.point,e)<=st.range&&attackLine(route.point,e,b.arena,st));
 let a=u;for(const p of route.path){assert.ok(physicalLineClear(a,p,b.arena,st.radius+3,true));a=p;}
});
test('obstacle appraisal rejects a burst towards a dead side and values a real detour',()=>{
 const {b,u,e,st}=fixture(),route=engagementRoute(b,u,e,st);
 const wrong={x:275,y:270},around={x:272,y:357};
 assert.ok(distance(wrong,e)<distance(around,e));
 assert.ok(routeReachTime(b,u,around,e,st,route)<routeReachTime(b,u,wrong,e,st,route));
 const bad=evaluateUtilityWindow(b,u,e,st,[e],'dash',wrong,{mode:'balanced'});
 const good=evaluateUtilityWindow(b,u,e,st,[e],'dash',around,{mode:'balanced'});
 assert.equal(bad.accepted,false,JSON.stringify(bad));
 assert.ok(good.routed&&good.saved>.3&&good.accepted,JSON.stringify(good));
});
test('actual drafted Dash can accelerate a legal route when direct pursuit is blocked',()=>{
 const {b,u,e,st}=fixture();
 const candidates=routeBurstPoints(b,u,e,st,st.speed*.4*1.3*1.35);
 assert.ok(candidates.length>0);
 const before=engagementRoute(b,u,e,st).cost;
 assert.ok(utilityMove(b,u,e,st,STEP,[e],tacticalAssessment(b,u,e,st,[e])));
 assert.ok(b.moduleTelemetry[u.id].dash.obstacleRouteActivations>0);
 assert.ok(engagementRoute(b,u,e,st).cost<before);
 assert.ok(u.mobilityCd.dash>b.time);
});
test('no route burst or ordinary path crosses a completely closed wall',()=>{
 const {b,u,e,st}=fixture();b.arena.obstacles=[{x:300,y:20,w:30,h:480}];
 assert.equal(engagementRoute(b,u,e,st),null);
 assert.deepEqual(routeBurstPoints(b,u,e,st,65),[]);
 assert.equal(legalBalancedLanding(b,u,{x:345,y:310},'dash'),false);
});
test('blocked Disengage chooses another legal direction rather than ending the commitment',()=>{
 const {b,u,e,st}=fixture('disengage');u.x=285;u.y=310;e.x=240;e.y=310;
 u.disengageUntil=1;u.disengagePlan={x:1,y:0};
 const dir=disengageDirection(b,u,[e]),p={x:u.x+dir.x*st.speed*STEP,y:u.y+dir.y*st.speed*STEP};
 assert.ok(Math.hypot(dir.x,dir.y)>.5,JSON.stringify(dir));
 assert.ok(physicalLineClear(u,p,b.arena,st.radius+3,true));assert.equal(u.disengageUntil,1);
});

test('Pathfinder is draftable, expands legal options and does not change base stats',()=>{
 const {b,u,e,st}=fixture(),base=routeBurstPoints(b,u,e,st,65);
 const m=createMatch(['rogue'],1);m.players[0].squad=[u.chassis];
 m.draft={pool:[{kind:'target',key:'pathfinder',name:'Tactics: Pathfinder',uid:'p'}],order:[0],turn:0,picks:[]};
 assign(m,0,'p');u.utilityEngagementRoute=null;
 assert.equal(objectiveCompetence(u).routePlanning,1);
 assert.deepEqual(stats(u),st);
 assert.ok(catalog.some(c=>c.key==='pathfinder'));
 assert.equal(canEquip(u.chassis,catalog.find(c=>c.key==='pathfinder')),false);
 assert.equal(utilityRechargeCopies(u,'dash'),2);
 assert.deepEqual(u.chassis.passives,['dash']);
 assert.ok(routeBurstPoints(b,u,e,st,65).length>base.length);
});

test('Pathfinder adds one recharge tier to each equipped active utility, never a missing ability',()=>{
 const u={chassis:makeChassis('rogue')};
 const pathfinder=catalog.find(c=>c.key==='pathfinder');
 applyDraftCard([u.chassis],0,pathfinder);
 for(const key of RECHARGE_UTILITIES){
  assert.equal(utilityRechargeCopies(u,key),0);
  applyDraftCard([u.chassis],0,moduleCards.find(c=>c.key===key),0);
  assert.equal(utilityRechargeCopies(u,key),2);
  assert.equal(utilityRechargeSeconds(6,u,key),3);
  applyDraftCard([u.chassis],0,moduleCards.find(c=>c.key===key),0);
  assert.equal(utilityRechargeCopies(u,key),3);
  assert.equal(utilityRechargeSeconds(6,u,key),2);
 }
 assert.ok(u.chassis.passives.length<=2);
 assert.equal(u.chassis.mods.coordinated,0);
});
test('real obstacle-route Dash uses the shorter Pathfinder recharge',()=>{
 const {b,u,e,st}=fixture();
 applyDraftCard([u.chassis],0,catalog.find(c=>c.key==='pathfinder'));
 assert.ok(utilityMove(b,u,e,st,STEP,[e],tacticalAssessment(b,u,e,st,[e])));
 assert.ok(b.moduleTelemetry[u.id].dash.activations>0);
 assert.equal(u.mobilityCd.dash-b.time,utilityRechargeSeconds(5,u,'dash'));
});

test('shared terrain traversal applies the same Pathfinder recharge, without granting a missing Dash',()=>{
 const {b,u}=fixture();
 b.arena={obstacles:[],terrain:[{x:280,y:240,w:18,h:40,tags:['damage'],properties:{damagePerSecond:20}}],navigationMode:'exact'};
 applyDraftCard([u.chassis],0,catalog.find(c=>c.key==='pathfinder'));
 const step={kind:'dash',from:{x:u.x,y:u.y},point:{x:310,y:310}};
 // The traversal executor is shared by exploration and combat.
 assert.ok(executeRouteDash(b,u,step));
 assert.equal(u.mobilityCd.dash-b.time,utilityRechargeSeconds(5,u,'dash'));
 assert.equal(u.chassis.mods.dash,1);
 const missing=fixture('backstep');
 applyDraftCard([missing.u.chassis],0,catalog.find(c=>c.key==='pathfinder'));
 assert.equal(executeRouteDash(missing.b,missing.u,step),false);
});
