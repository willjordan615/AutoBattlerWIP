import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {dayDuration,elapsedDay,daylightAt,paintDaylight} from '../src/expedition/daylight.js';
import {ambientBudget,windShear,driftMarks,cloudMarks,prepareAmbient,localAmbientAnchors,paintGroundAir,paintAmbientProps,paintDrift} from '../src/expedition/ambient-motion.js';
import {ambientTarget,createFieldAudio,timeClips} from '../src/expedition/field-audio.js';
import {generateWorld} from '../src/expedition/world.js';
const view={left:100,top:100,z:8,width:720,height:960};

test('the full 90-minute cycle follows the same shared countdown for every join and rollover',()=>{
 assert.equal(dayDuration,5400);
 for(const [left,phase] of [[5400,'morning'],[4501,'morning'],[4500,'day'],[2700,'afternoon'],[1800,'dusk'],[900,'night'],[0,'night']]){
  assert.equal(daylightAt(elapsedDay(left)).phase,phase);
 }
 assert.deepEqual(daylightAt(elapsedDay(3121)),daylightAt(elapsedDay(3121)));
 assert.equal(elapsedDay(-10),5400);assert.equal(elapsedDay(6000),0);assert.equal(elapsedDay(undefined),0);
 for(const s of [900,2700,3600,4080,4500]){
  const a=daylightAt(s-.1),b=daylightAt(s+.1);
  assert.ok(Math.abs(a.opacity-b.opacity)<.001);assert.ok(Math.abs(a.lantern-b.lantern)<.001);
 }
 assert.ok(daylightAt(0).mist>.5);assert.ok(daylightAt(5400).opacity<=.42);
 assert.equal(daylightAt(5400).lantern,1);
 assert.ok(daylightAt(4500).opacity>daylightAt(2700).opacity);
});
test('daylight applies one underlying tint and restores context',()=>{
 const calls=[],g={save(){calls.push('save');},restore(){calls.push('restore');},fillRect(...args){calls.push([this.globalAlpha,...args]);}};
 const light=daylightAt(5400);
 paintDaylight(g,light,0,0,720,960,.45);
 assert.deepEqual(calls,['save',[light.opacity*.45,0,0,720,960],'restore']);
});
test('wind and cloud/particle drift are deterministic, bounded and absent at overview zoom',()=>{
 const light=daylightAt(3000);
 for(let i=0;i<100;i++){
  const time=i*13.5,v={...view,left:i*7,top:i*11};
  const p=driftMarks(349,v,time,'woodland',light);
  assert.deepEqual(p,driftMarks(349,v,time,'woodland',light));
  assert.ok(p.length<=ambientBudget.drift);
  assert.ok(p.every(m=>m.x>=v.left&&m.x<=v.left+v.width/v.z&&m.y>=v.top&&m.y<=v.top+v.height/v.z));
  assert.ok(cloudMarks(349,v,time).length<=ambientBudget.cloud);
  assert.ok(Math.abs(windShear(i,time))<.05);
 }
 assert.notEqual(windShear(5,1),windShear(5,3));
 assert.equal(windShear(5,null),0);
 assert.deepEqual(driftMarks(349,{...view,z:1},10),[]);
 assert.deepEqual(cloudMarks(349,{...view,z:1},10),[]);
});
test('lights come from actual entrances, and fires only from visible fixture snapshots',()=>{
 const world=generateWorld(127),a=prepareAmbient(world),before=JSON.stringify(world);
 assert.equal(a.lamps.length,world.rooms.length);
 const [id,p]=[...a.fires][0];
 const v={...view,left:p.x-30,top:p.y-30};
 const country={ambient:a,stashes:[]};
 assert.equal(localAmbientAnchors(country,v).fires.length,0);
 country.stashes=[{center:{id}}];
 assert.deepEqual(localAmbientAnchors(country,v).fires,[p]);
 assert.equal(localAmbientAnchors(country,{...v,left:0,top:0,z:100}).fires.length,0);
 assert.equal(JSON.stringify(world),before);
});
test('reduced motion keeps only static local lights and no drift or cloud draw work',()=>{
 const calls=[],g=new Proxy({}, {get(t,k){return t[k]??(()=>calls.push(k));},set(t,k,v){t[k]=v;return true;}});
 const world=generateWorld(127),country={ambient:prepareAmbient(world),light:daylightAt(5000),stashes:[],region:'woodland'};
 paintGroundAir(g,view,country,null);paintDrift(g,view,country,null);assert.equal(calls.length,0);
 paintAmbientProps(g,view,country,null);assert.ok(!calls.includes('lineTo'));
});
test('time-sensitive ambience keeps rivers and interiors distinct and plays one lazily loaded loop',async()=>{
 assert.equal(ambientTarget('woodland','dusk'),'twilight');
 assert.equal(ambientTarget('farmland','night'),'night');
 assert.equal(ambientTarget('river','night'),'river');
 assert.equal(ambientTarget('interior','night'),'interior');
 assert.equal(ambientTarget('woodland','day'),'woodland');
 const sources=[],loads=[];
 const ctx={state:'running',currentTime:0,destination:{},resume:async()=>{},createGain:()=>({gain:{value:0},connect(){},disconnect(){}}),createBufferSource(){const s={connect(){},disconnect(){},start(){},stop(t){if(t==null)this.ended=true;else this.scheduled=t;}};sources.push(s);return s;}};
 const a=createFieldAudio({settings:()=>({soundEnabled:true,combatVolume:40}),makeContext:()=>ctx,getClip:async n=>{loads.push(n);return n;}});
 const sync=async (region,phase)=>{a.sync({active:true,zoomed:true,region,phase});await Promise.resolve();await Promise.resolve();};
 a.unlock();await sync('woodland','day');assert.ok(!loads.includes('night')&&!loads.includes('twilight'));
 await sync('woodland','dusk');assert.equal(sources.at(-1).buffer,'twilight');
 await sync('field','night');assert.equal(sources.at(-1).buffer,'night');
 await sync('river','night');assert.equal(sources.at(-1).buffer,'river');assert.equal(sources.filter(s=>s.loop&&!s.ended).length,2);
 await sync('interior','night');assert.equal(sources.at(-1).buffer,'interior');
 a.stop();assert.ok(sources.every(s=>s.ended));
});
test('both new soundscapes are compact original Oggs with explicit static routes',()=>{
 const route=readFileSync(new URL('../server/static-delivery.js',import.meta.url),'utf8');
 assert.ok(route.includes('extraction-(?:twilight|night)'));
 let bytes=0;
 for(const n of timeClips){
  const path=new URL('../assets/audio/extraction-'+n+'.ogg',import.meta.url);
  assert.equal(readFileSync(path).subarray(0,4).toString(),'OggS');bytes+=statSync(path).size;
 }
 assert.ok(bytes<150000,bytes);
});
