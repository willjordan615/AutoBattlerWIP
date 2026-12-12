// One hour of fixed engine time, not one hour of sleeping. Real browser and
// production scene logic, but deliberately sampled draws (not a frame-rate test).
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../server/index.js';
const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const seconds=Math.max(60,Math.min(7200,Number(process.env.VIRTUAL_SECONDS)||3600)),preset=process.env.ENDURANCE_PRESET==='saver'?'saver':'balanced';
const report={preset,targetSimulationSeconds:seconds,workloads:[],notes:['Fixed simulation ticks, sampled real draws, normal draft and cleanup paths. Cinematic waits omitted.','Wall duration is execution cost; sampled render work is not real-time FPS or battery energy. No network match workload.']};
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(preset=>{for(const [key,value] of Object.entries({'ab-beta-statistics-notice-v1':'yes','ab-tutorial-invited-v1':'yes','autobattler-share-playtest-v2':'no','autobattler-share-performance-v1':'no','ab-share-draft-stats-v1':'no'}))localStorage.setItem(key,value);localStorage.setItem('ab-performance-v1',JSON.stringify({preset,theme:'standees',livingMenu:true,soundEnabled:false,musicEnabled:false}));},preset);
 const cdp=await page.context().newCDPSession(page);
 await page.goto(url+'/?assetQA=1');await page.waitForFunction(()=>window.gameAssetQA?.endurance&&Number(document.querySelector('#arena').dataset.renderedTick)>0,null,{timeout:30000});
 await page.evaluate(()=>{window.originalArena=document.querySelector('#arena');window.gameAssetQA.endurance.begin(8127);});
 const checkpoint=async()=>{await cdp.send('HeapProfiler.collectGarbage');const [{usedSize},dom,assets]=await Promise.all([cdp.send('Runtime.getHeapUsage'),cdp.send('Memory.getDOMCounters'),page.evaluate(()=>window.gameAssetQA.snapshot())]);const o=assets.owners;
 for(const c of [o.renderer.armory.frames,o.renderer.armory.teams,o.renderer.armory.skin,o.renderer.armory.faces.derived,o.renderer.terrain,o.renderer.obstacles])assert.ok(c.estimatedBytes<=c.budgetBytes,'raster budget exceeded');
 assert.ok(o.vfx.estimatedBytes<=8*1048576,'VFX budget exceeded');assert.equal(await page.evaluate(()=>document.querySelector('#arena')===window.originalArena),true);
 return {heapUsed:usedSize,...dom,assets};};
 const step=await page.evaluate(()=>window.gameAssetQA.endurance.stepSeconds);
 report.baseline=await checkpoint();const start=Date.now();let totalTicks=0;
 for(const scene of ['menu','solo']){
  const target=Math.round(seconds/2/step),entry={scene,ticks:0,draws:0,rounds:0,matches:0,restarts:0,checkpoints:[]};report.workloads.push(entry);const began=Date.now();let lastCheckpoint=0;
  while(entry.ticks<target){
   const batch=Math.min(900,target-entry.ticks);
   const v=await page.evaluate(({scene,batch})=>window.gameAssetQA.endurance.advance(scene,batch,30),{scene,batch});assert.equal(v.ticks,batch);
   for(const k of ['ticks','draws','rounds','matches','restarts'])entry[k]+=v[k]||0;
   if((entry.ticks-lastCheckpoint)*step>=300||entry.ticks===target){lastCheckpoint=entry.ticks;entry.checkpoints.push({simulationSeconds:entry.ticks*step,...await checkpoint()});}
  }
  entry.wallSeconds=(Date.now()-began)/1000;entry.simulationSeconds=entry.ticks*step;totalTicks+=entry.ticks;console.log('Virtual workload',JSON.stringify({scene,simulationSeconds:entry.simulationSeconds,wallSeconds:entry.wallSeconds,rounds:entry.rounds,matches:entry.matches,restarts:entry.restarts,draws:entry.draws}));
 }
 await page.evaluate(()=>window.gameAssetQA.endurance.end());
 report.final=await checkpoint();report.simulationSeconds=totalTicks*step;report.wallSeconds=(Date.now()-start)/1000;report.speedup=report.simulationSeconds/Math.max(.001,report.wallSeconds);
 assert.ok(report.simulationSeconds>=seconds-step);assert.ok(report.workloads[1].rounds>0);assert.deepEqual(errors,[]);
 console.log('Virtual endurance complete',JSON.stringify({simulationSeconds:report.simulationSeconds,wallSeconds:report.wallSeconds,speedup:report.speedup,baselineHeap:report.baseline.heapUsed,finalHeap:report.final.heapUsed}));
}finally{await mkdir('qa-artifacts',{recursive:true});await writeFile('qa-artifacts/virtual-endurance-report.json',JSON.stringify(report,null,2));await browser?.close();await new Promise(r=>server.close(r));}
