import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createActionMovementIndex,actionClearanceCandidates,actionEnemyCandidates,actionEnemyById} from '../src/engine/action-movement-index.js?v=engine-360-r16';
import {markActionPosition,trackActionPositions} from '../src/engine/action-position-tracking.js?v=engine-360-r16';
import {actorClearance,clearanceContext} from '../src/engine/navigation.js?v=engine-360-r16';
import {positionScoreContext,positionScore,encirclementContext,encirclementRisk,boundMovementScoreContexts} from '../src/engine/positioning.js?v=engine-360-r16';
import {makeChassis,stats} from '../src/engine/stats.js?v=engine-360-r16';
import {createCourse,stepCourse} from '../src/dungeon-course.js';

function fixture(){
 const types=['bruiser','rogue','ranged'];
 return {arena:{width:3400,height:3000,obstacles:[{x:550,y:540,w:40,h:90}]},time:2,tick:1,actionMovementIndex:'verify',
  units:Array.from({length:180},(_,id)=>{const type=types[id%3];return {id,owner:id%4,type,chassis:makeChassis(type),hp:100,maxHp:100,x:60+(id%15)*180,y:65+Math.floor(id/15)*180,intent:{x:(id%3-1)*.7,y:(id%5-2)*.3},stateTime:2,squadSize:3,focus:id%4+1};})};
}
function compare(state,frame,u){
 u.chassis.tactics={combatsense:1};
 const baseline=structuredClone(state),v=baseline.units.find(a=>a.id===u.id),st=stats(u),vs=stats(v);
 const enemies=state.units.filter(a=>a.hp>0&&a.owner!==u.owner),other=baseline.units.filter(a=>a.hp>0&&a.owner!==v.owner);
 frame.opponents(u,enemies);
 const target=enemies[0],reference=other[0],radius=85;
 const liveRisk=encirclementContext(state,u,enemies),fullRisk=encirclementContext(baseline,v,other);
 for(const p of [u,{x:u.x+7,y:u.y-3},{x:2000,y:2000},{x:-40,y:100}])assert.equal(encirclementRisk(liveRisk,p),encirclementRisk(fullRisk,p));
 const a=boundMovementScoreContexts(u,st,radius,positionScoreContext(state,u,enemies,{radius,st}),liveRisk);
 const b=boundMovementScoreContexts(v,vs,radius,positionScoreContext(baseline,v,other),fullRisk);
 const c=clearanceContext(state,u,{radius:85,seconds:.35}),d=clearanceContext(baseline,v,{radius:85,seconds:.35});
 for(const dx of [-85,-20,0,20,85])for(const dy of [-85,0,85]){
  const p={x:u.x+dx,y:u.y+dy};
  assert.equal(encirclementRisk(a.encirclement,p),encirclementRisk(b.encirclement,p));
  assert.equal(positionScore(state,u,target,p,st,enemies,a.encirclement,a.position),positionScore(baseline,v,reference,p,vs,other,b.encirclement,b.position));
  for(const seconds of [0,.8/30,.35,1,-.1]){
   assert.equal(actorClearance(state,u,p,seconds),actorClearance(baseline,v,p,seconds));
   assert.equal(c(p,seconds),d(p,seconds));
  }
 }
}
test('action movement index keeps ordered bounds live through displacement, morphology, speed, death and summon',()=>{
 const state=fixture(),frame=createActionMovementIndex(state);
 assert.ok(frame);
 try{
  const [u,v]=state.units;frame.actor(u);compare(state,frame,u);
  assert.ok(actionClearanceCandidates(state,u,u,60,.35).length<state.units.length);
  u.x=1300;u.y=1400;u.intent={x:1,y:0};u.hasteUntil=4;
  frame.actor(v);
  const shifted=state.units[160];shifted.x=v.x+24;shifted.y=v.y+3;shifted.spellMorphTier=1;shifted.spellMorphUntil=4;shifted.chassis.mods.speed=20;shifted.intent={x:-1,y:0};markActionPosition(state,shifted);
  state.units[12].hp=0;
  compare(state,frame,v);
  state.units.push({...structuredClone(state.units[3]),id:900,x:v.x-30,y:v.y+25});
  compare(state,frame,v);
 }finally{frame.close();}
 assert.equal(actionClearanceCandidates(state,state.units[1],state.units[1],100,0),null);
});
test('cross-actor action position listeners are independently scoped',()=>{
 const state={},seen=[],a={},b={};
 const closeA=trackActionPositions(state,x=>seen.push(['a',x])),closeB=trackActionPositions(state,x=>seen.push(['b',x]));
 markActionPosition(state,a);closeA();markActionPosition(state,b);closeB();markActionPosition(state,a);
 assert.deepEqual(seen,[['a',a],['b',a],['b',b]]);
});
test('live full-function FFA state is identical with index enabled or exhaustive',()=>{
 for(const benchmark of ['ffa-concentrated','ffa-distributed']){
  const opts={worldPreset:'benchmark100',benchmark,utilities:true,workload:'balanced'};
  const a=createCourse(8127,opts),b=createCourse(8127,opts);
  a.battle.actionMovementIndex='verify';b.battle.actionMovementIndex=false;
  const canonical=s=>createHash('sha256').update(JSON.stringify(s,(k,v)=>k==='actionMovementIndex'?undefined:v instanceof Map?[...v]:v instanceof Set?[...v]:v)).digest('hex');
  for(let i=0;i<5;i++){
   stepCourse(a);stepCourse(b);
   assert.equal(canonical(a.battle),canonical(b.battle),benchmark+' tick '+i);
  }
 }
});


