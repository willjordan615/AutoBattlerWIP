import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
import {ARENAS} from '../src/engine/config.js?v=engine-360-r16';
import {createSharedMovementFrame,createSharedMovementReader} from '../scripts/movement-score-shared-frame.js';
import {scoreSweep,scoreBatch,CANDIDATES,SCORE_STRIDE} from '../scripts/movement-score-kernel.js';

test('shared movement fields preserve exact production scoring and split candidate ordering',()=>{
 for(const count of [12,60])for(const arena of ARENAS){
  const state=makeScalingState(count,71);state.arena=arena;
  for(const [i,u] of state.units.entries()){
   u.focus=state.units[(i+5)%count].id;
   u.intent={x:Math.cos(i),y:Math.sin(i)};u.stateTime=1;
   if(i%4===0){u.chassis.mods.knockback=1;u.hasteUntil=2;}
   if(i%5===0){u.hp*=.6;u.effects.slowUntil=3;u.effects.slowStrength=.3;}
  }
  state.time=1;
  const frame=createSharedMovementFrame(state),read=createSharedMovementReader(frame.buffer,frame.metadata);
  const expected=new Float64Array(count*CANDIDATES*SCORE_STRIDE),actual=new Float64Array(expected.length);
  for(let sample=0;sample<2;sample++){
   const decoded=read(structuredClone(frame.write(state)));
   scoreBatch(state,expected);
   for(let i=0;i<count;i++){
    scoreSweep(decoded,i,actual,0,8);
    scoreSweep(decoded,i,actual,8,CANDIDATES);
   }
   assert.deepEqual(actual,expected);
   state.units[1].x+=4;state.units[2].hp=0;state.units[3].stasisUntil=5;
   state.units[4].owner=2;state.units[5].spellMorphTier=1;
   state.time+=.1;
  }
  state.units[0].chassis.mods.damage++;
  assert.throws(()=>frame.write(state),/metadata changed/);
 }
});
