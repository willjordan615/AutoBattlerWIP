import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createApp} from '../server/index.js';
const server=createApp();
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().includes('/glossary'))errors.push(r.status()+' '+r.url());});
 await page.goto(url+'/glossary.html');
 await page.waitForFunction(()=>Number(document.querySelector('#demo')?.dataset.tick)>5);
 await page.waitForFunction(()=>document.querySelector('#outcome')?.textContent.includes('Chain transferred'));
 assert.equal(await page.locator('#name').textContent(),'Chain');
 await page.locator('#pause').click();const tick=await page.locator('#demo').getAttribute('data-tick');
 await page.waitForTimeout(200);assert.equal(await page.locator('#demo').getAttribute('data-tick'),tick);
 await page.locator('#search').fill('Piercing');await page.locator('#entries button').filter({hasText:'Piercing'}).click();
 await page.locator('#replay').click();await page.waitForFunction(()=>document.querySelector('#outcome')?.textContent.includes('damage delivered'));
 await page.locator('#compare').click();assert.match(await page.locator('#outcome').textContent(),/Control/);
 await page.locator('#compare').click();await page.locator('#chassis').selectOption('bruiser');await page.waitForFunction(()=>document.querySelector('#outcome')?.textContent.includes('damage delivered'));
 await mkdir('qa-artifacts',{recursive:true});
 for(const [name,width,height] of [['small',360,640],['portrait',390,844],['landscape',844,390],['desktop',1366,768]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' no document horizontal overflow');
  const canvas=await page.locator('#demo').boundingBox();assert.ok(canvas.width>100&&canvas.height>100,name+' rendered canvas');
  await page.screenshot({path:'qa-artifacts/glossary-'+name+'.png',fullPage:true});
 }
 assert.deepEqual(errors,[]);console.log('Glossary browser playback, controls and four viewport checks passed');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
