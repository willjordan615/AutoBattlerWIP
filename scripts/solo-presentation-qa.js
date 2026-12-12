// Focused real-browser test of the shared first-draft presentation.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../server/index.js';
const server=createApp();
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 await mkdir('qa-artifacts',{recursive:true});
 const errors=[];
 const phase=(p,key)=>p.waitForFunction(key=>document.querySelector('#layout').dataset.phase===key,key,{timeout:30000});
 async function open(){
  const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',reducedMotion:false}));});
  await p.goto(url);
  await phase(p,'mode');
  await p.waitForFunction(()=>Number(document.querySelector('#arena').dataset.renderedTick)>0);
  await p.locator('#arena').evaluate(el=>{el.parityIdentity=true;});
  return p;
 }
 const solo=await open();
 await solo.locator('#choices [data-art=solo]').click();await phase(solo,'start');
 await solo.locator('#choices .chassis-choice').first().click();
 await phase(solo,'draft');
 assert.equal(await solo.locator('#arenaHostBanner').isVisible(),false,'Solo has no timed intro');
 const quick=await open();
 await quick.locator('#choices [data-art=quick]').click();await phase(quick,'queue');
 await quick.waitForFunction(()=>!document.querySelector('#queueReady').disabled);
 await quick.locator('#queueReady').click();
 await phase(quick,'intro');
 const sweep=await quick.evaluate(()=>new Promise(resolve=>{
  const samples=[],a=document.querySelector('#arena'),surface=document.querySelector('#arenaSurface'),layout=document.querySelector('#layout');
  const start=performance.now();function tick(now){if(layout.dataset.phase!=='intro'||now-start>20000){resolve(samples);return;}if(a.dataset.openingVisibleRect&&a.dataset.openingProgress)samples.push({at:now,elapsed:Number(a.dataset.openingProgress),rect:JSON.parse(a.dataset.openingVisibleRect),backing:[a.width,a.height],clip:getComputedStyle(surface).clipPath});requestAnimationFrame(tick);}requestAnimationFrame(tick);
 }));
 assert.ok(sweep.length>60,'intro sampled on display frames');
 const active=sweep.filter(s=>s.elapsed>1700&&s.elapsed<12000);assert.ok(active.length>50);
 assert.equal(new Set(active.map(s=>s.backing.join('x'))).size,1,'no backing reallocations during expansion');
 assert.ok(new Set(active.map(s=>s.rect.map(n=>n.toFixed(3)).join(','))).size>50,'geometry updates independently of renderer cap');
 assert.ok(active.every((s,j)=>!j||s.elapsed>=active[j-1].elapsed),'no polling-induced rewind');
 assert.ok(active.every(s=>s.clip.startsWith('inset(')),'compositor crop used');
 console.log('Opening sweep samples',active.length,'backing',active[0].backing,'distinct clips',new Set(active.map(s=>s.clip)).size);
 await phase(quick,'draft');
 async function measure(p){
  await p.waitForFunction(()=>{const a=document.querySelector('#arena'),d=document.querySelector('#decision');return a.dataset.preparationPositions&&a.clientWidth>0&&a.clientHeight>0&&Math.abs(a.width/a.height-a.clientWidth/a.clientHeight)<.03&&Math.abs(a.clientWidth-d.clientWidth)<=4&&Math.abs(a.clientHeight-d.clientHeight)<=4;},null,{timeout:5000});
  return p.evaluate(()=>{
   const a=document.querySelector('#arena'),d=document.querySelector('#decision'),layout=document.querySelector('#layout');
   const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
   const camera=JSON.parse(a.dataset.preparationCamera),positions=JSON.parse(a.dataset.preparationPositions);
   return {board:rect(d),arena:rect(a),camera,positions,identity:a.parityIdentity,boardMode:layout.dataset.introBoard,stage:a.closest('#arenaStage').parentElement.id,canvasCount:document.querySelectorAll('canvas#arena').length,offers:document.querySelectorAll('#choices .draft-card').length,miniature:!document.querySelector('#draftScene').hidden};
  });
 }
 for(const [name,width,height] of [['portrait',390,844],['short-portrait',360,640],['landscape',844,390],['desktop',1366,768]]){
  for(const p of [solo,quick])await p.setViewportSize({width,height});
  const [a,b]=await Promise.all([measure(solo),measure(quick)]);
  for(const [mode,s] of [['solo',a],['quick',b]]){
   assert.equal(s.boardMode,'true',mode+' shared board');assert.equal(s.stage,'decision');assert.equal(s.identity,true);assert.equal(s.canvasCount,1);assert.equal(s.offers,6);assert.equal(s.miniature,false);
   assert.ok(s.camera.every(Number.isFinite)&&s.positions.length>=4,mode+' real spawn preview');
   assert.ok(s.arena[2]>=s.board[2]-4&&s.arena[3]>=s.board[3]-4,mode+' court fills board');
   assert.ok(s.arena[0]>=-1&&s.arena[1]>=-1&&s.arena[0]+s.arena[2]<=width+1&&s.arena[1]+s.arena[3]<=height+1,mode+' court fits viewport');
   console.log(name,mode,JSON.stringify(s.arena));
  }
  for(let i=0;i<4;i++)assert.ok(Math.abs(a.arena[i]-b.arena[i])<=3,name+' same arena geometry '+JSON.stringify({solo:a.arena,quick:b.arena}));
  await solo.screenshot({path:'qa-artifacts/solo-'+name+'.png'});await quick.screenshot({path:'qa-artifacts/quick-'+name+'.png'});
 }
 // Cycle each public team without mutating the draft or the persistent viewport.
 for(const [mode,p] of [['solo',solo],['quick',quick]]){
  await p.setViewportSize({width:390,height:844});
  const control=p.locator('.draft-scout'),own=await control.getAttribute('data-scout-seat'),before=await measure(p);
  const available=p.locator('#choices .draft-card:not(:disabled)').first();if(await available.count())await available.click();
  const selection=await p.locator('#draftSelection').textContent(),chosen=await p.locator('#choices .draft-card.selected').count();
  const visited=new Set([own]);
  for(let i=0;i<3;i++){
   await control.click();const seat=await control.getAttribute('data-scout-seat');assert.ok(!visited.has(seat),mode+' unique opponent');visited.add(seat);
   assert.equal(await p.locator('#arena').getAttribute('data-scout-seat'),seat);
   assert.ok(await p.locator('.draft-scout-fighter').count()>0);assert.equal(await p.locator('#squad [data-draft-slot]').count(),0,'enemy rows cannot receive upgrades');
   const state=await measure(p);assert.notDeepEqual(state.camera,before.camera,mode+' camera scouts enemy');assert.deepEqual(state.arena,before.arena,mode+' stable arena geometry');
   assert.equal(await p.locator('#draftSelection').textContent(),selection);assert.equal(await p.locator('#choices .draft-card.selected').count(),chosen);
  }
  await control.click();assert.equal(await control.getAttribute('data-scout-seat'),own);assert.deepEqual((await measure(p)).camera,before.camera);
  await p.screenshot({path:'qa-artifacts/scout-return-'+mode+'.png'});
 }
 await solo.setViewportSize({width:390,height:844});
 const before=await measure(solo);
 const card=solo.locator('#choices .draft-card:not(:disabled)').first();
 await card.click();const selected=await measure(solo);
 for(let i=0;i<4;i++)assert.ok(Math.abs(before.arena[i]-selected.arena[i])<=1,'selection preserves board geometry');
 await solo.locator('#skipDraft').click();await solo.locator('#advance').click();await phase(solo,'fight');
 await solo.waitForFunction(()=>{const a=document.querySelector('#arena');return a.clientHeight>0&&Math.abs(a.width/a.height-a.clientWidth/a.clientHeight)<.03;});
 assert.equal(await solo.locator('#layout').getAttribute('data-intro-board'),'false');
 assert.equal(await solo.locator('#battlePanel #arena').count(),1);
 assert.equal(await solo.locator('#arena').evaluate(el=>el.parityIdentity),true);
 await solo.screenshot({path:'qa-artifacts/solo-combat.png'});
 await solo.locator('#speed').selectOption('4');await phase(solo,'results');
 await solo.screenshot({path:'qa-artifacts/solo-results.png'});
 assert.equal(await solo.locator('#layout').getAttribute('data-result-scene'),'confirmed');
 await solo.locator('#advance').click();await phase(solo,'draft');
 assert.equal(await solo.locator('#arena').evaluate(el=>el.parityIdentity),true,'same canvas second round');
 await solo.screenshot({path:'qa-artifacts/solo-second-draft.png'});
 assert.deepEqual(errors,[]);
 console.log('First-draft parity, rotation, selection and Solo round handoff passed');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
