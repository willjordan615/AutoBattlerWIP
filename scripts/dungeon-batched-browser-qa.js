// Software WebGPU is a correctness gate, not hardware/mobile performance proof.
// Run on a real hardware browser separately for a GPU throughput claim.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createBrowserQaTraffic} from './browser-qa-traffic.js';
const traffic=createBrowserQaTraffic();let browser;
await mkdir('qa-artifacts',{recursive:true});
try{
 const fixture=await traffic.start('dungeon-batched');
 browser=await chromium.launch({channel:'chromium',headless:true,args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-dawn-features=allow_unsafe_apis']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(fixture.url+'/build.json');
 const kernel=await page.evaluate(async()=>{
  const {createCourse}=await import('/src/dungeon-course.js');
  const {packTargetFrame,cpuTargetBatch,STRIDE}=await import('/src/engine/batched-target-plan.js');
  const {createGpuTargetBatch}=await import('/src/browser/gpu-target-batch.js');
  const gpu=await createGpuTargetBatch(),rows=[];
  try{
   for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const n of [36,100,1500]){
    const run=createCourse(8127,{worldPreset:'benchmark'+n,benchmark,utilities:true});
    const frame=packTargetFrame(run.battle);
    if(!frame)throw Error('Frame ineligible');
    const start=performance.now(),cpu=cpuTargetBatch(frame),cpuMs=performance.now()-start;
    const before=performance.now(),actual=await gpu.compute(frame),gpuMs=performance.now()-before;
    const mismatch=actual.findIndex((v,i)=>v!==cpu[i]);
    rows.push({benchmark,n,cpuMs,gpuMs,mismatch,expected:cpu[mismatch],actual:actual[mismatch]});
    if(n===36){
     frame.data[STRIDE+2]=0;frame.data[2*STRIDE+2]=0;
     frame.data[3*STRIDE]=16000;frame.data[3*STRIDE+1]=16000;frame.data[4*STRIDE+3]=3;
     frame.data[3*STRIDE+13]=-2048;frame.data[4*STRIDE+20]=256;frame.data[3*STRIDE+10]=-512;
     const expected=cpuTargetBatch(frame),edge=await gpu.compute(frame);
     rows.push({benchmark,n,edge:true,mismatch:edge.findIndex((v,i)=>v!==expected[i])});
    }
   }
   return {adapter:gpu.adapter,rows};
  }finally{gpu.dispose();}
 });
 console.log('BATCH_KERNEL '+JSON.stringify(kernel));
 await writeFile('qa-artifacts/kernel.json',JSON.stringify(kernel,null,2));
 assert.ok(kernel.rows.every(r=>r.mismatch===-1),'CPU/GPU candidate mismatch');
 const rows=[];
 for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const n of [36,100,1500]){
  const data=await page.evaluate(async({benchmark,n})=>{
   const opts={worldPreset:'benchmark'+n,benchmark,workload:'balanced',utilities:true};
   const out=[];
   for(const mode of ['worker','batch-cpu','batch-gpu']){
    const worker=new Worker('/src/browser/dungeon-simulation-worker.js',{type:'module'});
    const request=m=>new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('Worker diagnostic timed out: '+mode)),180000);
     worker.onmessage=({data})=>{clearTimeout(timeout);data.kind==='error'?reject(Error(data.message)):resolve(data);};
     worker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};
     worker.postMessage(m);
    });
    try{
     const first=await request({kind:'start',room:-2,seed:8127,options:{...opts,planner:mode},active:false});
     worker.postMessage({kind:'ack',serial:first.serial});
     const warm=await request({kind:'step',ticks:1});
     worker.postMessage({kind:'ack',serial:warm.serial});
     const ticks=n===1500?2:6,start=performance.now(),last=await request({kind:'step',ticks});
     const elapsed=performance.now()-start;
     const state=JSON.stringify({tick:last.battle.tick,units:last.battle.units.map(u=>[u.id,u.owner,u.x,u.y,u.hp,u.focus,u.attack,u.cast,u.intent,u.effects]),summary:last.meta.summary});
     out.push({mode,n,benchmark,ticks,elapsed,tps:ticks*1000/elapsed,stepP95:last.p95,snapshotP95:last.snapshotP95,planner:last.planner,actualTicks:last.battle.tick,state,activity:last.meta.summary.benchmarkMetrics});
    }finally{worker.terminate();}
   }
   const equal=out[1].state===out[2].state;for(const row of out)delete row.state;
   return {rows:out,equal};
  },{benchmark,n});
  rows.push(data);console.log('BATCH_ENGINE '+JSON.stringify(data));await writeFile('qa-artifacts/engine.json',JSON.stringify(rows,null,2));
  assert.ok(data.equal,'CPU batch and GPU batch combat differ');
  for(const row of data.rows){assert.equal(row.actualTicks,row.ticks+1);assert.equal(row.activity.actors,n);}
  assert.equal(data.rows[1].planner.backend,'batch-cpu');assert.equal(data.rows[2].planner.backend,'webgpu');
  assert.ok(data.rows[1].planner.uses>0&&data.rows[2].planner.uses>0);
 }
 await page.goto(fixture.url+'/dungeon-lab.html');
 await page.waitForSelector('#execution');
 await page.locator('#room').selectOption('-2');
 await page.locator('#worldPreset').selectOption('benchmark100');
 await page.locator('#activeBenchmark').selectOption('ffa-distributed');
 await page.locator('#workload').selectOption('balanced');
 await page.locator('#execution').selectOption('batch-gpu');
 await page.locator('#jump').click();
 const field=page.locator('#field');
 await page.waitForFunction(()=>document.querySelector('#field').dataset.plannerBackend==='webgpu'&&Number(document.querySelector('#field').dataset.workerTick)>2,null,{timeout:60000});
 assert.equal(await field.getAttribute('data-execution'),'batch-gpu');
 await page.locator('#pause').click();
 await page.waitForTimeout(1000);const frozen=await field.getAttribute('data-worker-tick');
 await page.waitForTimeout(1000);assert.equal(await field.getAttribute('data-worker-tick'),frozen);
 await page.locator('#pause').click();
 await page.waitForFunction(t=>Number(document.querySelector('#field').dataset.workerTick)>Number(t),frozen,{timeout:30000});
 await page.screenshot({path:'qa-artifacts/batch-gpu-lab.png'});
 assert.deepEqual(errors,[]);traffic.verify();
}finally{await browser?.close();await traffic.closeAll();}
