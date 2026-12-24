import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {fieldClips,fieldMaterials,fieldCueTracker,createFieldAudio,fieldMix} from '../src/expedition/field-audio.js';

const position=id=>({x:(id%10+.5)*400,y:(Math.floor(id/10)+.5)*400});
const world={rooms:[{id:11,plan:{lot:11,doors:[{id:21,side:0}]}}],roads:[{kind:'road',ids:[32,33]}]};
const materials=fieldMaterials(world,{terrain:[{x:0,y:0,w:400,h:400}]},position);
test('field surfaces follow terrain and actual interior bounds, not the selected room',()=>{
 assert.equal(materials.surface({x:200,y:200}),'wheat');
 assert.equal(materials.surface({x:600,y:600}),'stone');
 assert.equal(materials.surface({x:1000,y:1400}),'road');
 assert.equal(materials.surface({x:600,y:900}),'grass');
 assert.deepEqual(materials.doorway(11,{x:600,y:775}),{room:11,side:0});
});
test('only real movement, crossings, loot and spotted undead play contextual cues',()=>{
 const tracker=fieldCueTracker();
 const observe=(now,x,y,extra={})=>tracker.observe({lead:{id:1,x,y},materials,now,...extra});
 assert.equal(observe(0,600,900).cue,null);
 assert.equal(observe(700,600,900).cue,null);
 assert.equal(observe(1400,600,760).cue,'door');
 assert.equal(observe(2100,600,700).cue,'stone');
 assert.equal(observe(2150,600,700,{loot:true}).cue,'chest');
 assert.equal(observe(13000,600,700,{undead:true}).cue,'undead');
 assert.equal(observe(13100,600,700,{undead:true}).cue,null);
 assert.equal(observe(14500,500,1000,{baseline:true,loot:true}).cue,null);
 assert.equal(observe(15000,500,1000,{close:false,undead:true}).cue,null);
 assert.equal(observe(15500,500,1000,{undead:true}).cue,null);
 assert.equal(observe(16000,500,1000,{lead:{id:2,x:4000,y:4000}}).cue,null);
});
test('audio starts only after unlock, limits sources and stops on mute, hidden and reset',async()=>{
 let muted=false,hidden=false,created=0;
 const sources=[],gains=[];
 const ctx={state:'running',destination:{},resume:async()=>{},createGain(){const g={gain:{value:0},connect(){}};gains.push(g);return g;},
  createBufferSource(){const s={buffer:null,loop:false,started:false,stopped:false,connect(){},disconnect(){},start(){this.started=true;},stop(){this.stopped=true;}};sources.push(s);return s;}};
 const a=createFieldAudio({settings:()=>({soundEnabled:!muted,combatVolume:40}),hidden:()=>hidden,makeContext:()=>{created++;return ctx;},getClip:async name=>name});
 a.sync({active:true,zoomed:true,cue:'grass'});assert.equal(created,0);
 a.unlock();await Promise.resolve();await Promise.resolve();
 assert.equal(created,1);assert.equal(sources.length,1);assert.equal(sources[0].loop,true);
 a.sync({active:true,zoomed:true,cue:'grass'});
 a.sync({active:true,zoomed:true,cue:'road'});
 assert.equal(sources.length,2);
 a.sync({active:true,zoomed:true,cue:'door',indoors:true});
 assert.equal(sources[1].stopped,true);assert.equal(sources.length,3);
 a.sync({active:true,zoomed:false});assert.equal(sources[2].stopped,true);
 hidden=true;a.visibility();assert.equal(sources[0].stopped,true);
 hidden=false;a.visibility();await Promise.resolve();assert.equal(sources.length,4);
 muted=true;a.sync({active:true,zoomed:true});assert.equal(sources[3].stopped,true);
 muted=false;a.sync({active:true,zoomed:true});a.stop();assert.equal(sources.at(-1).stopped,true);
});
test('thirteen original compact Ogg assets are explicitly served and bounded',()=>{
 const route=readFileSync(new URL('../server/static-delivery.js',import.meta.url),'utf8');
 assert.ok(route.includes('extraction-(?:field|grass|road|wheat|door|chest|undead|stone|discovery|danger|channel|blocked|banked)'));
 let bytes=0;
 for(const clip of fieldClips){
  const url=new URL('../assets/audio/extraction-'+clip+'.ogg',import.meta.url);
  assert.equal(readFileSync(url).subarray(0,4).toString(),'OggS');
  bytes+=statSync(url).size;
 }
 assert.ok(bytes<200000,bytes);
});

test('default ambience and quiet surfaces are audible on both map and live views; mute stays silent',()=>{
 const v=.3;
 assert.ok(fieldMix(v,{zoomed:true})>v*.65*3);
 assert.ok(fieldMix(v,{zoomed:false})>v*.32*4);
 assert.ok(fieldMix(v,{indoors:true})>v*.22*5);
 for(const cue of ['grass','wheat','stone','door','chest','undead'])assert.ok(fieldMix(v,{cue})>v);
 for(const cue of fieldClips)assert.equal(fieldMix(0,{cue}),0);
 assert.equal(fieldMix(0),0);
 assert.ok(fieldMix(v,{zoomed:false})<fieldMix(v,{zoomed:true}));
 assert.ok(fieldMix(v,{indoors:true})<fieldMix(v,{zoomed:true}));
});
