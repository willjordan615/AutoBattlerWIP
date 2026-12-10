import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENA_TIPS,TIP_WINDOW_MS,rotatingArenaTips} from '../server/arena-tips.js';
import {benchmarkTips} from '../server/draft-insights.js';
test('arena advice is concise, unique, and covers useful interactions',()=>{
 assert.ok(ARENA_TIPS.length>=60);
 assert.equal(new Set(ARENA_TIPS).size,ARENA_TIPS.length);
 for(const tip of ARENA_TIPS)assert.ok(tip.length>0&&tip.length<=280);
 assert.ok(ARENA_TIPS.some(t=>/Wake counters flaming terrain/.test(t)));
 assert.ok(ARENA_TIPS.some(t=>/Pathfinder.*recharges/.test(t)));
});
test('rotation is stable within a window and exposes the full library over successive windows',()=>{
 const research=benchmarkTips(),live=['Live trend 1','Live trend 2','Live trend 3','Live trend 4'];
 const seen=new Set();
 for(let i=0;i<Math.ceil(ARENA_TIPS.length/14)+1;i++){
  const time=i*TIP_WINDOW_MS,a=rotatingArenaTips(time,research,live);
  assert.deepEqual(a,rotatingArenaTips(time+TIP_WINDOW_MS-1,research,live));
  assert.equal(a.length,20);
  assert.equal(new Set(a).size,a.length);
  assert.equal(a.filter(t=>ARENA_TIPS.includes(t)).length,14);
  for(const t of a)seen.add(t);
 }
 for(const t of [...ARENA_TIPS,...research,...live])assert.ok(seen.has(t),t);
});
test('quiet feeds include useful tips without live data or research',()=>{
 assert.equal(rotatingArenaTips(0).length,14);
 assert.ok(rotatingArenaTips(0,benchmarkTips()).length<=20);
});
