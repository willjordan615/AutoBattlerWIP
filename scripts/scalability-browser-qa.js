// Real browser module worker and main-thread fallback on the production static server.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createBrowserQaTraffic} from './browser-qa-traffic.js';
const traffic=createBrowserQaTraffic();let browser;
try{
 const fixture=await traffic.start('scale-lab');browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(fixture.url+'/scalability-lab.html');
 const field=page.locator('#field');
 await page.waitForFunction(()=>Number(document.querySelector('#field').dataset.tick)>5,null,{timeout:30000});
 assert.equal(await field.getAttribute('data-execution'),'worker');
 await page.locator('#population').selectOption('1000');
 await page.locator('#layout').selectOption('frontier');
 await page.locator('#start').click();
 await page.waitForFunction(()=>Number(document.querySelector('#field').dataset.residents)>900&&Number(document.querySelector('#field').dataset.tick)>2,null,{timeout:30000});
 assert.equal(await field.getAttribute('data-active-regions'),'4');
 await page.locator('#pause').click();
 await page.locator('#region').selectOption('4');
 await page.locator('#activate').click();
 await page.waitForFunction(()=>document.querySelector('#field').dataset.activeRegions==='5',null,{timeout:30000});
 assert.ok((await page.locator('#regionStatus').textContent()).includes('active'));
 await mkdir('qa-artifacts',{recursive:true});await page.screenshot({path:'qa-artifacts/scale-frontier.png'});
 await page.locator('#execution').selectOption('parallel2');await page.locator('#start').click();
 await page.waitForFunction(()=>document.querySelector('#field').dataset.execution==='parallel2'&&Number(document.querySelector('#field').dataset.tick)>2&&document.querySelector('#field').dataset.activeRegions==='4',null,{timeout:30000});
 await page.locator('#pause').click();await page.locator('#region').selectOption('4');await page.locator('#activate').click();
 await page.waitForFunction(()=>document.querySelector('#field').dataset.activeRegions==='5',null,{timeout:30000});
 await page.locator('#population').selectOption('12');await page.locator('#layout').selectOption('arena');await page.locator('#execution').selectOption('main');await page.locator('#start').click();
 await page.waitForFunction(()=>document.querySelector('#field').dataset.execution==='main'&&Number(document.querySelector('#field').dataset.tick)>5,null,{timeout:30000});
 assert.deepEqual(errors,[]);traffic.verify();await page.close();
}finally{await browser?.close();await traffic.closeAll();}
