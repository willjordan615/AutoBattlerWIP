import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createApp} from '../server/index.js';
const server=createApp();
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&(/\/glossary|\.css(?:\?|$)/.test(r.url())))errors.push(r.status()+' '+r.url());});
 await page.goto(url+'/glossary.html');
 await page.waitForFunction(()=>document.querySelector('#demo').dataset.codexDemoPhase==='in');
 assert.equal(await page.locator('#demo').getAttribute('data-codex-tick'),'0','no combat ticks during summon');
 const opening=await page.evaluate(()=>new Promise(resolve=>{const canvas=document.querySelector('#demo'),started=performance.now(),frames=[];function sample(){const d=canvas.dataset;if(d.codexDemoPhase==='play'){resolve({frames,elapsed:performance.now()-started,tick:Number(d.codexTick)});return;}frames.push([Number(d.codexDemoLift),Number(d.codexDemoOpacity)]);requestAnimationFrame(sample);}sample();}));
 assert.ok(opening.frames.some(([lift,opacity])=>lift>1&&opacity>.1),'visible descent while materializing');
 assert.ok(opening.frames.at(-1)[0]<opening.frames[0][0],'miniatures settle toward the court');
 assert.ok(opening.tick>=1,'no opaque tick-zero hold');
 assert.ok(opening.elapsed<600,'short arrival on test browser');
 await page.waitForFunction(()=>Number(document.querySelector('#demo')?.dataset.tick)>5);
 await page.waitForFunction(()=>document.querySelector('#outcome')?.textContent.includes('Chain transferred'));
 assert.equal(await page.locator('#name').textContent(),'Chain');
 const demo=page.locator('#demo');
 // Capture actual canvas pixels in the live loop, not just phase flags.
 // Team-colored miniature pixels disappear completely in the empty courtyard.
 async function captureCycle(page,selector,prefix){
  const samples=await page.evaluate(({selector})=>new Promise((resolve,reject)=>{
   const c=document.querySelector(selector),ctx=c.getContext('2d'),samples={},deadline=performance.now()+18000;
   function take(key){
    const d=c.dataset,pixels=ctx.getImageData(0,0,c.width,c.height).data;let team=0;
    for(let i=0;i<pixels.length;i+=4){const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if((r>110&&r-g>40&&r-b>28)||(b>135&&b-r>55&&b-g>25))team++;}
    samples[key]={team,tick:Number(d.codexTick),opacity:Number(d.codexDemoOpacity),lift:Number(d.codexDemoLift),image:c.toDataURL('image/png').split(',')[1]};
   }
   function sample(){
    const d=c.dataset,phase=d.codexDemoPhase,opacity=Number(d.codexDemoOpacity);
    if(phase==='out'&&opacity>.9&&!samples.exit)take('exit');
    if(samples.exit&&phase==='out'&&opacity<.55&&opacity>.15&&!samples.fade)take('fade');
    if(samples.fade&&phase==='empty'&&!samples.empty)take('empty');
    if(samples.empty&&phase==='in'&&opacity>.2&&opacity<.75&&!samples.arrival)take('arrival');
    if(samples.arrival&&phase==='play'){take('play');resolve(samples);return;}
    if(performance.now()>deadline){reject(new Error('Missing pixel samples: '+Object.keys(samples)));return;}
    requestAnimationFrame(sample);
   }sample();
  }),{selector});
  assert.ok(samples.exit.team>100,'visible team colored fighters before fade');
  assert.ok(samples.empty.team<samples.exit.team*.2,'actual canvas loses team pixels in empty phase');
  assert.ok(samples.fade.team<samples.exit.team,'actual desummon changes rendered team pixels');
  assert.ok(samples.play.team>samples.empty.team+100,'actual canvas restores fighters on next arrival');
  assert.equal(samples.exit.tick,samples.empty.tick,'empty frame holds final simulation tick');
  assert.equal(samples.arrival.tick,0,'no hidden combat before arrival');
  for(const [key,v] of Object.entries(samples))await writeFile('qa-artifacts/'+prefix+'-'+key+'.png',Buffer.from(v.image,'base64'));
  console.log(prefix+' pixel samples',Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,{team:v.team,opacity:v.opacity,lift:v.lift,tick:v.tick}])));
  return samples;
 }
 await mkdir('qa-artifacts',{recursive:true});
 const pixels=await captureCycle(page,'#demo','summon-normal');
 assert.ok(pixels.arrival.lift>0);

 await page.waitForFunction(()=>{const d=document.querySelector('#demo').dataset;return d.codexDemoPhase==='out'&&Number(d.codexDemoOpacity)>.45;});
 const finalTick=await demo.getAttribute('data-codex-tick'),cycle=await demo.getAttribute('data-codex-demo-cycle'),result=await page.locator('#outcome').textContent();
 await page.waitForFunction(()=>{const d=document.querySelector('#demo').dataset;return d.codexDemoPhase==='out'&&Number(d.codexDemoOpacity)<.35;});
 assert.equal(await demo.getAttribute('data-codex-tick'),finalTick,'desummon does not advance combat');
 assert.equal(await page.locator('#outcome').textContent(),result,'observed result remains visible during exit');
 await mkdir('qa-artifacts',{recursive:true});await page.screenshot({path:'qa-artifacts/codex-demo-desummon.png',fullPage:true});
 await page.waitForFunction(c=>{const d=document.querySelector('#demo').dataset;return d.codexDemoCycle!==c&&d.codexDemoPhase==='in';},cycle);
 assert.equal(await demo.getAttribute('data-codex-tick'),'0','next replay begins with summon');
 assert.equal(await page.locator('#outcome').textContent(),result,'result retained through next arrival');
 await page.locator('#nextEntry').click();assert.notEqual(await page.locator('#name').textContent(),'Chain');
 await page.locator('#prevEntry').click();assert.equal(await page.locator('#name').textContent(),'Chain');
 await page.waitForFunction(()=>Number(document.querySelector('#demo')?.dataset.tick)>5);
 await page.locator('#codexPause').click();const tick=await page.locator('#demo').getAttribute('data-tick');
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
 const embedded=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 embedded.on('pageerror',e=>errors.push(e.message));embedded.on('response',r=>{if(r.status()>=400&&/\.css(?:\?|$)/.test(r.url()))errors.push(r.status()+' '+r.url());});
 await embedded.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');});
 await embedded.goto(url+'/');
 await embedded.waitForFunction(()=>Number(document.querySelector('#arena')?.dataset.tick)>5);
 const original=embedded.url(),arena=embedded.locator('#arena');
 await arena.evaluate(el=>{el.codexIdentity=true;});
 const before=await arena.boundingBox();
 await embedded.locator('#choices [data-art=guide]').click();
 await embedded.waitForFunction(()=>Number(document.querySelector('#arena')?.dataset.codexAttackFrames)>0);
 assert.equal(await embedded.locator('#entries').evaluate(el=>getComputedStyle(el).display),'grid','carousel CSS delivered');
 assert.equal(await embedded.locator('#entries').evaluate(el=>el.querySelector('[aria-current=true]').getAnimations().length),0,'reduced motion is instant');
 const reducedPixels=await captureCycle(embedded,'#arena','summon-reduced');
 assert.equal(reducedPixels.arrival.lift,0,'reduced motion retains a static opacity-only transition');
 assert.equal(await embedded.locator('#category').evaluate(el=>getComputedStyle(el).flexWrap),'nowrap');
 const activeIcon=embedded.locator('#entries [aria-current=true] .codex-icon');const box=await activeIcon.boundingBox();assert.ok(box.width>=32&&Math.abs(box.width-box.height)<=2,'square glyph tile');
 const glyph=activeIcon.locator('.codex-glyph');assert.notEqual(await glyph.evaluate(el=>getComputedStyle(el).maskImage),'none');
 assert.equal(await embedded.locator('#entries [aria-current=true]').evaluate(el=>getComputedStyle(el).color),'rgb(230, 162, 155)','Chain matches draft attack palette');
 assert.ok(await embedded.locator('#codexPanel').evaluate(el=>{const b=el.getBoundingClientRect(),n=el.querySelector('#name').getBoundingClientRect(),o=el.querySelector('#outcome').getBoundingClientRect();return n.bottom<=b.bottom&&o.top<b.bottom;}),'lesson title and result visible');
 assert.equal(embedded.url(),original);
 assert.deepEqual(await arena.boundingBox(),before,'same courtyard rectangle');
 assert.equal(await arena.evaluate(el=>el.codexIdentity),true,'same arena element');
 await embedded.locator('#nextEntry').click();assert.notEqual(await embedded.locator('#name').textContent(),'Chain');
 await embedded.locator('#prevEntry').click();assert.equal(await embedded.locator('#name').textContent(),'Chain');
 await embedded.locator('#entries [aria-current=true]').focus();await embedded.keyboard.press('ArrowRight');assert.notEqual(await embedded.locator('#name').textContent(),'Chain');await embedded.keyboard.press('ArrowLeft');assert.equal(await embedded.locator('#name').textContent(),'Chain');
 await embedded.locator('#category [data-category=utility]').click();assert.equal(await embedded.locator('#category [data-category=utility]').getAttribute('aria-pressed'),'true');
 await embedded.locator('#search').fill('Dodge');
 await embedded.locator('#entries [aria-label=Dodge]').click();
 assert.equal(await embedded.locator('#entries [aria-current=true]').getAttribute('aria-label'),'Dodge');
 assert.equal(await embedded.locator('#entrySelect').count(),0);
 await embedded.waitForFunction(()=>Number(document.querySelector('#arena')?.dataset.codexMobilityFrames)>0);
 await embedded.screenshot({path:'qa-artifacts/codex-ring-portrait.png',fullPage:true});
 await embedded.locator('#search').fill('zzzzzzzzzzz');assert.equal(await embedded.locator('#nextEntry').isDisabled(),true);assert.equal(await embedded.locator('#count').textContent(),'No matching modules');
 await embedded.locator('#codexClose').click();
 await embedded.locator('#codexPanel').waitFor({state:'hidden'});
 assert.equal(await embedded.locator('#codexPanel').isVisible(),false);
 assert.equal(embedded.url(),original);
 assert.deepEqual(await arena.boundingBox(),before);
 await embedded.close();
 const animated=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 animated.on('pageerror',e=>errors.push(e.message));
 await animated.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');});
 await animated.goto(url+'/');
 await animated.waitForFunction(()=>Number(document.querySelector('#arena')?.dataset.tick)>5);
 const a=animated.locator('#arena');await animated.locator('#choices [data-art=guide]').scrollIntoViewIfNeeded();const rect=await a.boundingBox();
 await animated.locator('#choices [data-art=guide]').click();
 await animated.waitForFunction(()=>document.querySelector('#arena').dataset.sceneSummon==='out');
 await animated.waitForFunction(()=>document.querySelector('#arena').dataset.sceneSummon==='in');
 await animated.waitForFunction(()=>!document.querySelector('#arena').dataset.sceneSummon);
 assert.deepEqual(await a.boundingBox(),rect,'animated handoff keeps the courtyard in place; scrollY='+await animated.evaluate(()=>scrollY));
 const track=await animated.evaluate(()=>{
  const ring=document.querySelector('#entries'),old=ring.querySelector('[aria-current=true]');
  const neighbor=ring.querySelector('[data-offset="1"]'),id=neighbor.dataset.moduleId;
  const initial=neighbor.getBoundingClientRect();document.querySelector('#nextEntry').click();
  const same=ring.querySelector('[aria-current=true]')===neighbor,animations=[...ring.querySelectorAll('button')].flatMap(b=>b.getAnimations());
  const moving=neighbor.getAnimations()[0];if(!moving)return {same,animated:false};
  for(const animation of animations){animation.pause();animation.currentTime=0;}
  const start=neighbor.getBoundingClientRect();for(const animation of animations)animation.currentTime=160;
  const mid=neighbor.getBoundingClientRect();for(const animation of animations)animation.finish();
  const end=neighbor.getBoundingClientRect();
  return {same,animated:true,id,initialX:initial.x,startX:start.x,midX:mid.x,endX:end.x,startY:start.y,midY:mid.y,endY:end.y,startWidth:start.width,endWidth:end.width,oldStillMounted:ring.contains(old)};
 });
 assert.ok(track.same&&track.animated&&track.oldStillMounted,'persistent glyph nodes animate');
 assert.ok(Math.abs(track.startX-track.initialX)<3&&track.startX>track.midX&&track.midX>track.endX,'continuous horizontal rotation');
 assert.ok(track.startY<track.midY&&track.midY<track.endY&&track.endWidth>track.startWidth,'ellipse descends and scales toward front');
 await animated.waitForFunction(()=>!document.querySelector('#entries').dataset.rotating);
 await animated.screenshot({path:'qa-artifacts/codex-ellipse-front.png',fullPage:true});
 const rapid=await animated.evaluate(()=>{const count=document.querySelector('#count'),before=Number(count.textContent.split('/')[0]);const button=document.querySelector('#nextEntry');button.click();button.click();button.click();return {before,after:Number(count.textContent.split('/')[0]),nodes:document.querySelectorAll('#entries button').length};});
 assert.equal(rapid.after,rapid.before+3);assert.ok(rapid.nodes<=12);
 await animated.waitForFunction(()=>!document.querySelector('#entries').dataset.rotating);
 await animated.locator('#category [data-category=unit]').click();
 assert.match(await animated.locator('#count').textContent(),/^1 \/ 3/);
 await animated.locator('#prevEntry').click();assert.match(await animated.locator('#count').textContent(),/^3 \/ 3/);
 await animated.locator('#nextEntry').click();assert.match(await animated.locator('#count').textContent(),/^1 \/ 3/);
 await animated.waitForFunction(()=>!document.querySelector('#entries').dataset.rotating);
 assert.equal(await animated.locator('#entries button').count(),3,'small ring has no duplicate glyphs');
 await animated.locator('#codexClose').click();
 await animated.waitForFunction(()=>document.querySelector('#arena').dataset.sceneSummon==='out');
 await animated.waitForFunction(()=>document.querySelector('#arena').dataset.sceneSummon==='in');
 await animated.waitForFunction(()=>!document.querySelector('#arena').dataset.sceneSummon);
 await animated.locator('#choices [data-art=solo]').click();
 await animated.waitForFunction(()=>document.querySelector('#arena').dataset.sceneSummon==='out');
 await animated.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='start');
 await animated.locator('#restart').click();
 await animated.waitForFunction(()=>document.querySelector('#arena').dataset.sceneSummon==='in');
 await animated.waitForFunction(()=>!document.querySelector('#arena').dataset.sceneSummon);
 await animated.locator('#choices [data-art=quick]').click();
 await animated.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='queue');
 assert.equal(await animated.locator('#menuArena #arena').count(),1,'Quick Play retains the courtyard while queuing');
 await animated.locator('#queueLeave').click();
 await animated.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='mode');
 await animated.close();
 assert.deepEqual(errors,[]);console.log('Glossary browser playback, controls and four viewport checks passed');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
