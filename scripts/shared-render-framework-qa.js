// Exercise the newly migrated consumers using actual production assets.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createBrowserQaTraffic} from './browser-qa-traffic.js';
import {navigateToReadyMenu} from './browser-menu-readiness.js';
const traffic=createBrowserQaTraffic();
let browser;
try{
 browser=await chromium.launch({headless:true});await mkdir('qa-artifacts',{recursive:true});
 const errors=[];
 for(const [preset,theme] of [['balanced','standees'],['saver','classic']]){
  const fixture=await traffic.start('dungeon-'+theme),url=fixture.url;
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({preset,theme})=>localStorage.setItem('ab-performance-v1',JSON.stringify({preset,theme,reducedMotion:false})),{preset,theme});
  await page.goto(url+'/dungeon-lab.html?diagnostics=1');
  await page.waitForFunction(()=>Number(document.querySelector('#field').dataset.tick)>15,null,{timeout:20000});
  const field=page.locator('#field');
  assert.equal(await field.getAttribute('data-renderer'),'shared-arena');
  assert.equal(await field.getAttribute('data-execution'),'compiled-reference');
  assert.equal(await field.getAttribute('data-planner-backend'),'compiled-reference');
  for(const selector of ['#rateTps','#rateFps','#livePopulation','#jump','#worldZoom','#stressDemo']){const bounds=await page.locator(selector).boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=844,selector+' fits portrait');}
  assert.equal(await field.getAttribute('data-illustrated'),String(theme==='standees'));
  if(theme==='standees')await page.waitForFunction(()=>document.querySelector('#field').dataset.armoryReady==='true',null,{timeout:20000});
  const backing=await field.evaluate(c=>[c.width,c.height]);assert.deepEqual(backing,theme==='standees'?[720,632]:[540,390]);
  const before=await field.evaluate(c=>c.toDataURL());await page.waitForFunction(before=>document.querySelector('#field').toDataURL()!==before,before);
  await page.screenshot({path:'qa-artifacts/dungeon-'+theme+'.png'});
  await page.locator('#pause').click();await page.waitForTimeout(300);const tick=await field.getAttribute('data-tick');await page.waitForTimeout(300);assert.equal(await field.getAttribute('data-tick'),tick);
  await page.locator('#room').selectOption('3');await page.locator('#jump').click();await page.waitForFunction(()=>Number(document.querySelector('#field').dataset.tick)>5);
  await page.setViewportSize({width:844,height:390});await page.screenshot({path:'qa-artifacts/dungeon-gallery-'+theme+'.png'});
  await page.close();await traffic.close(fixture);
 }
 const standalone=await traffic.start('standalone-armory');
 const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(standalone.url+'/armory.html#arenas');
 const preview=page.locator('#arenaCosmeticPreview[data-ready=true]');
 await preview.waitFor({timeout:20000});assert.equal(await preview.getAttribute('data-renderer'),'shared-arena');
 assert.deepEqual(await preview.evaluate(c=>[c.width,c.height]),[720,632]);
 const before=await preview.evaluate(c=>c.toDataURL());
 await page.locator('#arenaPreviewLayout').selectOption('0');await page.waitForFunction(before=>document.querySelector('#arenaCosmeticPreview').toDataURL()!==before,before);
 await page.screenshot({path:'qa-artifacts/shared-armory-arena.png'});
 await page.locator('#armoryFighters').click();assert.ok(await page.locator('#preview').isVisible());
 await page.screenshot({path:'qa-artifacts/shared-armory-fighter.png'});await page.close();await traffic.close(standalone);
 const shell=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});shell.on('pageerror',e=>errors.push(e.message));
 await shell.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',reducedMotion:true}));});
 const publicFixture=await traffic.start('public-menu');
 const publicShell=await browser.newPage({viewport:{width:390,height:844}});publicShell.on('pageerror',e=>errors.push(e.message));await publicShell.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('ab-share-draft-stats-v1','no');});await navigateToReadyMenu(publicShell,publicFixture.url,{artifact:'qa-artifacts/public-menu-readiness.png'});await publicShell.locator('#choices [data-art=solo]').click();
 await publicShell.locator('#dungeonPreview').click();
 const publicDungeon=publicShell.locator('#sceneHost[data-scene=dungeon]'),publicArena=publicDungeon.locator('#arena');
 await publicArena.waitFor({timeout:30000});
 assert.deepEqual(await publicDungeon.locator('#execution option').evaluateAll(rows=>rows.map(o=>o.value)),['compiled-reference','worker']);
 assert.equal(await publicDungeon.locator('#previewAdvanced').evaluate(e=>e.open),false);
 await publicDungeon.locator('#activeBenchmark').selectOption('ffa-distributed');
 await publicDungeon.locator('#worldPreset').selectOption('benchmark36');
 await publicDungeon.locator('#jump').click();
 const waitFFA=(mode,n,tick)=>publicShell.waitForFunction(({mode,n,tick})=>{
  const d=document.querySelector('#sceneHost')?.shadowRoot?.querySelector('#arena')?.dataset;
  return d?.benchmark===mode&&Number(d.ownerCount)===n&&Number(d.actorCount)===n&&Number(d.tick)>=tick&&d.renderer==='shared-arena'&&d.plannerBackend==='compiled-reference'&&!d.workerError;
 },{mode,n,tick},{timeout:90000});
 await waitFFA('ffa-distributed',36,3);
 assert.equal(await publicArena.getAttribute('data-execution'),'compiled-reference');
 await publicDungeon.locator('#stressDemo').click();
 await waitFFA('ffa-concentrated',1500,1);
 assert.equal(await publicArena.getAttribute('data-execution'),'compiled-reference');
 assert.equal(await publicArena.getAttribute('data-overview-detail'),'tokens');
 assert.ok(Number(await publicArena.getAttribute('data-overview-tokens'))>=1490,'FFA overview renders the living population');
 await publicShell.screenshot({path:'qa-artifacts/public-ffa-overview.png'});
 await publicDungeon.locator('a[href="./"]').click();await publicDungeon.waitFor({state:'detached'});
 await publicShell.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='start');
 await publicShell.locator('#restart').click();await publicShell.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='mode');
 await publicShell.locator('#choices [data-art=options]').click();assert.equal(await publicShell.getByRole('button',{name:/Dungeon Lab/}).count(),0,'developer tool absent from public Options');assert.equal(await publicShell.locator('#sceneHost').count(),0);await publicShell.close();await traffic.close(publicFixture);
 const embedded=await traffic.start('embedded-armory-and-dungeon');
 await navigateToReadyMenu(shell,embedded.url+'/?assetQA=1',{artifact:'qa-artifacts/shared-menu-readiness.png'});
 // Simulate the reported Android failure: detached canvas backing pixels vanish,
 // but cached JS objects survive. Exercise the real resume path and rendered sources.
 await shell.evaluate(()=>{
  const original=CanvasRenderingContext2D.prototype.drawImage,arena=document.querySelector('#arena');
  const terrain=new Set(),frames=new Set();
  window.resumeProbe={original,terrain,frames};
  CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
   if(this.canvas===arena&&source instanceof HTMLCanvasElement){
    if(source.width===128&&source.height===144)frames.add(source);
    else if(source.width>=400&&Math.abs(source.width/source.height-720/632)<.01)terrain.add(source);
   }
   return original.call(this,source,...args);
  };
 });
 await shell.waitForFunction(()=>window.resumeProbe.terrain.size>0&&window.resumeProbe.frames.size>0);
 const recovery=await shell.evaluate(()=>{
  const {original,terrain,frames}=window.resumeProbe,arena=document.querySelector('#arena');
  const oldTerrain=new Set(terrain),oldFrames=new Set(frames),oldTick=arena.dataset.renderedTick;
  const realNow=Date.now,hiddenDescriptor=Object.getOwnPropertyDescriptor(document,'hidden');
  let hidden=true,clock=realNow();
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
  Date.now=()=>clock;
  try{
   document.dispatchEvent(new Event('visibilitychange'));
   for(const c of [...oldTerrain,...oldFrames])c.width=c.width;
   terrain.clear();frames.clear();
   clock+=11000;hidden=false;
   document.dispatchEvent(new Event('visibilitychange'));
   const painted=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0);
   return {terrain:[...terrain].some(c=>!oldTerrain.has(c)&&painted(c)),fighter:[...frames].some(c=>!oldFrames.has(c)&&painted(c)),sameTick:arena.dataset.renderedTick===oldTick,sameCanvas:arena===document.querySelector('#arena')};
  }finally{
   Date.now=realNow;
   if(hiddenDescriptor)Object.defineProperty(document,'hidden',hiddenDescriptor);else delete document.hidden;
   CanvasRenderingContext2D.prototype.drawImage=original;delete window.resumeProbe;
  }
 });
 assert.deepEqual(recovery,{terrain:true,fighter:true,sameTick:true,sameCanvas:true},'suspension repaints lost cached art without resetting the menu encounter');
 await shell.screenshot({path:'qa-artifacts/mobile-raster-resume.png'});
 await shell.evaluate(()=>{window.originalArena=document.querySelector('#arena');window.navigationIdentity={};});
 const identity=()=>shell.evaluate(()=>!!window.navigationIdentity&&window.originalArena===document.querySelector('#arena'));
 await shell.locator('#choices [data-art=armory]').click();
 const host=shell.locator('#armoryScenePanel');await host.locator('#play').waitFor({state:'attached',timeout:20000});
 await shell.waitForFunction(()=>Number(document.querySelector('#arena').dataset.armorySweep)===1);
 assert.equal(await shell.evaluate(()=>document.querySelector('#decision').inert),true);
 assert.ok(await identity(),'Armory uses the original game canvas');
 await host.locator('.armory-fit-toggle > summary').click();
 await host.locator('.armory-adjust-more > summary').click();
 await host.locator('.armory-motion > summary').click();
 await host.locator('#play:enabled').waitFor({timeout:20000});
 const menuTick=await shell.evaluate(()=>window.originalArena.dataset.renderedTick);
 await host.locator('#play').click();await shell.waitForFunction(()=>Number(document.querySelector('#armoryScenePanel').shadowRoot.querySelector('#scrub').value)>5);
 assert.equal(await shell.evaluate(()=>window.originalArena.dataset.renderedTick),menuTick,'menu simulation suspended while Armory clip plays');
 await host.locator('#armoryArenas').click();await host.locator('#arenaCosmeticPreview[data-ready=true]').waitFor({state:'attached'});
 await shell.waitForFunction(()=>{const c=document.querySelector('#arena');return c.dataset.armoryArenaReady==='true'&&Number(c.dataset.armoryArenaSweep)===1;});
 await shell.screenshot({path:'qa-artifacts/embedded-armory.png'});
 await host.locator('a.armory-back').click();await host.waitFor({state:'detached'});assert.ok(await identity());assert.equal(await shell.locator('#decision').evaluate(e=>e.inert),false);
 await shell.waitForFunction(()=>location.hash==='');
 await shell.locator('#choices [data-art=options]').click();
 await shell.getByRole('button',{name:/Dungeon Lab/}).click();
 const dungeon=shell.locator('#sceneHost[data-scene=dungeon]');await dungeon.locator('#arena[data-renderer=shared-arena]').waitFor({timeout:20000});
 assert.equal(await shell.evaluate(()=>document.querySelector('#sceneHost').shadowRoot.querySelector('#arena')===window.originalArena),true,'Dungeon Lab uses original game canvas');
 await shell.waitForFunction(()=>Number(window.originalArena.dataset.tick)>15);await shell.screenshot({path:'qa-artifacts/embedded-dungeon.png'});
 await shell.setViewportSize({width:844,height:390});await shell.screenshot({path:'qa-artifacts/embedded-dungeon-landscape.png'});
 await dungeon.locator('a').click();await dungeon.waitFor({state:'detached'});assert.ok(await identity());
 await shell.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='mode');
 await shell.close();
 traffic.verify();assert.deepEqual(errors,[]);console.log('Shared render framework browser QA passed');
}finally{await browser?.close();await traffic.closeAll();}
