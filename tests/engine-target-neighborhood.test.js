import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {createActionMovementIndex} from '../src/engine/action-movement-index.js?v=engine-360-r16';
import {localTargetEnemies} from '../src/engine/target-neighborhood.js?v=engine-360-r16';
import {engagementWatchPressure} from '../src/engine/target-geometry.js?v=engine-360-r16';
import {exposedAt} from '../src/engine/targeting.js?v=engine-360-r16';
import {attackOpportunityTarget} from '../src/engine/combat-judgment.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {distance} from '../src/engine/geometry.js?v=engine-360-r16';
import {markActionPosition} from '../src/engine/action-position-tracking.js?v=engine-360-r16';

const hash=s=>createHash('sha256').update(JSON.stringify(s,(k,v)=>k==='targetNeighborhood'?undefined:v instanceof Set?[...v]:v instanceof Map?[...v]:v)).digest('hex');
test('registered local target scope retains reach, visibility constraints, ordered subset and live stat changes',()=>{
 const state=createCourse(8127,{worldPreset:'benchmark300',benchmark:'ffa-distributed',utilities:true,workload:'balanced'}).battle;
 state.actionMovementIndex='verify';
 const [u,...rest]=state.units,perceived=rest.filter((a,i)=>i%3!==1);
 const frame=createActionMovementIndex(state);assert.ok(frame);
 try{
  frame.actor(u);frame.opponents(u,perceived);
  const local=localTargetEnemies(state,u,perceived,stats(u).range);
  assert.ok(local.length<perceived.length);assert.deepEqual(local,perceived.filter(a=>local.includes(a)));
  assert.ok(perceived.filter(a=>distance(u,a)<=stats(u).range).every(a=>local.includes(a)));
  assert.equal(localTargetEnemies(state,u,perceived.slice(),70).length,perceived.length);
  const candidate=perceived.at(-1);candidate.x=u.x+25;candidate.y=u.y;candidate.chassis.mods.range+=30;markActionPosition(state,candidate);
  assert.ok(localTargetEnemies(state,u,perceived,0,'threat').includes(candidate));
  const a=[exposedAt(state,u,u,perceived),engagementWatchPressure(state,u,perceived),attackOpportunityTarget(state,u,candidate,perceived,'action')];
  state.targetNeighborhood=false;
  const b=[exposedAt(state,u,u,perceived),engagementWatchPressure(state,u,perceived),attackOpportunityTarget(state,u,candidate,perceived,'action')];
  assert.deepEqual(a,b);
 }finally{frame.close();}
});
test('indexed local windows preserve full FFA and perceived-team state hashes',()=>{
 for(const benchmark of ['ffa-concentrated','ffa-distributed','distributed']){
  const opts={worldPreset:'benchmark100',benchmark,utilities:true,workload:'balanced'};
  const a=createCourse(8128,opts),b=createCourse(8128,opts);a.battle.actionMovementIndex=b.battle.actionMovementIndex='verify';b.battle.targetNeighborhood=false;
  for(let i=0;i<5;i++){stepCourse(a);stepCourse(b);assert.equal(hash(a.battle),hash(b.battle),benchmark+' tick '+i);}
 }
});
