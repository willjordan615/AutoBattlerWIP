// Exercise the newly migrated consumers using actual production assets.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../server/index.js';
const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});await mkdir('qa-artifacts',{recursive:true});
 const errors=[];
 for(const [preset,theme] of [['balanced','standees'],['saver','classic']]){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({preset,theme})=>localStorage.setItem('ab-performance-v1',JSON.stringify({preset,theme,reducedMotion:false})),{preset,theme});
  await page.goto(url+'/dungeon-lab.html');
  await page.waitForFunction(()=>Number(document.querySelector('#field').dataset.tick)>15,null,{timeout:20000});
  const field=page.locator('#field');
  assert.equal(await field.getAttribute('data-renderer'),'shared-arena');
  assert.equal(await field.getAttribute('data-illustrated'),String(theme==='standees'));
  if(theme==='standees')await page.waitForFunction(()=>document.querySelector('#field').dataset.armoryReady==='true',null,{timeout:20000});
  const backing=await field.evaluate(c=>[c.width,c.height]);assert.deepEqual(backing,theme==='standees'?[720,632]:[540,390]);
  const before=await field.evaluate(c=>c.toDataURL());await page.waitForFunction(before=>document.querySelector('#field').toDataURL()!==before,before);
  await page.screenshot({path:'qa-artifacts/dungeon-'+theme+'.png'});
  await page.locator('#pause').click();const tick=await field.getAttribute('data-tick');await page.waitForTimeout(300);assert.equal(await field.getAttribute('data-tick'),tick);
  await page.locator('#room').selectOption('3');await page.locator('#jump').click();await page.waitForFunction(()=>Number(document.querySelector('#field').dataset.tick)>5);
  await page.setViewportSize({width:844,height:390});await page.screenshot({path:'qa-artifacts/dungeon-gallery-'+theme+'.png'});
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'/armory.html#arenas');
 const preview=page.locator('#arenaCosmeticPreview[data-ready=true]');
 await preview.waitFor({timeout:20000});assert.equal(await preview.getAttribute('data-renderer'),'shared-arena');
 assert.deepEqual(await preview.evaluate(c=>[c.width,c.height]),[720,632]);
 const before=await preview.evaluate(c=>c.toDataURL());
 await page.locator('#arenaPreviewLayout').selectOption('0');await page.waitForFunction(before=>document.querySelector('#arenaCosmeticPreview').toDataURL()!==before,before);
 await page.screenshot({path:'qa-artifacts/shared-armory-arena.png'});
 await page.locator('#armoryFighters').click();assert.ok(await page.locator('#preview').isVisible());
 await page.screenshot({path:'qa-artifacts/shared-armory-fighter.png'});await page.close();
 assert.deepEqual(errors,[]);console.log('Shared render framework browser QA passed');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
