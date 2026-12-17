import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpatialGrid} from '../src/engine/spatial-grid.js?v=engine-360-r16';
import {createPerceptionIndex,createActionPerceptionIndex,perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';
import {recordTickDiagnostics} from '../src/engine/tick-diagnostics.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {distance,attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {createCourse} from '../src/dungeon-course.js';
test('cached spatial envelopes retain exact membership after moves and ordered queries remain independent',()=>{
 const points=Array.from({length:100},(_,i)=>({x:i*24,y:i%9*53}));
 const grid=createSpatialGrid(points,96),p={x:400,y:150};
 const sorted=a=>[...a].sort((a,b)=>a-b);
 const first=grid.candidates(p,130);
 assert.deepEqual(sorted(first),grid.query(p,130));
 assert.equal(first,grid.candidates(p,130));
 points[99].x=p.x;points[99].y=p.y;grid.update(99,points[99]);
 const second=grid.candidates(p,130);assert.notEqual(second,first);
 assert.deepEqual(sorted(second),grid.query(p,130));assert.ok(second.includes(99));
 const ordered=grid.query(p,130);ordered.length=0;
 assert.deepEqual(sorted(second),grid.query(p,130));
 assert.deepEqual(sorted(grid.candidates(p,Infinity)),grid.query(p,Infinity));
});
test('phase-local rare opponents agree with exhaustive perception for every actor, including one-hop ally reports',()=>{
 const b=createCourse(8127,{worldPreset:'benchmark150'}).battle;
 b.exploration.awarenessDistance=200;
 const party=b.units.slice(0,3),foes=b.units.slice(3);
 // Clear diagnostic geometry; establish an ally report that is beyond direct awareness.
 b.arena={...b.arena,terrain:[],obstacles:[]};
 party[0].x=500;party[0].y=500;party[0].awarenessDistance=100;
 party[1].x=850;party[1].y=500;party[2].x=850;party[2].y=700;
 foes[0].x=750;foes[0].y=500;foes[0].awarenessDistance=120;
 foes[1].x=620;foes[1].y=500;foes[1].awarenessDistance=110;
 const check=index=>{for(const u of b.units)assert.deepEqual(perceivedOpponents(b,u,index).map(e=>e.id),perceivedOpponents(b,u).map(e=>e.id),'actor '+u.id);};
 for(const teamwork of [true,false]){b.terrainTeamwork=teamwork;check(createPerceptionIndex(b,{phaseLocal:true}));}
 b.terrainTeamwork=true;
 b.actionPerceptionMode='verify';
 const live=createActionPerceptionIndex(b,createPerceptionIndex(b,{phaseLocal:true}));
 try{live.refresh(party[0]);party[0].x=foes[20].x;party[0].y=foes[20].y;check(live.refresh(foes[0]));}finally{live.close();}
});
test('diagnostics retain exhaustive opportunity and holding counts in spread populations',()=>{
 const b=createCourse(8127,{worldPreset:'benchmark150'}).battle;
 b.arena={...b.arena,terrain:[],obstacles:[]};
 b.units[3].x=b.units[0].x+10;b.units[3].y=b.units[0].y;
 for(const [i,u] of b.units.entries()){u.holdingPosition=i%3===0;u.attack=null;if(i%13===0&&i>3)u.hp=0;}
 const active=b.units.filter(u=>u.hp>0&&b.units.some(e=>e.hp>0&&e.owner!==u.owner));
 const holding=active.filter(u=>u.holdingPosition);
 const has=u=>b.units.some(e=>e.hp>0&&e.owner!==u.owner&&attackLine(u,e,b.arena,stats(u))&&distance(u,e)<=stats(u).range);
 const expected=holding.filter(has).length;
 recordTickDiagnostics(b,[]);
 assert.equal(b.diagnostics.tactical.holdingUnitFrames,holding.length);
 assert.equal(b.diagnostics.tactical.holdWithAttackAccess,expected);
 assert.equal(b.diagnostics.tactical.holdAwaitingApproach,holding.length-expected);
 assert.equal(b.diagnostics.tactical.productiveCombatFrames,Number(active.some(has)));
});
