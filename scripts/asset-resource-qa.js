// Repeatable resource audit. Metrics are proxies, not physical battery readings.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createBrowserQaTraffic} from './browser-qa-traffic.js';
import {navigateToReadyMenu} from './browser-menu-readiness.js';
const traffic=createBrowserQaTraffic();
const report={version:1,scenarios:[],notes:['RGBA estimates omit native overhead; JS heap excludes GPU and decoded images.','CDP GC is diagnostic only. CPU throttle is not a real Android power measurement.','Cold menu startup is measured unthrottled; repeated scene/resource cycles use 3x CPU throttle.']};
let browser;
const cycles=Math.max(3,Math.min(120,Number(process.env.ASSET_CYCLES)||6));

const percentile=(a,p)=>a.slice().sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))]||0;
async function cdpMetrics(cdp){const [{metrics},{usedSize,totalSize},dom]=await Promise.all([cdp.send('Performance.getMetrics'),cdp.send('Runtime.getHeapUsage'),cdp.send('Memory.getDOMCounters')]);return {heapUsed:usedSize,heapTotal:totalSize,...dom,...Object.fromEntries(metrics.filter(m=>['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','JSHeapUsedSize'].includes(m.name)).map(m=>[m.name,m.value]))};}
async function sample(page,ms=500){const frames=await page.evaluate(ms=>new Promise(resolve=>{const a=[];let start,prior;function frame(t){start??=t;if(prior!==undefined)a.push(t-prior);prior=t;if(t-start>=ms)resolve(a);else requestAnimationFrame(frame);}requestAnimationFrame(frame);}),ms);return {samples:frames.length,p50:percentile(frames,.5),p95:percentile(frames,.95),max:Math.max(0,...frames)};}
try{
 browser=await chromium.launch({headless:true});await mkdir('qa-artifacts',{recursive:true});
 for(const preset of ['balanced','saver']){
  const fixture=await traffic.start('resource-'+preset),url=fixture.url;
  const result={preset,cycles:[],cold:[]};report.scenarios.push(result);
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await context.addInitScript(preset=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset,theme:'standees',soundEnabled:false,musicEnabled:false}));},preset);
  for(const [route,ready] of [['armory.html','#play:enabled'],['dungeon-lab.html','#field[data-renderer=shared-arena]']]){
   const coldFixture=await traffic.start('resource-cold-'+preset+'-'+route);
   const cold=await context.newPage(),start=Date.now();
   await cold.goto(coldFixture.url+'/'+route);await cold.locator(ready).waitFor({state:'attached',timeout:20000});
   result.cold.push({route,entryMs:Date.now()-start});await cold.close();await traffic.close(coldFixture);
  }
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
  // Measure real cold boot independently; throttle the repeated in-game resource workload.
  const bootStart=Date.now();await navigateToReadyMenu(page,url+'/?assetQA=1',{artifact:'qa-artifacts/asset-menu-readiness.png'});result.menuBootMs=Date.now()-bootStart;
  await page.waitForFunction(()=>!!window.gameAssetQA,null,{timeout:30000});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:3});
  await page.evaluate(()=>window.originalArena=document.querySelector('#arena'));
  const checkpoint=async()=>{await cdp.send('HeapProfiler.collectGarbage');return {browser:await cdpMetrics(cdp),assets:await page.evaluate(()=>window.gameAssetQA.snapshot())};};
  result.baseline=await checkpoint();
  const enduranceStart=Date.now();
  for(let i=0;i<cycles;i++){
   const row={cycle:i+1};result.cycles.push(row);let start=Date.now();
   const armoryRect=await page.locator('#menuArena>#arena').boundingBox();const armoryUrl=page.url();const armoryTap=Date.now();await page.locator('#choices [data-art=armory]').click();
   const arm=page.locator('#armoryScenePanel');await arm.locator('#play').waitFor({state:'attached',timeout:30000});await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.armorySweep)===1,{},{timeout:30000});row.armoryTapToSettledMs=Date.now()-armoryTap;const outfit=arm.locator('[data-armory-group=outfit]'),body=arm.locator('[data-armory-group=body]'),adjust=arm.locator('.armory-fit-toggle'),rail=arm.locator('.armory-catalog-dock');
   assert.equal(await outfit.evaluate(e=>e.open),true);assert.equal(await body.evaluate(e=>e.open),false);
   const fitGroup=async group=>group.evaluate(e=>{const viewport=e.closest('.armory-selection-top').getBoundingClientRect(),items=[...e.querySelectorAll('.armory-cycle')];return {count:items.length,fullyVisible:items.every(item=>{const b=item.getBoundingClientRect();return b.top>=viewport.top-1&&b.bottom<=viewport.bottom+1&&b.left>=viewport.left-1&&b.right<=viewport.right+1;})};});
   const outfitFit=await fitGroup(outfit);assert.equal(outfitFit.count,3);assert.ok(outfitFit.fullyVisible,'Outfit cycles fit without scrolling');
   await arm.locator('[data-cycle-slot=head] [data-cycle-step="1"]').click();assert.equal(await arm.locator('[data-cycle-slot=head] [data-cycle-select]').getAttribute('aria-pressed'),'true');
   await body.locator('summary').click();await outfit.locator('.armory-cycles').waitFor({state:'hidden'});const bodyFit=await fitGroup(body);assert.equal(bodyFit.count,5);assert.ok(bodyFit.fullyVisible,'Body cycles fit without scrolling');
   await adjust.locator(':scope > summary').click();await rail.waitFor({state:'hidden'});await arm.locator('.armory-dpad').waitFor({state:'visible'});assert.equal(await adjust.evaluate(e=>getComputedStyle(e).backgroundImage),'none','Adjust has no filled panel');await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.armoryFitSweep)===1);await arm.locator('[data-adjust-step="1"]').click();assert.equal(await arm.locator('#adjustSlotLabel').textContent(),'Armor');
   await adjust.locator(':scope > summary').click();await rail.waitFor({state:'visible'});assert.equal(await body.evaluate(e=>e.open),true,'Closing Adjust restores the previous section');
   await adjust.locator(':scope > summary').click();await rail.waitFor({state:'hidden'});assert.ok((await adjust.boundingBox()).height<=140,'Collapsed adjustment tray remains shallow');await arm.locator('.armory-adjust-more > summary').click();await arm.locator('.armory-motion > summary').click();await arm.locator('#play:enabled').waitFor({timeout:30000});row.armoryMs=Date.now()-start;assert.equal(page.url(),armoryUrl);const expanded=await page.locator('#menuArena>#arena').boundingBox();assert.ok(expanded.width>=armoryRect.width-1&&expanded.height>=armoryRect.height-1,'Armory expands the original viewport');assert.equal(await page.evaluate(()=>document.querySelector('#menuArena>#arena')===window.originalArena),true);
   await arm.locator('#play').click();row.armoryFrame=await sample(page);await arm.locator('#armoryArenas').click();await arm.locator('#arenaCosmeticPreview[data-ready=true]').waitFor({state:'attached',timeout:30000});
   await page.waitForFunction(()=>{const c=document.querySelector('#menuArena>#arena');return c.dataset.armoryArena==='true'&&c.dataset.armoryArenaReady==='true'&&Number(c.dataset.armoryArenaSweep)===1;},{},{timeout:30000});
   const arenaView=await page.evaluate(()=>JSON.parse(document.querySelector('#menuArena>#arena').dataset.armoryVisibleRect));assert.ok(Math.abs(arenaView[2]/arenaView[3]-720/632)<.015,'Full arena uses its native aspect in the mounted viewport');
   assert.equal(await page.evaluate(()=>document.querySelector('#menuArena>#arena')===window.originalArena&&location.hash===''),true);
   assert.equal(await arm.locator('#arenaPreviewLayout').inputValue(),'0','Embedded preview starts with the actual courtyard layout');
   const armoryBack=Date.now();await arm.locator('a.armory-back').click();await page.waitForFunction(()=>!document.querySelector('#layout').dataset.armory&&!document.querySelector('#arena').dataset.sceneSummon);row.armoryBackToSettledMs=Date.now()-armoryBack;await page.waitForFunction(()=>location.hash==='');assert.equal(await page.evaluate(()=>document.querySelector('#menuArena>#arena')===window.originalArena),true);assert.deepEqual(await page.locator('#menuArena>#arena').boundingBox(),armoryRect);
   await page.locator('#choices [data-art=options]').click();start=Date.now();await page.getByRole('button',{name:/Dungeon Lab/}).click();
   const lab=page.locator('#sceneHost[data-scene=dungeon]');await lab.locator('#arena[data-renderer=shared-arena]').waitFor({timeout:30000});row.dungeonMs=Date.now()-start;
   assert.equal(await page.evaluate(()=>document.querySelector('#sceneHost').shadowRoot.querySelector('#arena')===window.originalArena),true);
   assert.equal(await page.evaluate(()=>window.gameAssetQA.cleanup('pressure').skipped),true);
   await lab.locator('#pause').click();await page.waitForTimeout(350);const idle=await page.evaluate(()=>window.originalArena.dataset.sceneDraws);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>window.originalArena.dataset.sceneDraws),idle,'paused lab performs no continuous drawing');await lab.locator('#pause').click();
   const before=await cdpMetrics(cdp);row.dungeonFrame=await sample(page,1000);const after=await cdpMetrics(cdp);row.dungeonCpuSeconds={task:after.TaskDuration-before.TaskDuration,script:after.ScriptDuration-before.ScriptDuration};
   await lab.locator('a').click();await lab.waitFor({state:'detached'});await page.waitForFunction(()=>location.hash===''&&document.querySelector('#layout').dataset.phase==='mode');
   assert.equal(await page.evaluate(()=>document.querySelector('#arena')===window.originalArena),true);
   row.warm=await checkpoint();const owners=row.warm.assets.owners;
   for(const cache of [owners.renderer.armory.frames,owners.renderer.armory.teams,owners.renderer.armory.skin,owners.renderer.armory.faces.derived,owners.renderer.terrain,owners.renderer.obstacles])assert.ok(cache.estimatedBytes<=cache.budgetBytes,'decoded raster budget');assert.ok(owners.vfx.estimatedBytes<=8*1048576,'global VFX budget');
   assert.equal(owners.scene.active,false);assert.equal(owners.scene.ownedCanvases,0);assert.ok(owners.renderer.armory.frames.entries<=256);assert.ok(owners.renderer.terrain.entries<=2);assert.ok(owners.renderer.obstacles.entries<=12);
   if(i===cycles-2){row.pressure=await page.evaluate(()=>window.gameAssetQA.cleanup('pressure','audit'));assert.equal(row.pressure.skipped,false);assert.deepEqual(row.pressure.errors,[]);assert.equal(row.pressure.after.owners.renderer.armory.frames.entries,0);assert.equal(row.pressure.after.owners.particlesGPU.initialized,false);}
  }
  result.elapsedMs=Date.now()-enduranceStart;
  result.final=await checkpoint();result.errors=errors;assert.deepEqual(errors,[]);await context.close();await traffic.close(fixture);
 }
 report.traffic=traffic.verify();
 console.log('Asset audit completed',JSON.stringify(report.scenarios.map(s=>({preset:s.preset,cycles:s.cycles.length,baselineHeap:s.baseline.browser.heapUsed,finalHeap:s.final.browser.heapUsed,armoryEntryMedian:percentile(s.cycles.map(x=>x.armoryMs),.5),dungeonEntryMedian:percentile(s.cycles.map(x=>x.dungeonMs),.5)}))));
}finally{await mkdir('qa-artifacts',{recursive:true});await writeFile('qa-artifacts/asset-resource-report.json',JSON.stringify(report,null,2));await browser?.close();await traffic.closeAll();}
