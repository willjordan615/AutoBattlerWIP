import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedResultScene} from '../src/browser/results-view.js';
test('the final court is shown only for the exact completed round',()=>{
 const result={round:2,time:12.5};
 const battle={round:2,time:12.5,arena:{name:'Twin Pillars'},units:[{id:1,hp:9}]};
 assert.equal(confirmedResultScene(battle,result).confirmed,true);
 assert.equal(confirmedResultScene(battle,result).battle,battle);
 for(const incomplete of [null,{...battle,round:1},{...battle,time:12}]){
  const scene=confirmedResultScene(incomplete,result);
  assert.equal(scene.confirmed,false);
  assert.deepEqual(scene.battle.units,[]);
  assert.deepEqual(scene.battle.projectiles,[]);
  assert.equal(scene.battle.arena.name,'Twin Pillars');
 }
});