test('canonical all-other registration retains exact membership even after roster growth',()=>{
 const state=fixture();for(let i=0;i<state.units.length;i++)state.units[i].owner=i;
 const [u,...enemies]=state.units,frame=createActionMovementIndex(state);frame.actor(u);
 try{
  frame.opponents(u,enemies,true);
  const fast=actionEnemyCandidates(state,u,enemies,u,200,0,'local');assert.ok(fast.length>0);
  frame.opponents(u,enemies,false);assert.deepEqual(actionEnemyCandidates(state,u,enemies,u,200,0,'local'),fast);
  frame.opponents(u,enemies,true);const summon={...structuredClone(enemies[0]),id:9999,owner:9999,x:u.x+10,y:u.y+10};state.units.push(summon);
  const grown=actionEnemyCandidates(state,u,enemies,u,200,0,'local');assert.deepEqual(grown,fast);assert.ok(!grown.includes(summon));
 }finally{frame.close();}
});

test('canonical enemy ID lookup is exact and rejects duplicate or noncanonical membership',()=>{
 const state=fixture();state.targetRankPruning='verify';state.units.forEach((a,i)=>a.owner=i);
 const [u,...enemies]=state.units,frame=createActionMovementIndex(state);frame.actor(u);
 try{
  frame.opponents(u,enemies,true);
  assert.equal(actionEnemyById(state,u,enemies,enemies[80].id),enemies[80]);
  assert.equal(actionEnemyById(state,u,enemies,u.id),null);
  assert.equal(actionEnemyById(state,u,enemies,9999),null);
  assert.equal(actionEnemyById(state,u,enemies.slice(),enemies[80].id),undefined);
  frame.opponents(u,enemies,false);assert.equal(actionEnemyById(state,u,enemies,enemies[80].id),undefined);
 }finally{frame.close();}
 state.units[1].id=state.units[2].id;const dup=createActionMovementIndex(state);dup.actor(u);dup.opponents(u,enemies,true);
 try{assert.equal(actionEnemyById(state,u,enemies,enemies[1].id),undefined);}finally{dup.close();}
});

import {deliberateManeuver} from '../src/engine/deliberate-maneuver.js?v=engine-360-r16';
test('maneuver forecast broad phase retains exact control decisions including target outside the neighborhood',()=>{
 const state=fixture();state.arena.bounds={right:3380,bottom:2980};state.targetRankPruning='verify';state.units.forEach((a,i)=>a.owner=i);
 const [u,target,...rest]=state.units;u.x=400;u.y=400;u.cd=1.1;u.chassis.tacticsProfile={hold:true,retreat:true};
 Object.assign(target,{x:450,y:400,cd:1.1,intent:{x:-1,y:0}});
 rest.forEach((e,i)=>{if(i<12)Object.assign(e,{x:450+(i%4)*10,y:370+(i%5)*13,intent:{x:-.8,y:0}});else Object.assign(e,{x:1000+(i%10)*70,y:1000+Math.floor(i/10)*60});});
 const frame=createActionMovementIndex(state),enemies=state.units.slice(1);frame.actor(u);frame.opponents(u,enemies,true);
 try{
  assert.ok(actionEnemyCandidates(state,u,enemies,u,50,0,'risk')?.length<enemies.length);
  for(const e of [target,enemies[3],enemies.at(-1)]){
   state.maneuverNeighborhood=true;const got=deliberateManeuver(state,u,e,stats(u),enemies);
   state.maneuverNeighborhood=false;assert.deepEqual(got,deliberateManeuver(state,u,e,stats(u),enemies));
  }
 }finally{frame.close();}
});
