import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {stats} from '../src/engine/stats.js';
import {segmentRect} from '../src/engine/geometry.js';
import {packTargetFrame,cpuTargetBatch,installTargetBatch,clearTargetBatch} from '../src/engine/batched-target-plan.js';
import {packMovementFrame,cpuMovementBatch,fieldClear,FIELD_ROW,FIELD_SAMPLES,FIELD_VALUES,FIELD_SCALE,unpackFieldMeta,packFieldMeta} from '../src/engine/batched-movement-field.js';
import {movementFieldSampler} from '../src/engine/batched-movement-sample.js';
import {createDungeonTargetPlanner} from '../src/browser/dungeon-target-planner.js';
const options={worldPreset:'benchmark36',benchmark:'ffa-concentrated',utilities:true,workload:'balanced'};
const create=(opts={})=>createCourse(8127,{...options,...opts});
const view=r=>r.battle.units.map(u=>[u.id,u.owner,u.x,u.y,u.hp,u.focus,u.attack,u.cast,u.intent,u.effects]);
const center=(out,i=0)=>{const r=out.slice((i*FIELD_SAMPLES+4)*FIELD_VALUES,(i*FIELD_SAMPLES+5)*FIELD_VALUES),meta=unpackFieldMeta(r[0]);return [meta.nearest,r[1],r[2],r[3],meta.risk,meta.nearId,r[4]];};
test('packed fields preserve full bounded ordinal and risk range',()=>{for(const ordinal of [-1,0,1,1499,1500])assert.deepEqual(unpackFieldMeta(packFieldMeta(950,1024,ordinal)),{nearest:950,risk:1024,nearId:ordinal});});
function synthetic(){
 const data=new Int32Array(3*FIELD_ROW);
 for(let i=0;i<3;i++){
  const x=[100,150,50][i];
  data.set([x,100,1,i?0:-1,25,60,10,70,x,100,x,100,1,6,36,1,x,100],i*FIELD_ROW);
 }
 return {n:3,data,rects:new Int32Array(0)};
}
test('field separates geometric exposure, sight-blocked attack pressure, sandwich risk and crowding',()=>{
 const f=synthetic(),both=center(cpuMovementBatch(f));
 assert.equal(both[3],2*(FIELD_SCALE-Math.trunc(4*FIELD_SCALE*50/(10*60))));
 assert.equal(both[4],FIELD_SCALE);assert.equal(both[5],-1);assert.equal(both[6],0);
 f.rects=Int32Array.from([120,80,130,120]);const wall=center(cpuMovementBatch(f));
 assert.equal(wall[1],both[1]);assert.equal(wall[3],both[3]/2);assert.equal(wall[4],0);
 f.data[FIELD_ROW+2]=0;f.data[FIELD_ROW+16]=120;const stasis=center(cpuMovementBatch(f));
 assert.equal(stasis[5],3);assert.equal(stasis[6],30);assert.equal(stasis[3],wall[3]);
});
test('integer sight matches shared rectangle clipping on integer geometry',()=>{
 let seed=3187;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%500;};
 for(let i=0;i<3000;i++){
  const a={x:random(),y:random()},b={x:random(),y:random()},o={x:random(),y:random(),w:1+random()%80,h:1+random()%80};
  const rect=Int32Array.from([o.x,o.y,o.x+o.w,o.y+o.h]);
  assert.equal(fieldClear(rect,a.x,a.y,b.x,b.y),!segmentRect(a,b,o));
 }
});
test('packed pincer risk requires Combat Sense and leaves ordinary pressure intact',()=>{
 const b=create().battle,u=b.units[0],f=packTargetFrame(b);f.movement=packMovementFrame(b,f);
 const out=cpuMovementBatch(f.movement);
 for(let i=0;i<out.length;i+=FIELD_VALUES)out[i]=(out[i]&~(2047<<10))|(256<<10);
 installTargetBatch(b,f,cpuTargetBatch(f),out);b.tick++;
 const sample=()=>movementFieldSampler(b,u,stats(u),b.units.slice(1),b.units[1])(u);
 u.chassis.tactics={skirmish:1};
 const normal=sample();assert.equal(normal.risk,0);
 u.chassis.tactics.combatsense=1;
 const aware=sample();assert.ok(aware.risk>0);
 assert.deepEqual({...aware,risk:0},normal);clearTargetBatch(b);
});
test('sample rejects changed eligibility, roster, actor displacement and out-of-field positions',()=>{
 const b=create().battle,u=b.units[0],f=packTargetFrame(b);f.movement=packMovementFrame(b,f);
 const p=installTargetBatch(b,f,cpuTargetBatch(f),cpuMovementBatch(f.movement));b.tick++;
 const enemies=b.units.slice(1),st=stats(u),sample=movementFieldSampler(b,u,st,enemies,enemies[0]);assert.ok(sample);
 assert.ok(Number.isFinite(sample(u).risk));assert.equal(sample({x:u.x+5000,y:u.y}),null);
 assert.equal(movementFieldSampler(b,u,st,enemies.slice(1),enemies[0]),null);
 const copy=enemies.slice();copy[0]={...copy[0]};assert.equal(movementFieldSampler(b,u,st,copy,enemies[0]),null);
 u.x+=5;assert.equal(movementFieldSampler(b,u,st,enemies,enemies[0]),null);
 assert.ok(p.fieldUses&&p.fieldFallbacks>=4);clearTargetBatch(b);
});
for(const benchmark of ['ffa-concentrated','ffa-distributed'])test('full batch remains deterministic and uses live combat for '+benchmark,async()=>{
 const a=create({benchmark}),b=create({benchmark}),ap=createDungeonTargetPlanner('batch-full-cpu',a),bp=createDungeonTargetPlanner('batch-full-gpu',b);
 let used=0;
 try{
  for(let i=0;i<9;i++){
   for(const [r,p] of [[a,ap],[b,bp]]){
    const plan=await p.prepare(r.battle);assert.ok(plan?.fieldResult);
    try{stepCourse(r);}finally{p.finish(r.battle,plan);}used+=p.metrics.fieldUses;
   }
   assert.deepEqual(view(a),view(b),'tick '+i);
  }
  assert.equal(bp.metrics.backend,'batch-full-cpu');assert.match(bp.metrics.reason,/WebGPU unavailable/);
  assert.ok(used>0);assert.equal(a.battle.tick,9);assert.ok(a.battle.units.every(u=>u.chassis.aiPolicy===undefined));
 }finally{ap.dispose();bp.dispose();}
});
test('1500 independent actor fields are fixed-size and finite',()=>{
 for(const benchmark of ['ffa-concentrated','ffa-distributed']){
  const b=create({benchmark,worldPreset:'benchmark1500'}).battle,f=packTargetFrame(b),m=packMovementFrame(b,f),out=cpuMovementBatch(m);
  assert.equal(out.length,1500*FIELD_SAMPLES*FIELD_VALUES);assert.equal(m.data.length,1500*FIELD_ROW);
  for(let i=0;i<out.length;i+=FIELD_VALUES){const m=unpackFieldMeta(out[i]);assert.ok(m.nearest>=0&&m.risk>=0&&m.risk<=FIELD_SCALE&&out[i+1]>=0&&out[i+2]>=0&&out[i+3]>=0&&out[i+4]>=0);}
 }
});
