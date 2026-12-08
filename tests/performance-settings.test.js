import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSettings,renderProfile,arenaPoint,createFrameGate,createPerformanceAdvisor} from '../src/performance-settings.js';
test('presets validate, preserve logical geometry and honor reduced motion',()=>{
 assert.equal(normalizeSettings({preset:'__proto__'}).preset,'balanced');
 const saver=renderProfile({preset:'saver',reducedMotion:false});assert.equal(saver.fps,20);assert.equal(saver.scale,.75);assert.equal(saver.afterimages,false);
 assert.equal(renderProfile({preset:'high',reducedMotion:true}).damageNumbers,false);
 assert.equal(renderProfile({preset:'balanced'}).scale,1);assert.equal(renderProfile({preset:'high'}).scale,1.5);
 assert.deepEqual(arenaPoint({left:10,top:20,width:360,height:260},190,150),{x:360,y:260});
});
test('frame gating is independent of simulation and keeps target cadence',()=>{
 for(const fps of [20,30,60]){const g=createFrameGate();let n=0;for(let i=0;i<60;i++)if(g.due(i*1000/60,fps))n++;assert.ok(Math.abs(n-fps)<=1,String(n));g.reset();assert.equal(g.due(0,fps),true);}
});
test('advisor recommends only after sustained poor rendering',()=>{
 const a=createPerformanceAdvisor();let result;for(let i=0;i<119;i++)assert.equal(a.observe({elapsed:70,work:30,fps:30,preset:'balanced'}),null);
 result=a.observe({elapsed:70,work:30,fps:30,preset:'balanced'});assert.equal(result,'saver');a.reset();
 for(let i=0;i<240;i++)assert.equal(a.observe({elapsed:16.7,work:2,fps:30,preset:'balanced'}),null);
});

test('decorative rear wall keeps logical arena tap coordinates aligned',()=>{
 const bounds={left:10,top:20,width:360,height:308};
 assert.deepEqual(arenaPoint(bounds,190,68,96),{x:360,y:0});
 assert.deepEqual(arenaPoint(bounds,190,198,96),{x:360,y:260});
});

test('frame rate is independent of visual quality and defaults preserve old preferences',()=>{
 assert.equal(normalizeSettings({frameRate:120}).frameRate,null);
 assert.equal(normalizeSettings({frameRate:60}).frameRate,60);
 assert.equal(renderProfile({preset:'saver'}).fps,20);
 const p=renderProfile({preset:'balanced',frameRate:60});assert.equal(p.fps,60);assert.equal(p.qualityFps,30);assert.equal(p.scale,1);assert.equal(p.effectLimit,120);
 const q=renderProfile({preset:'high',frameRate:30});assert.equal(q.fps,30);assert.equal(q.qualityFps,60);assert.equal(q.scale,1.5);
 const s=renderProfile({preset:'saver',frameRate:60});assert.equal(s.fps,60);assert.equal(s.qualityFps,20);assert.equal(s.afterimages,false);
});

test('living menu defaults on for old and reduced-motion preferences and honors persistent opt-out',()=>{
 assert.equal(normalizeSettings(null).livingMenu,true);
 assert.equal(normalizeSettings({reducedMotion:true}).livingMenu,true);
 assert.equal(normalizeSettings({livingMenu:false}).livingMenu,false);
 assert.equal(normalizeSettings({livingMenu:'false'}).livingMenu,true);
});

test('ambient mode is a persistent opt-in',()=>{
 assert.equal(normalizeSettings(null).ambientMode,false);
 assert.equal(normalizeSettings({ambientMode:true}).ambientMode,true);
 assert.equal(normalizeSettings({ambientMode:'true'}).ambientMode,false);
});

test('news ticker motion is independent of combat motion and has its own opt-out',()=>{
 assert.equal(normalizeSettings({reducedMotion:true}).tickerMotion,true);
 assert.equal(normalizeSettings({tickerMotion:false,reducedMotion:false}).tickerMotion,false);
 assert.equal(normalizeSettings(null).tickerMotion,true);
});
