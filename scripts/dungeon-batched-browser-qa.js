// Software WebGPU is a correctness gate, not hardware/mobile performance proof.
// Run on a real hardware browser separately for a GPU throughput claim.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createBrowserQaTraffic} from './browser-qa-traffic.js';
const traffic=createBrowserQaTraffic();let browser;
await mkdir('qa-artifacts',{recursive:true});
try{
 const fixture=await traffic.start('dungeon-batched-kernel');
 browser=await chromium.launch({channel:'chromium',headless:true,args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-dawn-features=allow_unsafe_apis']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(fixture.url+'/build.json');
 const kernel=await page.evaluate(async()=>{
  const {createCourse}=await import('/src/dungeon-course.js');
  const {packTargetFrame,cpuTargetBatch,STRIDE}=await import('/src/engine/batched-target-plan.js');
  const {packMovementFrame,cpuMovementBatch,FIELD_ROW}=await import('/src/engine/batched-movement-field.js');
  const {createGpuTargetBatch}=await import('/src/browser/gpu-target-batch.js');
  const gpu=await createGpuTargetBatch(undefined,{movement:true}),rows=[];
  try{
   for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const n of [36,100,1500]){
    const run=createCourse(8127,{worldPreset:'benchmark'+n,benchmark,utilities:true});
    const frame=packTargetFrame(run.battle);
    if(!frame)throw Error('Frame ineligible');
    const start=performance.now(),cpu=cpuTargetBatch(frame),cpuMs=performance.now()-start;
    const before=performance.now(),actual=await gpu.compute(frame),gpuMs=performance.now()-before;
    const mismatch=actual.findIndex((v,i)=>v!==cpu[i]);
    rows.push({benchmark,n,cpuMs,gpuMs,mismatch,expected:cpu[mismatch],actual:actual[mismatch]});
    frame.movement=packMovementFrame(run.battle,frame);if(!frame.movement)throw Error('Movement geometry ineligible');
    const fieldStart=performance.now(),expectedField=cpuMovementBatch(frame.movement),fieldCpuMs=performance.now()-fieldStart;
    const combinedStart=performance.now(),combined=await gpu.compute(frame),combinedGpuMs=performance.now()-combinedStart;
    rows.push({benchmark,n,full:true,fieldCpuMs,combinedGpuMs,mismatch:combined.field.findIndex((v,i)=>v!==expectedField[i]),targetMismatch:combined.targets.findIndex((v,i)=>v!==cpu[i])});
    if(n===36){
     frame.data[STRIDE+2]=0;frame.data[2*STRIDE+2]=0;
     frame.data[3*STRIDE]=16000;frame.data[3*STRIDE+1]=16000;frame.data[4*STRIDE+3]=3;
     frame.data[3*STRIDE+13]=-2048;frame.data[4*STRIDE+20]=256;frame.data[3*STRIDE+10]=-512;
     frame.movement.data[FIELD_ROW+2]=0;frame.movement.data[2*FIELD_ROW+15]=0;frame.movement.data[2*FIELD_ROW+2]=0;
     // Exercise moving forecasts, stasis crowd pressure, and rectangle LOS.
     frame.movement.data[3*FIELD_ROW+8]+=30;frame.movement.data[3*FIELD_ROW+10]+=48;
     const expected=cpuTargetBatch(frame),edgeField=cpuMovementBatch(frame.movement),edge=await gpu.compute(frame);
     rows.push({benchmark,n,edge:true,mismatch:edge.targets.findIndex((v,i)=>v!==expected[i]),fieldMismatch:edge.field.findIndex((v,i)=>v!==edgeField[i])});
    }
   }
   return {adapter:gpu.adapter,rows};
  }finally{gpu.dispose();}
 });
 console.log('BATCH_KERNEL '+JSON.stringify(kernel));
 await writeFile('qa-artifacts/kernel.json',JSON.stringify(kernel,null,2));
 assert.ok(kernel.rows.every(r=>r.mismatch===-1&&(r.targetMismatch===undefined||r.targetMismatch===-1)&&(r.fieldMismatch===undefined||r.fieldMismatch===-1)),'CPU/GPU kernel mismatch');
 const rows=[];
 for(const benchmark of ['ffa-concentrated','ffa-distributed'])for(const n of [36,100,1500]){
  const scenario=await traffic.start('dungeon-batched-'+benchmark+'-'+n);
  await page.goto(scenario.url+'/build.json');
  const measure=modes=>page.evaluate(async({benchmark,n,modes})=>{
   const opts={worldPreset:'benchmark'+n,benchmark,workload:'balanced',utilities:true};
   const out=[];
   for(const mode of modes){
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
   for(const row of out){row.stateHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.state))),v=>v.toString(16).padStart(2,'0')).join('');delete row.state;}
   return out;
  },{benchmark,n,modes});
  const original=await measure(['worker','batch-cpu','batch-gpu','batch-full-cpu','batch-full-gpu']);
  const second=await traffic.start('dungeon-adaptive-'+benchmark+'-'+n);
  await page.goto(second.url+'/build.json');
  const adaptive=await measure(n===1500?['batch-adaptive-cpu','batch-parallel-cpu']:['batch-adaptive-cpu','batch-parallel-cpu','batch-staggered-cpu']);
  let compiled=[];
  if(n!==1500){
   const third=await traffic.start('dungeon-compiled-'+benchmark+'-'+n);
   await page.goto(third.url+'/build.json');
   compiled=await measure(['compiled-reference','batch-compiled-cpu']);
   assert.equal(compiled[0].planner.backend,'compiled-reference');
   assert.equal(compiled[1].planner.backend,'batch-compiled-cpu');
   assert.equal(compiled[0].stateHash,original[0].stateHash,'Compiled geometry changed reference AI');
   assert.equal(compiled[1].stateHash,adaptive[0].stateHash,'Compiled geometry changed adaptive AI');
  }
  const data={rows:[...original,...adaptive,...compiled],equal:original[1].stateHash===original[2].stateHash,fullEqual:original[3].stateHash===original[4].stateHash};
  assert.ok(adaptive.slice(0,2).every(row=>row.stateHash===original[3].stateHash),'Adaptive or parallel CPU changed exact combat trace');
  assert.equal(adaptive[0].planner.backend,'batch-adaptive-cpu');
  assert.ok(['batch-adaptive-cpu','batch-parallel-cpu'].includes(adaptive[1].planner.backend));
  if(n===100){assert.equal(adaptive[1].planner.backend,'batch-parallel-cpu');assert.ok(adaptive[1].planner.workerTargetRows+adaptive[1].planner.workerFieldCells>0);}
  assert.ok(adaptive[0].planner.fieldCellsComputed<adaptive[0].planner.fieldRows,'No lazy cells saved');
  if(adaptive[2])assert.equal(adaptive[2].planner.backend,'batch-staggered-cpu');
  rows.push(data);console.log('BATCH_ENGINE '+JSON.stringify(data));await writeFile('qa-artifacts/engine.json',JSON.stringify(rows,null,2));
  assert.ok(data.equal&&data.fullEqual,'CPU batch and GPU batch combat differ');
  for(const row of data.rows){assert.equal(row.actualTicks,row.ticks+1);assert.equal(row.activity.actors,n);}
  assert.equal(data.rows[1].planner.backend,'batch-cpu');assert.equal(data.rows[2].planner.backend,'webgpu');
  assert.ok(data.rows[1].planner.uses>0&&data.rows[2].planner.uses>0);
  assert.equal(data.rows[3].planner.backend,'batch-full-cpu');assert.equal(data.rows[4].planner.backend,'webgpu-full');
  assert.ok(data.rows[3].planner.fieldSweeps>0&&data.rows[4].planner.fieldSweeps>0);
 }
 const ui=await traffic.start('dungeon-batched-ui');
 await page.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-performance-v1','yes');});
 await page.goto(ui.url+'/dungeon-lab.html?diagnostics=1');
 await page.locator('#previewAdvanced > summary').click();
 await page.waitForSelector('#execution');
 await page.locator('#room').selectOption('-2');
 await page.locator('#worldPreset').selectOption('benchmark100');
 await page.locator('#activeBenchmark').selectOption('ffa-distributed');
 await page.locator('#workload').selectOption('balanced');
 await page.locator('#execution').selectOption('batch-full-gpu');
 const uploaded=page.waitForResponse(r=>r.url().endsWith('/api/playtest/dungeon-benchmark')&&r.request().postDataJSON()?.backend==='webgpu-full',{timeout:90000});
 await page.locator('#jump').click();
 const field=page.locator('#field');
 await page.waitForFunction(()=>document.querySelector('#field').dataset.plannerBackend==='webgpu-full'&&Number(document.querySelector('#field').dataset.workerTick)>2,null,{timeout:60000});
 assert.equal(await field.getAttribute('data-execution'),'batch-full-gpu');
 const receipt=await uploaded;assert.equal(receipt.status(),200);const measured=receipt.request().postDataJSON();
 assert.equal(measured.actors,100);assert.equal(measured.requested,'batch-full-gpu');assert.ok(measured.frames>0&&measured.ms>=5000);
 console.log('BATCH_TELEMETRY '+JSON.stringify({accepted:true,actors:measured.actors,backend:measured.backend}));
 await page.locator('#pause').click();
 await page.waitForTimeout(1000);const frozen=await field.getAttribute('data-worker-tick');
 await page.waitForTimeout(1000);assert.equal(await field.getAttribute('data-worker-tick'),frozen);
 await page.locator('#pause').click();
 await page.waitForFunction(t=>Number(document.querySelector('#field').dataset.workerTick)>Number(t),frozen,{timeout:30000});
 await page.screenshot({path:'qa-artifacts/batch-gpu-lab.png'});
 const adaptiveUi=await traffic.start('dungeon-adaptive-ui');
 await page.goto(adaptiveUi.url+'/dungeon-lab.html?diagnostics=1');
 await page.locator('#previewAdvanced > summary').click();
 await page.waitForSelector('#execution');
 await page.locator('#room').selectOption('-2');
 await page.locator('#worldPreset').selectOption('benchmark100');
 await page.locator('#activeBenchmark').selectOption('ffa-distributed');
 await page.locator('#workload').selectOption('balanced');
 await page.locator('#execution').selectOption('batch-adaptive-cpu');
 const adaptiveUpload=page.waitForResponse(r=>r.url().endsWith('/api/playtest/dungeon-benchmark')&&r.request().postDataJSON()?.backend==='batch-adaptive-cpu',{timeout:90000});
 await page.locator('#jump').click();
 const adaptiveReceipt=await adaptiveUpload;assert.equal(adaptiveReceipt.status(),200);
 assert.equal(adaptiveReceipt.request().postDataJSON().requested,'batch-adaptive-cpu');
 const compiledUi=await traffic.start('dungeon-compiled-ui');
 await page.goto(compiledUi.url+'/dungeon-lab.html?diagnostics=1');
 await page.locator('#previewAdvanced > summary').click();
 await page.waitForSelector('#execution');
 await page.locator('#room').selectOption('-2');
 await page.locator('#worldPreset').selectOption('benchmark100');
 await page.locator('#activeBenchmark').selectOption('ffa-distributed');
 await page.locator('#workload').selectOption('balanced');
 await page.locator('#execution').selectOption('batch-compiled-cpu');
 const compiledUpload=page.waitForResponse(r=>r.url().endsWith('/api/playtest/dungeon-benchmark')&&r.request().postDataJSON()?.backend==='batch-compiled-cpu',{timeout:90000});
 await page.locator('#jump').click();
 const compiledReceipt=await compiledUpload;assert.equal(compiledReceipt.status(),200);
 assert.equal(compiledReceipt.request().postDataJSON().requested,'batch-compiled-cpu');
 const defaultUi=await traffic.start('dungeon-default-compiled-ui');
 const normalRequests=[];const trackDefault=r=>normalRequests.push(new URL(r.url()).pathname);
 page.on('request',trackDefault);
 await page.goto(defaultUi.url+'/dungeon-lab.html');
 await page.waitForFunction(()=>document.querySelector('#field').dataset.plannerBackend==='compiled-reference'&&Number(document.querySelector('#field').dataset.workerTick)>2,null,{timeout:60000});
 page.off('request',trackDefault);
 assert.ok(!normalRequests.some(p=>p.endsWith('/dungeon-target-planner.js')||p.endsWith('/gpu-target-batch.js')||p.endsWith('/gpu-movement-field.js')||p.endsWith('/dungeon-planning-pool.js')),'normal exact worker must not load retired experimental planners');
 assert.equal(await page.locator('#field').getAttribute('data-actor-count'),'100');
 assert.equal(await page.locator('#activeBenchmark').inputValue(),'ffa-distributed');
 assert.deepEqual(await page.locator('#execution option').evaluateAll(rows=>rows.map(o=>o.value)),['compiled-reference','worker']);
 assert.equal(await page.locator('#previewAdvanced').evaluate(e=>e.open),false);
 for(const selector of ['#rateTps','#rateFps','#livePopulation','#worldZoom','#jump','#stressDemo']){const bounds=await page.locator(selector).boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=844,selector+' visible in portrait');}
 await page.locator('#previewAdvanced > summary').click();
 await page.locator('#execution').selectOption('worker');await page.locator('#jump').click();
 await page.waitForFunction(()=>document.querySelector('#field').dataset.execution==='worker'&&Number(document.querySelector('#field').dataset.workerTick)>2,null,{timeout:60000});
 await page.locator('#execution').selectOption('compiled-reference');
 await page.locator('#room').selectOption('-3');await page.locator('#jump').click();
 await page.waitForFunction(()=>document.querySelector('#field').dataset.plannerBackend==='compiled-reference'&&Number(document.querySelector('#field').dataset.workerTick)>2,null,{timeout:60000});
 await page.locator('#previewAdvanced > summary').click();
 await page.setViewportSize({width:844,height:390});
 await page.screenshot({path:'qa-artifacts/dungeon-lab-compiled-landscape.png'});
 assert.deepEqual(errors,[]);traffic.verify();
}finally{await browser?.close();await traffic.closeAll();}
