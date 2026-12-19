import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createCourse,stepCourse} from '../src/dungeon-course.js';

const hash=s=>createHash('sha256').update(JSON.stringify(s,(k,v)=>k==='targetRankPruning'?undefined:v instanceof Set?[...v]:v instanceof Map?[...v]:v)).digest('hex');
test('live intent and action rank bounds match exhaustive full combat state',()=>{
 for(const benchmark of ['ffa-concentrated','ffa-distributed']){
  const opts={worldPreset:'benchmark100',benchmark,utilities:true,workload:'balanced'};
  const a=createCourse(8128,opts),b=createCourse(8128,opts);
  a.battle.actionMovementIndex=b.battle.actionMovementIndex='verify';
  a.battle.targetRankPruning='verify';b.battle.targetRankPruning=false;
  for(let i=0;i<8;i++){stepCourse(a);stepCourse(b);assert.equal(hash(a.battle),hash(b.battle),benchmark+' tick '+i);}
 }
});
