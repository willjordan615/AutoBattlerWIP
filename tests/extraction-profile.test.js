import test from 'node:test';
import assert from 'node:assert/strict';
import {measure,hotspots} from '../scripts/capacity/profile.js';

test('CPU rollup counts recursive samples once per inclusive function',()=>{
 const node=(id,functionName,children)=>({id,children,callFrame:{functionName,url:'file:///x/code.js',lineNumber:0}});
 const result=hotspots({nodes:[node(1,'advance',[2]),node(2,'advance',[3]),node(3,'tick',[])],samples:[2,3]});
 assert.deepEqual(result.selfPct,{'code.js:1 advance':50,'code.js:1 tick':50});
 assert.deepEqual(result.inclusivePct,{'code.js:1 advance':100,'code.js:1 tick':50});
});

test('one simulated second sends eight snapshots per squad and advances ten steps',()=>{
 const sample=measure({count:2,layout:'spread',seconds:1});
 assert.equal(sample.ticks,10);
 assert.equal(sample.frames,16);
 assert.equal(sample.active,2);
 assert.ok(sample.bytes>0);
 assert.equal(sample.msPerTick.checkpoint,0);
});
