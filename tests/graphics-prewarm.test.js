import test from 'node:test';
import assert from 'node:assert/strict';
import {createGraphicsPrewarmer,draftWarmPieces} from '../src/browser/graphics-prewarm.js';
import {buffWarmTasks} from '../src/browser/vfx-buff-glyphs.js';
import {weaponWarmTasks} from '../src/browser/weapon-glow.js';
import {particleWarmTasks} from '../src/browser/vfx-particles.js';
test('prewarm work is sliced, cancellable and never blocks combat',()=>{
 const pending=new Map(),progress=[];let id=0,done=0,time=0;
 const warm=createGraphicsPrewarmer({schedule:fn=>{pending.set(++id,fn);return id;},cancel:id=>pending.delete(id),clock:()=>time,onProgress:(...a)=>progress.push(a)});
 const run=()=>{const [id,fn]=pending.entries().next().value;pending.delete(id);fn();};
 warm.start(Array.from({length:12},()=>()=>{done++;time+=3;}));assert.equal(done,0);run();assert.equal(done,2);
 warm.stop();assert.equal(pending.size,0);assert.deepEqual(progress.at(-1),[0,0]);
 warm.start([()=>done++]);run();assert.equal(done,3);
});
test('draft prewarm resolves actual squad slots and possible recruits without mutating match',()=>{
 const match={players:[{hp:10,squad:[{type:'rogue'}]},{hp:0,squad:[{type:'ranged'}]}],draft:{pool:[{kind:'unit',key:'bruiser'},{kind:'attack',key:'burning'}]}};
 const before=JSON.stringify(match);assert.deepEqual(draftWarmPieces(match,['blue','red']),[{id:0,type:'rogue',color:'blue'},{id:1,type:'bruiser',color:'blue'}]);assert.equal(JSON.stringify(match),before);
});
test('default shared prewarm jobs fit bounded caches',()=>{
 assert.equal([...buffWarmTasks()].length,3);assert.equal([...weaponWarmTasks()].length,2);
 assert.ok([...particleWarmTasks()].length<=96);
});
