// Optional Playwright diagnostic. Serve the checkout on loopback port 8040.
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';

const frames=JSON.parse(readFileSync(process.argv[2],'utf8'));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try{
 const page=await browser.newPage({viewport:{width:380,height:780}});
 const errors=[];
 page.on('pageerror',error=>errors.push(error));
 await page.route('**/api/guest',route=>route.fulfill({json:{}}));
 await page.addInitScript(()=>{
  window.EventSource=class {
   constructor(){window.channel=this;}
   addEventListener(){}
  };
 });
 await page.goto('http://127.0.0.1:8040/expedition.html');
 await page.waitForFunction(()=>!!window.channel?.onmessage);
 await page.evaluate(frames=>{
  let i=0;
  function push(){channel.onmessage({data:JSON.stringify(frames[i++%frames.length])});}
  push();setInterval(push,1000*4/30);
  window.samples=[];
  function frame(t){samples.push(t);requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
 },frames);
 const session=await page.context().newCDPSession(page);
 for(let i=0;i<4;i++){
  await page.waitForTimeout(4000);
  const stats=await page.evaluate(()=>{
   const a=samples.splice(0);
   return {fps:(a.length-1)*1000/(a.at(-1)-a[0]),resources:performance.getEntriesByType('resource').length,
    population:document.querySelector('#population').textContent};
  });
  await session.send('HeapProfiler.collectGarbage');
  const heap=await session.send('Runtime.getHeapUsage');
  console.log({...stats,heapBytes:heap.usedSize});
  if(errors.length)throw errors[0];
  if(!Number.isFinite(stats.fps)||!stats.population.startsWith('12 '))throw Error('Replay failed');
 }
}finally{await browser.close();}
