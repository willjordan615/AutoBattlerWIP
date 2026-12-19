import assert from 'node:assert/strict';
import test from 'node:test';
import {createCompiledTerrain} from '../src/engine/compiled-terrain.js?v=engine-360-r16';
import {attachCompiledTerrain,clearLine,movementLine,projectileLine,segmentRect} from '../src/engine/geometry.js?v=engine-360-r16';
import {terrainLayer} from '../src/engine/terrain.js?v=engine-360-r16';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
import {createDungeonTargetPlanner} from '../src/browser/dungeon-target-planner.js';
const freezeRows=rows=>Object.freeze(rows.map(Object.freeze));
const arena=Object.freeze({
 obstacles:freezeRows([{x:35,y:18,w:15,h:70},{x:65,y:-33,w:29.25,h:11.5}]),
 terrain:freezeRows([{x:5,y:5,w:8,h:16,tags:['lethal']},{x:26,y:19,w:18,h:8,tags:['obscure']}])
});
const layers=['sight','voluntary','projectiles'];
const reference={sight:clearLine,voluntary:movementLine,projectiles:projectileLine};
const point=(x,y)=>({x,y});
const oracle=(a,b,key,pad)=>!terrainLayer(arena,key).some(o=>segmentRect(a,b,o,pad));
test('compiled binary64 terrain clipping matches the existing JS oracle across layers and adversarial boundaries',()=>{
 const kernel=createCompiledTerrain(arena);assert.ok(kernel);assert.ok(kernel.packedBytes>0);
 let seed=12334;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<20000;i++){
  const a=point(next()*180-50,next()*180-50),b=i%11?point(next()*180-50,next()*180-50):a,pad=next()*25-3;
  for(const key of layers){
   const expected=oracle(a,b,key,pad);
   assert.equal(reference[key](a,b,arena,pad),expected,key+' JS bounds');
   assert.equal(kernel.line(a,b,key,pad),expected,key+' random '+i);
  }
 }
 for(const epsilon of [-1e-8,-1e-9,-1e-10,0,1e-10,1e-9,1e-8])for(const pad of [0,1.25,10,-1]){
  for(const [a,b] of [[point(35-pad+epsilon,-50),point(35-pad+epsilon,100)],[point(0,18-pad+epsilon),point(100,18-pad+epsilon)],[point(35-pad+epsilon,18-pad+epsilon),point(35-pad+epsilon,18-pad+epsilon)],[point(35-pad+epsilon,18),point(35+epsilon,18+1e-10)]]){
   for(const key of layers){
    const expected=oracle(a,b,key,pad);
    assert.equal(reference[key](a,b,arena,pad),expected,key+' JS bounds');
    assert.equal(kernel.line(a,b,key,pad),expected,key+' epsilon '+epsilon);
   }
  }
 }
 assert.equal(kernel.line(point(NaN,0),point(0,0),'sight'),null);
});
test('mutable terrain and unsupported circular sight stay on the live JS path',()=>{
 const dynamic={obstacles:[{x:10,y:10,w:5,h:5}]};assert.equal(attachCompiledTerrain(dynamic),null);
 assert.equal(clearLine(point(0,12),point(30,12),dynamic),false);dynamic.obstacles[0].x=40;
 assert.equal(clearLine(point(0,12),point(30,12),dynamic),true);
 const circle=Object.freeze({obstacles:freezeRows([]),terrain:freezeRows([{x:10,y:10,w:5,h:5,shape:'circle',tags:['obscure']}])});
 const packed=createCompiledTerrain(circle);assert.ok(packed);assert.equal(packed.line(point(0,12),point(30,12),'sight'),null);
 const h=attachCompiledTerrain(circle);assert.ok(h);try{assert.equal(clearLine(point(0,12),point(30,12),circle),false);assert.equal(movementLine(point(0,12),point(30,12),circle),true);assert.equal(projectileLine(point(0,12),point(30,12),circle),true);}finally{h.detach();}
});
const serialized=b=>JSON.stringify(b,(_,v)=>v instanceof Set?{set:[...v]}:v instanceof Map?{map:[...v]}:v);
for(const benchmark of ['ffa-distributed','ffa-concentrated'])for(const [reference,compiled] of [['worker','compiled-reference'],['batch-adaptive-cpu','batch-compiled-cpu']])test('full seeded battle-state parity: '+benchmark+' '+compiled,async()=>{
 const opts={worldPreset:'benchmark36',benchmark,workload:'balanced',utilities:true};
 async function trace(mode){
  const run=createCourse(8127,opts),p=createDungeonTargetPlanner(mode,run),trace=[];
  try{for(let i=0;i<60;i++){const plan=p?await p.prepare(run.battle):null;try{stepCourse(run);}finally{p?.finish(run.battle,plan);}trace.push(serialized(run.battle));}
   if(mode===compiled)assert.equal(p.metrics.backend,compiled);
  }finally{p?.dispose();}
  return trace;
 }
 assert.deepEqual(await trace(compiled),await trace(reference));
});

test('compiled exact default preserves expedition intelligence outside FFA and across descent floors',async()=>{
 const {createDescent,stepDescent,advanceDepth}=await import('../src/dungeon-descent.js?v=descent-1');
 const scenarios=[
  {make:()=>createCourse(8127,{worldPreset:'benchmark36',residentProfile:'full',utilities:true}),step:stepCourse},
  {make:()=>createDescent(8127,{worldPreset:'standard',utilities:true}),step:stepDescent,advance:advanceDepth}
 ];
 async function trace({make,step,advance},mode){
  const r=make(),p=createDungeonTargetPlanner(mode,r),out=[];
  try{
   for(let i=0;i<36;i++){
    if(advance&&i===18){r.status='complete';assert.equal(advance(r),true);assert.equal(r.depth,2);}
    const b=r.battle,plan=p?await p.prepare(b):null;
    if(p)assert.equal(p.metrics.backend,'compiled-reference','exact backend must attach to every immutable floor');
    try{step(r);}finally{p?.finish(b,plan);}
    out.push(serialized(r.battle));
   }
  }finally{p?.dispose();}
  return out;
 }
 for(const scenario of scenarios)assert.deepEqual(await trace(scenario,'compiled-reference'),await trace(scenario,'worker'));
});
