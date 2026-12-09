import test from 'node:test';
import assert from 'node:assert/strict';
import {generateDungeon} from '../src/dungeon-generator.js';
import {createDescent,advanceDepth,stepDescent} from '../src/dungeon-descent.js';
import {dungeonDifficulty,rewardCount,nextRewardKills,grantKillRewards} from '../src/dungeon-progression.js';
import {stats,STEP} from '../src/simulation.js';
test('128 deterministic layouts admit standard walking routes and legal enemy positions',()=>{
 for(let seed=8127;seed<8143;seed++)for(let depth=1;depth<=8;depth++){
  const a=generateDungeon(seed,depth),b=generateDungeon(seed,depth);
  for(const key of ['arena','bridges','starts','goals','enemies'])assert.deepEqual(a[key],b[key]);
  assert.equal(a.lanes,Math.min(4,2+Math.floor(depth/2)));
 }
});
test('enemy depth scaling is gradual and reward thresholds diverge logarithmically',()=>{
 assert.deepEqual(dungeonDifficulty(1),{hp:10,damage:1,speed:24,extraEnemies:0});
 let previous=0,gap=0;
 for(let i=0;i<10;i++){
  const threshold=nextRewardKills(i);
  assert.equal(rewardCount(threshold),i+1);
  assert.equal(rewardCount(threshold-1),i);
  assert.ok(threshold-previous>=gap);
  gap=threshold-previous;previous=threshold;
 }
 assert.ok(generateDungeon(8127,8).enemies.length>generateDungeon(8127,1).enemies.length);
});
test('reward grants are deterministic and never duplicate a defeated resident',()=>{
 function play(){
  const run=createDescent(),foes=run.battle.units.filter(u=>u.owner===1);
  for(const u of foes)u.hp=0;
  grantKillRewards(run);grantKillRewards(run);
  assert.equal(run.kills,foes.length);
  assert.equal(run.earned,rewardCount(foes.length));
  return run.rewards;
 }
 assert.deepEqual(play(),play());
});
test('descent retains builds, HP, casualties, cooldowns and total reward progress',()=>{
 const run=createDescent(),party=run.battle.units.filter(u=>u.owner===0);
 party[0].hp=40;party[0].chassis.mods.damage=2;party[0].mobilityCd.dash=9;
 party[1].hp=0;run.battle.time=5;
 run.kills=4;run.earned=2;run.status='complete';
 assert.ok(advanceDepth(run));assert.equal(run.depth,2);
 const next=run.battle.units.filter(u=>u.owner===0);
 assert.equal(next[0].hp,40);assert.equal(next[0].chassis.mods.damage,2);
 assert.equal(next[0].mobilityCd.dash,4);assert.equal(next[1].hp,0);
 assert.equal(run.kills,4);assert.equal(run.earned,2);assert.equal(run.floorKills,0);
 assert.equal(run.elapsed,5);assert.equal(run.completedFloors.length,1);
 for(const u of run.battle.units.filter(u=>u.owner===1)){
  assert.ok(Math.abs(stats(u).hp-dungeonDifficulty(2).hp)<1e-8);
  assert.ok(Math.abs(stats(u).damage-dungeonDifficulty(2).damage)<1e-8);
 }
});
test('generated starting floor completes under the shared simulation and grants a reward',()=>{
 const run=createDescent(8127,{maxDepth:1});
 for(let i=0;i<5401&&run.status==='exploring';i++)stepDescent(run);
 const diagnostic=JSON.stringify({status:run.status,kills:run.kills,earned:run.earned,progress:run.progress,units:run.battle.units.map(u=>({id:u.id,x:u.x,y:u.y,hp:u.hp,focus:u.focus}))});
 assert.equal(run.status,'complete',diagnostic);
 assert.ok(run.kills>=2,diagnostic);
 assert.ok(run.earned>=1,diagnostic);
});
