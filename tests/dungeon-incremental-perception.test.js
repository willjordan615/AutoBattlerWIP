import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {createActionPerceptionIndex,createLivePerceptionIndex,createPerceptionIndex,perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';
import {markActionPosition} from '../src/engine/action-position-tracking.js?v=engine-360-r16';
import {equipNamedCard} from '../src/dungeon-draft.js';
const stateView=run=>JSON.stringify({tick:run.battle.tick,status:run.status,units:run.battle.units.map(u=>[u.id,u.x,u.y,u.hp,u.facing,u.focus,u.attack,u.cast,u.intent,u.moveDecision,u.effects,u.mobilityCd,u.reactionCd,u.owner,u.summonedBy]),progress:run.progress,events:run.battle.events,visual:run.battle.visualEvents,discovered:[...run.discovered],telemetry:run.battle.moduleTelemetry});
test('action index updates previous actor, marked cross-actor moves, and appended units; detects missed updates',()=>{
 const state=createCourse(8127,{worldPreset:'benchmark150'}).battle;
 state.actionPerceptionMode='verify';
 const index=createActionPerceptionIndex(state,createPerceptionIndex(state)),a=state.units[0],b=state.units[1],enemy=state.units[30];
 const exhaustive=createLivePerceptionIndex(state,createPerceptionIndex(state));
 const compare=u=>assert.deepEqual(perceivedOpponents(state,u,index.refresh(u)).map(e=>e.id),perceivedOpponents(state,u,exhaustive.refresh()).map(e=>e.id));
 try{
  compare(a);a.x+=250;enemy.x=b.x+25;enemy.y=b.y;markActionPosition(state,enemy);compare(b);
  const summoned={...enemy,id:10000,x:b.x+60,y:b.y};state.units.push(summoned);compare(a);
  summoned.x+=50;assert.throws(()=>index.refresh(b),/Untracked action position/);
 }finally{index.close();}
});
test('incremental action index and exhaustive refresh match every tick with verification enabled',()=>{
 for(const [seed,loadout] of [[8127,'utility'],[937,'drafted']]){
  const options={worldPreset:'benchmark150',loadout,utilities:true};
  const a=createCourse(seed,options),b=createCourse(seed,options);
  a.battle.actionPerceptionMode='verify';b.battle.actionPerceptionMode='exhaustive';
  for(let i=0;i<240&&a.status==='exploring';i++){stepCourse(a);stepCourse(b);assert.equal(stateView(a),stateView(b),'seed '+seed+' tick '+i);}
 }
});
test('incremental action index verifies live cross-actor utility and cast scenarios',()=>{
 const options={worldPreset:'benchmark150',loadout:'bare'};
 const a=createCourse(8127,options),b=createCourse(8127,options);
 for(const run of [a,b]){
  const units=run.battle.units,squad=units.slice(0,3).map(u=>u.chassis);
  equipNamedCard(squad,0,'repulsion');equipNamedCard(squad,1,'exchange');equipNamedCard(squad,2,'intercept');
  units[0].x=500;units[0].y=300;units[1].x=540;units[1].y=300;units[2].x=500;units[2].y=350;
  for(let i=3;i<8;i++){units[i].x=570+(i-3)*32;units[i].y=325;}
  for(const u of units.slice(0,3)){u.hp=u.maxHp;u.cd=0;}
 }
 a.battle.actionPerceptionMode='verify';b.battle.actionPerceptionMode='exhaustive';
 for(let i=0;i<120&&a.status==='exploring';i++){stepCourse(a);stepCourse(b);assert.equal(stateView(a),stateView(b),'utility tick '+i);}
});
