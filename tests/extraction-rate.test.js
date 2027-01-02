import {loaded} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {extractionRate,pump,observeRate} from '../server/extraction-rate.js';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';

const actors=n=>Array.from({length:n},()=>({hp:1,chassis:{}}));
function window(rate,state,elapsed=20,work=1){
 for(let i=0;i<1000;i+=elapsed){
  const progress=pump(rate,state,elapsed,()=>{});
  observeRate(rate,elapsed,work,progress);
 }
}

test('population counts guardians, excludes dead and shamblers, and changes on common boundaries',()=>{
 const rate=extractionRate(),state={units:actors(36)};
 state.units.push(...actors(36).map(u=>({...u,chassis:{aiPolicy:'shambler'}})),{hp:0});
 const steps=[];
 const run=ms=>pump(rate,state,ms,dt=>steps.push(1/dt));
 run(100);
 state.units.push({...actors(1)[0],eventKind:'warden'});
 run(100);run(200);
 state.units.push(...actors(28));
 run(200);
 state.units.push(...actors(1));
 run(200);
 assert.deepEqual(steps,[30,30,30,30,30,30,15,15,15,15,15,15,10,10]);
});

test('three heroes under repeated scheduler stalls slow down, then recover one tier at a time',()=>{
 const rate=extractionRate(),state={units:actors(3)};
 window(rate,state,500);window(rate,state);
 assert.equal(rate.hz,30);
 for(let i=0;i<2;i++)window(rate,state,500);
 window(rate,state,500);
 assert.equal(rate.hz,15);
 window(rate,state,500);
 for(let i=0;i<5;i++)window(rate,state);
 assert.equal(rate.hz,10);
 for(let i=0;i<5;i++)window(rate,state);
 assert.equal(rate.hz,15);
 window(rate,state);
 assert.equal(rate.hz,30);
});

test('worker saturation alone downshifts and insufficient headroom holds the lower rate',()=>{
 const rate=extractionRate(),state={units:actors(3)};
 window(rate,state,20,20);window(rate,state,20,20);
 for(let i=0;i<8;i++)window(rate,state,20,12);
 assert.equal(rate.hz,15);
});

test('changing step size during extraction preserves 30 seconds and seeded outcomes',()=>{
 function run(){
  const r=createWorld(128),p=join(r,'one',{goal:r.world.sites[0].id});
  loaded(p);command(p,{action:'Extract'});
  for(const u of p.team)Object.assign(u,p.state.exploration.goals[u.id]);
  const step=dt=>{
   r.lastSecond=Math.floor(r.state.time);
   advance(r,r.state.time,dt);
  };
  step(1/30);
  for(const hz of [30,15,10,15,30]){
   for(let i=0;i<6*hz;i++){
    assert.ok(!p.done);
    step(1/hz);
   }
  }
  assert.equal(p.risk.escaped,3);
  assert.ok(Math.abs(r.state.time-30-1/30)<1e-8);
  return p.result;
 }
 assert.deepEqual(run(),run());
});

test('yielding between steps retains the bank and common rate boundaries',()=>{
 const state={units:actors(60)},a=extractionRate(),b=extractionRate();
 const expected=[],actual=[];
 pump(a,state,250,dt=>expected.push(dt));
 const progress=pump(b,state,250,dt=>actual.push(dt),()=>true);
 assert.equal(actual.length,1);
 assert.ok(Math.abs(progress-250)<1e-8);
 assert.ok(Math.abs(pump(b,state,0,dt=>actual.push(dt)))<1e-8);
 assert.deepEqual(actual,expected);
 assert.deepEqual(b,a);
});
