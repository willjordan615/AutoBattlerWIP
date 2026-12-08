import test from 'node:test';
import assert from 'node:assert/strict';
import {ambientEligible,createAmbientIdle,AMBIENT_IDLE_MS} from '../src/browser/ambient-idle.js';
test('ambient mode only activates in the visible fullscreen living menu',()=>{
 const base={enabled:true,livingMenu:true,fullscreen:true,hidden:false,phase:'mode'};
 assert.equal(ambientEligible(base),true);
 for(const extra of [{enabled:false},{livingMenu:false},{fullscreen:false},{hidden:true},{phase:'fight'},{phase:'options'}])assert.equal(ambientEligible({...base,...extra}),false);
});
test('ambient timer dims after the last input, restores immediately, and cancels on exit',()=>{
 let time=0,id=0;const tasks=new Map(),changes=[];
 const c=createAmbientIdle({now:()=>time,schedule:(cb,ms)=>{tasks.set(++id,{cb,at:time+ms});return id;},cancel:id=>tasks.delete(id),onDim:v=>changes.push(v)});
 function advance(ms){const end=time+ms;for(;;){const next=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;time=next[1].at;tasks.delete(next[0]);next[1].cb();}time=end;}
 c.update(true);advance(AMBIENT_IDLE_MS-1000);c.activity();advance(1000);assert.equal(c.dimmed,false);advance(AMBIENT_IDLE_MS-1000);assert.equal(c.dimmed,true);
 c.activity();assert.equal(c.dimmed,false);advance(AMBIENT_IDLE_MS);assert.equal(c.dimmed,true);
 c.update(false);assert.equal(c.dimmed,false);assert.equal(tasks.size,0);advance(AMBIENT_IDLE_MS);assert.equal(c.dimmed,false);
 c.update(true);advance(AMBIENT_IDLE_MS-1);c.update(false);assert.equal(tasks.size,0);advance(2);assert.deepEqual(changes,[true,false,true,false]);
});

test('ambient timers use the current scheduler when the browser clock is replaced after construction',t=>{
 let time=0;
 const idle=createAmbientIdle({now:()=>time});
 t.mock.timers.enable({apis:['setTimeout']});
 try{
  idle.update(true);
  time+=AMBIENT_IDLE_MS;
  t.mock.timers.tick(AMBIENT_IDLE_MS);
  assert.equal(idle.dimmed,true);
  idle.activity();
  assert.equal(idle.dimmed,false);
  time+=AMBIENT_IDLE_MS;
  t.mock.timers.tick(AMBIENT_IDLE_MS);
  assert.equal(idle.dimmed,true);
 }finally{idle.update(false);t.mock.timers.reset();}
});
