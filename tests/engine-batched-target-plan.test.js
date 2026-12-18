import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {stats} from '../src/engine/stats.js';
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch,STRIDE,OUTPUT_STRIDE} from '../src/engine/batched-target-plan.js';
import {shortlistTargets,workloadPolicy} from '../src/engine/workload-policy.js';
import {createDungeonTargetPlanner} from '../src/browser/dungeon-target-planner.js';
import {createDungeonLabControls,plannerMetricsText} from '../src/browser/dungeon-lab-controls.js';
const options={worldPreset:'benchmark36',benchmark:'ffa-concentrated',utilities:true};
const create=(opts={})=>createCourse(8127,{...options,...opts});
const view=r=>r.battle.units.map(u=>[u.id,u.owner,u.x,u.y,u.hp,u.focus,u.attack,u.cast,u.intent,u.effects]);
const context=u=>({st:stats(u),allies:[],allyIds:new Set(),allyFocus:new Set(),statsFor:stats,standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0})});

test('fixed integer ties use original ordinal and exclude self/dead/stasis',()=>{
 const n=12,data=new Int32Array(n*STRIDE);
 for(let i=0;i<n;i++){data[i*STRIDE+2]=1;data[i*STRIDE+3]=-1;data[i*STRIDE+8]=100;}
 data[STRIDE+2]=0;data[5*STRIDE+2]=0;
 const out=cpuTargetBatch({n,data});
 assert.deepEqual([...out.slice(0,OUTPUT_STRIDE)],[2,3,4,6,7,8,9,10]);
 assert.deepEqual([...out.slice(OUTPUT_STRIDE,2*OUTPUT_STRIDE)],Array(OUTPUT_STRIDE).fill(-1));
});
test('only bounded balanced singleton FFA snapshots are supported',()=>{
 assert.equal(packTargetFrame(create({benchmark:'distributed'}).battle),null);
 assert.equal(packTargetFrame(create({workload:'denseFast'}).battle),null);
 const b=create().battle;
 b.units[1].owner=b.units[0].owner;assert.equal(packTargetFrame(b),null);
 b.units[1].owner=1;b.units[1].chassis.weights.underdog=1;assert.equal(packTargetFrame(b),null);
 b.units[1].chassis.weights.underdog=0;b.units[1].x=20000;assert.equal(packTargetFrame(b),null);
});
test('hint consumption preserves live current target, nearest, wound and legal action alternatives',()=>{
 const b=create().battle,u=b.units[0],frame=packTargetFrame(b),p=installTargetBatch(b,frame,cpuTargetBatch(frame));
 b.tick++;const enemies=b.units.slice(1),c=context(u),policy=workloadPolicy(b,u);
 const focus=enemies.at(-1),near=enemies.at(-2),wounded=enemies.at(-3);
 u.focus=focus.id;near.x=u.x+1;near.y=u.y;wounded.hp=1;
 const selected=shortlistTargets(b,u,enemies,c,policy);
 assert.ok(selected.includes(focus));assert.ok(selected.includes(near));assert.ok(selected.includes(wounded));assert.equal(selected.length,8);
 assert.deepEqual(selected,enemies.filter(e=>selected.includes(e)));assert.equal(p.uses,1);
 // Replace a roster member without changing array length: use the live oracle.
 enemies[3]={...enemies[3]};const fallback=shortlistTargets(b,u,enemies,c,policy);
 assert.equal(p.fallbacks,1);clearTargetBatch(b);assert.deepEqual(fallback,shortlistTargets(b,u,enemies,c,policy));
});
test('newly eligible opponent and wrong tick trigger the live reference ranker',()=>{
 const b=create().battle,u=b.units[0],enemy=b.units[1],hp=enemy.hp;enemy.hp=0;
 const frame=packTargetFrame(b),p=installTargetBatch(b,frame,cpuTargetBatch(frame));b.tick++;
 enemy.hp=hp;
 const e=b.units.slice(1),c=context(u),policy=workloadPolicy(b,u);
 const selected=shortlistTargets(b,u,e,c,policy);assert.equal(p.fallbacks,1);
 b.tick++;shortlistTargets(b,u,e,c,policy);assert.equal(p.fallbacks,2);
 clearTargetBatch(b);assert.deepEqual(selected,shortlistTargets(b,u,e,c,policy));
});
for(const benchmark of ['ffa-concentrated','ffa-distributed'])test('identical CPU batch results across actual '+benchmark+' ticks',()=>{
 const a=create({benchmark}),b=create({benchmark});
 let uses=0;
 for(let i=0;i<12;i++){
  for(const r of [a,b]){
   const frame=packTargetFrame(r.battle);assert.ok(frame);
   const result=cpuTargetBatch(frame);const p=installTargetBatch(r.battle,frame,result);
   try{stepCourse(r);}finally{clearTargetBatch(r.battle);}uses+=p.uses;
  }
  assert.deepEqual(view(a),view(b),'tick '+i);
 }
 assert.ok(uses>0);
 assert.equal(a.battle.tick,12);assert.equal(new Set(a.battle.units.map(u=>u.owner)).size,36);
});
test('1,500 independent rows stay bounded on distributed and concentrated layouts',()=>{
 for(const benchmark of ['ffa-concentrated','ffa-distributed']){
  const b=create({benchmark,worldPreset:'benchmark1500'}).battle,f=packTargetFrame(b);
  assert.equal(f.n,1500);assert.equal(f.data.byteLength,1500*STRIDE*4);
  const out=cpuTargetBatch(f);assert.equal(out.byteLength,1500*OUTPUT_STRIDE*4);
  for(let i=0;i<f.n;i++)assert.ok([...out.slice(i*OUTPUT_STRIDE,(i+1)*OUTPUT_STRIDE)].every(j=>j>=0&&j<f.n&&j!==i));
 }
});
test('browser planner falls back on unsupported clients and leaves ordinary courses alone',async()=>{
 // Node has no navigator.gpu; this exercises the real backend selection.
 const run=create(),planner=createDungeonTargetPlanner('batch-gpu',run);
 const p=await planner.prepare(run.battle);assert.ok(p);
 assert.equal(planner.metrics.backend,'batch-cpu');assert.match(planner.metrics.reason,/WebGPU unavailable/);
 stepCourse(run);planner.finish(run.battle,p);assert.ok(planner.metrics.uses>0);planner.dispose();
 const unsupported=create({benchmark:'distributed'}),ref=createDungeonTargetPlanner('batch-gpu',unsupported);
 assert.equal(await ref.prepare(unsupported.battle),null);assert.equal(ref.metrics.backend,'reference');ref.dispose();
 assert.equal(createDungeonTargetPlanner('worker',run),null);
 assert.match(plannerMetricsText(planner.metrics),/CPU batch/);
 assert.equal(typeof createDungeonLabControls,'function');
});
