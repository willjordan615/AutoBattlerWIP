// Real-browser responsive match checks; use a development-only Playwright install.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {navigateToReadyMenu} from './browser-menu-readiness.js';
import {createApp} from '../server/index.js';

let server=createApp();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser,armoryServer;
try{
 browser=await chromium.launch({headless:true});
 await mkdir('qa-artifacts',{recursive:true});
 // Exercise the real recognition controller in isolation before graphics QA.
 const propsPage=await browser.newPage({viewport:{width:390,height:844}});
 let origin='http://127.0.0.1:'+server.address().port;
 // Independent scenarios use fresh local servers so their asset budgets do not accumulate.
 const freshServer=async()=>{await new Promise(resolve=>server.close(resolve));server=createApp();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;};
 const shell=(await (await propsPage.request.get(origin)).text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 await propsPage.route('**/recognition-test',route=>route.fulfill({contentType:'text/html',body:shell}));
 await propsPage.goto(origin+'/recognition-test');
 // Seed one earned reward in a test-only module response. Exercise the real
 // menu canvas, hit-testing, mobile touch input, and visible terrain pixels.
 const terrainPage=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 await terrainPage.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',reducedMotion:true}));});
 await terrainPage.route('**/src/browser/menu-encounter.js?*',async route=>{
  const response=await route.fetch(),body=await response.text();
  assert.ok(body.includes('terrain=createMenuTerrain(battle);'));
  await route.fulfill({response,body:body.replace('terrain=createMenuTerrain(battle);','terrain=createMenuTerrain(battle);terrain.update(20);')});
 });
 await terrainPage.goto(origin);
 // A rendered frame can precede completion of the visible loading screen.
 await terrainPage.locator('#bootSplash').waitFor({state:'hidden',timeout:30000});
 const field=terrainPage.locator('#menuArena #arena');
 await terrainPage.waitForFunction(()=>document.querySelector('#arena')?.dataset.menuTerrainPending==='1',null,{timeout:15000});
 assert.equal(await field.evaluate(el=>getComputedStyle(el).pointerEvents),'auto');
 const point=await field.evaluate(el=>{const r=el.getBoundingClientRect(),headroom=el.dataset.wall==='true'?112:0;return {x:r.left+r.width*360/720,y:r.top+r.height*(120+headroom)/(520+headroom)};});
 assert.equal(await terrainPage.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,point),'arena','canvas receives the actual touch');
 const pixel=()=>field.evaluate(el=>{const s=el.width/720,h=el.dataset.wall==='true'?112:0;return Array.from(el.getContext('2d').getImageData(Math.round(360*s),Math.round((120+h)*s),1,1).data);});
 const before=await pixel();
 await terrainPage.touchscreen.tap(point.x,point.y);
 await terrainPage.waitForFunction(()=>{const d=document.querySelector('#arena').dataset;return d.menuTerrainCount==='1'&&d.menuTerrainPending==='0';},null,{timeout:5000});
 assert.equal(await field.getAttribute('data-menu-terrain-selection'),'fire');
 const after=await pixel();assert.ok(after[0]>before[0]+2,'fire changes actual ground pixel '+JSON.stringify({before,after}));
 await terrainPage.touchscreen.tap(point.x,point.y);
 assert.equal(await field.getAttribute('data-menu-terrain-count'),'1','rapid tap cycles same placement');
 assert.equal(await field.getAttribute('data-menu-terrain-selection'),'spikes');
 await terrainPage.waitForFunction(()=>document.querySelector('#arena')?.dataset.menuSpikeSprites==='21',null,{timeout:5000});
 // The production HTTP route must serve the real atlas, not just accept a
 // terrain selection. Compare actual inactive and raised sprite pixels.
 const atlasResponse=await terrainPage.request.get(origin+'/assets/art/courtyard-spike.webp');
 assert.equal(atlasResponse.status(),200);
 assert.match(atlasResponse.headers()['content-type'],/^image\/webp/);
 const spritePixels=await terrainPage.evaluate(async()=>{
  const {drawMenuSpikes}=await import('/src/browser/menu-spike-art.js');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
  const ctx=canvas.getContext('2d'),region={x:16,y:16,w:128,h:128,cycle:{period:3.5,active:1.25,offset:.5}};
  const deadline=performance.now()+4000;
  while(!drawMenuSpikes(ctx,region,1,true)&&performance.now()<deadline)await new Promise(r=>setTimeout(r,30));
  function capture(t){ctx.clearRect(0,0,160,160);const count=drawMenuSpikes(ctx,region,t,true);return {count,pixels:ctx.getImageData(0,0,160,160).data};}
  const inactive=capture(.1),active=capture(1),retracted=capture(2);
  let changed=0,raised=0,reset=true;
  for(let i=3;i<active.pixels.length;i+=4){
   if(active.pixels[i]!==inactive.pixels[i])changed++;
   if(active.pixels[i]>0&&inactive.pixels[i]===0)raised++;
   if(retracted.pixels[i]!==inactive.pixels[i])reset=false;
  }
  return {count:active.count,changed,raised,reset};
 });
 assert.equal(spritePixels.count,21,'real atlas draws all sockets');
 assert.ok(spritePixels.changed>50&&spritePixels.raised>50,'raised spikes add visible pixels '+JSON.stringify(spritePixels));
 assert.ok(spritePixels.reset,'spikes return to their inactive silhouette');
 await terrainPage.waitForFunction(()=>document.querySelector('#arena')?.dataset.menuTerrainSelection==='',null,{timeout:4000});
 await terrainPage.screenshot({path:'qa-artifacts/menu-terrain-touch.png'});
 await terrainPage.close();

 await propsPage.evaluate(async()=>{
  const {createRecognitionUI}=await import('/src/browser/recognition-ui.js');
  const honors={'well-played':2,'clever-build':1},recent=[{name:'Rival',handle:'a'.repeat(32),kind:null}];
  let data={account:true,enabled:true,publicHighlights:true,private:true,honors,recent,recentMatchId:'previous'};
  const request=async(path,options)=>new Response(JSON.stringify(path.endsWith('/feed')?{highlights:[],population:1,tips:[]}:path.endsWith('/award')?(data={...data,recent:[{...recent[0],kind:JSON.parse(options.body).kind}]}):path==='/api/history'?{enabled:false}:data),{status:200});
  const ui=createRecognitionUI({request,openQueueStream:()=>({close(){}})});
  const settle=()=>new Promise(r=>setTimeout(r,30));
  ui.sync('mode');await settle();
  if(document.querySelector('#recognitionMore').disabled)throw Error('menu props unavailable');
  ui.sync('over','current');await settle();
  if(!document.querySelector('#recognitionAftermath').hidden)throw Error('stale previous match shown');
  ui.sync('mode');await settle();
  data={...data,recentMatchId:'current'};
  ui.sync('over','current');await settle();
  const aftermath=document.querySelector('#recognitionAftermath');
  if(aftermath.hidden||!aftermath.querySelector('#recognitionMore'))throw Error('current match props missing');
  aftermath.querySelector('#recognitionMore').click();
  if(!document.querySelector('#recognitionDialog').open||document.querySelectorAll('#recognitionChoices button').length!==4)throw Error('shared choices missing');
  document.querySelector('#recognitionChoices button:nth-child(2)').click();await settle();
  if(!aftermath.querySelector('#recognitionMore').disabled)throw Error('awarded rival remains eligible');
  ui.sync('mode');await settle();
  if(!document.querySelector('#recognitionMenu #recognitionMore').disabled)throw Error('menu and aftermath disagree');
  ui.sync('over',null);await settle();
  if(!aftermath.hidden)throw Error('solo props visible');
 });
 await propsPage.close();
 // Migration: keep an earlier explicit opt-out, default-enable the other anonymous categories only after the visible notice.
 await freshServer();
 const betaPage=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await betaPage.addInitScript(()=>{localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('autobattler-share-performance-v1','no');});
 await betaPage.goto(origin);await betaPage.locator('#betaStatisticsNotice[open]').waitFor();
 assert.deepEqual(await betaPage.evaluate(()=>['playtestConsent','performanceConsent','draftStatsConsent'].map(id=>document.getElementById(id).checked)),[false,false,false]);
 await betaPage.locator('#betaStatisticsContinue').click();
 assert.deepEqual(await betaPage.evaluate(()=>['playtestConsent','performanceConsent','draftStatsConsent'].map(id=>document.getElementById(id).checked)),[true,false,true]);
 await betaPage.locator('#choices [data-art=options]').click();await betaPage.locator('summary').filter({hasText:'Privacy & playtest statistics'}).click();
 await betaPage.locator('#disableBetaStatistics').click();
 assert.deepEqual(await betaPage.evaluate(()=>['playtestConsent','performanceConsent','draftStatsConsent'].map(id=>document.getElementById(id).checked)),[false,false,false]);await betaPage.close();
 // Fresh browsers see the invitation; test the real dialog and its responsive materials.
 await mkdir('qa-artifacts',{recursive:true});
 await freshServer();
 const tutorialPage=await browser.newPage({viewport:{width:390,height:844}});
 await tutorialPage.goto(origin);
 await tutorialPage.locator('#betaStatisticsNotice[open]').waitFor();
 const notice=await tutorialPage.locator('#betaStatisticsNotice').evaluate(el=>{const r=el.getBoundingClientRect();return {fits:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,actions:[...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)};});
 assert.ok(notice.fits&&notice.actions,'privacy notice and both choices fit mobile');
 await tutorialPage.locator('#betaStatisticsDecline').click();
 assert.deepEqual(await tutorialPage.evaluate(()=>['playtestConsent','performanceConsent','draftStatsConsent'].map(id=>document.getElementById(id).checked)),[false,false,false]);
 await tutorialPage.locator('#tutorialInvite[open]').waitFor();
 for(const [name,width,height] of [['compact',360,640],['portrait',390,844],['landscape',844,390],['desktop',1366,768]]){
  await tutorialPage.setViewportSize({width,height});
  const geometry=await tutorialPage.locator('#tutorialInvite').evaluate(el=>{
   const r=el.getBoundingClientRect(),s=getComputedStyle(el);
   return {fits:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
    scroll:el.scrollHeight>el.clientHeight+1,texture:s.backgroundImage.includes('grain.svg'),
    actions:[...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)};
  });
  assert.ok(geometry.fits&&geometry.texture&&geometry.actions&&!geometry.scroll,name+' tutorial invitation '+JSON.stringify(geometry));
  await tutorialPage.screenshot({path:'qa-artifacts/tutorial-invite-'+name+'.png'});
 }
 await tutorialPage.locator('#tutorialLater').click();
 await tutorialPage.reload();
 await tutorialPage.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='mode');
 assert.equal(await tutorialPage.evaluate(()=>localStorage.getItem('ab-tutorial-invited-v1')),'yes');
 assert.equal(await tutorialPage.locator('#tutorialInvite[open]').count(),0);
 await tutorialPage.locator('#choices [data-art=options]').click();
 assert.deepEqual(await tutorialPage.evaluate(()=>['playtestConsent','performanceConsent','draftStatsConsent'].map(id=>document.getElementById(id).checked)),[false,false,false],'opt-out persists after reload');
 await tutorialPage.locator('#replayTutorial').click();
 await tutorialPage.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='start');
 // Play the whole tutorial through its real UI, without changing normal saves.
 await tutorialPage.setViewportSize({width:390,height:844});
 const trainingPhase=key=>tutorialPage.waitForFunction(key=>document.querySelector('#layout').dataset.phase===key,key,{timeout:60000});
 await tutorialPage.locator('#choices .chassis-choice[data-art=bruiser]').click();
 for(let round=1;round<=4;round++){
  await trainingPhase('draft');
  assert.match(await tutorialPage.locator('#phaseTitle').textContent(),new RegExp('Training '+round+'/4'));
  const briefing=tutorialPage.locator('#tutorialBriefing[open]');
  assert.equal(await briefing.count(),0,'briefing is optional');
  assert.ok(await tutorialPage.locator('.tutorial-diagram .tutorial-glyph').count()>0);
  await tutorialPage.locator('.tutorial-briefing-button').click();
  await briefing.waitFor();
  assert.equal(await briefing.locator('[aria-current=step]').textContent(),String(round));
  assert.equal(await briefing.locator('.tutorial-briefing-body section').count(),3);
  assert.ok((await briefing.locator('#tutorialBriefingRules').textContent()).length>90);
  for(const [name,width,height] of [['compact',360,640],['portrait',390,844],['landscape',844,390],['desktop',1366,768]]){
   await tutorialPage.setViewportSize({width,height});
   const bounds=await briefing.evaluate(el=>{
    const r=el.getBoundingClientRect(),b=el.querySelector('#tutorialBriefingContinue').getBoundingClientRect(),body=el.querySelector('.tutorial-briefing-body');
    return {fits:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
     action:b.top>=r.top&&b.bottom<=r.bottom&&b.height>=44,
     texture:getComputedStyle(el).backgroundImage.includes('grain.svg'),
     body:body.clientHeight>0&&body.scrollWidth<=body.clientWidth+1};
   });
   assert.ok(bounds.fits&&bounds.action&&bounds.texture&&bounds.body,name+' briefing '+JSON.stringify(bounds));
   await tutorialPage.screenshot({path:'qa-artifacts/training-briefing-'+round+'-'+name+'.png'});
  }
  await tutorialPage.setViewportSize({width:390,height:844});
  await tutorialPage.locator('#tutorialBriefingContinue').click();
  assert.equal(await briefing.count(),0);
  await tutorialPage.locator('.tutorial-briefing-button').click();
  await briefing.waitFor();
  await tutorialPage.locator('#tutorialBriefingContinue').click();

  if(round>=3){
   const scout=tutorialPage.locator('#squad .draft-squad-more[data-tutorial-guide=true]');
   await scout.click();
   await tutorialPage.locator('#draftInfoDialog form button').click();
   assert.ok(await tutorialPage.locator('#choices .draft-card[data-tutorial-guide=true]').count()>0);
  }
  const card=round===2?tutorialPage.locator('#choices .draft-card[data-kind=unit]:not(:disabled)').first():tutorialPage.locator('#choices .draft-card:not(:disabled)').first();
  await card.click();
  assert.equal(await tutorialPage.locator('#advance').getAttribute('data-tutorial-guide'),'true');
  await tutorialPage.screenshot({path:'qa-artifacts/training-draft-'+round+'.png'});
  await tutorialPage.locator('#advance').click();
  await trainingPhase('fight');
  await tutorialPage.locator('#speed').selectOption('4');
  await trainingPhase('results');
  const recap=await tutorialPage.locator('.tutorial-recap').textContent();
  if(round===1)assert.match(recap,/A round loss is not a match loss.*You draft/);
  if(round===2)assert.match(recap,/You recruited/);
  if(round===4)assert.match(recap,/Tutorial complete/);
  await tutorialPage.screenshot({path:'qa-artifacts/training-results-'+round+'.png'});
  await tutorialPage.locator('#advance').click();
 }
 await trainingPhase('mode');
 await tutorialPage.close();
 // The actual menu controller must animate even when combat motion is reduced.
 await freshServer();
 const tickerPage=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce'});
 await tickerPage.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',reducedMotion:true,tickerMotion:true}));});
 await mkdir('qa-artifacts',{recursive:true});
 let queueFeed=false;
 let releaseFeed;const feedGate=new Promise(resolve=>{releaseFeed=resolve;});
 await tickerPage.route('**/api/recognition/feed',async route=>{await feedGate;await route.fulfill({json:{highlights:[{kind:'victory',name:'Test Rival',value:6},{kind:'props-well-played',name:'Another Rival',value:3},...(queueFeed?[{kind:'solo-victory',name:'Queue Rival',value:9}]:[])],population:2,tips:['Test draft insight.']}});});
 await navigateToReadyMenu(tickerPage,origin,{ticker:true,artifact:'qa-artifacts/menu-ticker-readiness-failure.png'});
 const layoutSnapshot=()=>tickerPage.evaluate(()=>['#achievementTicker','.recognition-bar','#choices','#decision','#menuArena','#arena'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height];}));
 // Allow graphics initialization to finish before comparing layout.
 await tickerPage.waitForFunction(()=>Number(document.querySelector('#arena').dataset.renderedTick)>0);
 // Exercise the exact shared renderer at fixed actor positions using the real atlas.
 const poses=await tickerPage.evaluate(async()=>{
  const tag=(await (await fetch('/build.json',{cache:'no-store'})).json()).version;
  const {drawArena}=await import('/src/browser/arena-renderer.js?v='+tag);
  const {createStandeeRenderer}=await import('/src/standee-renderer.js?v='+tag);
  const {entries,createGlossaryBattle}=await import('/src/browser/glossary-scenarios.js?v='+tag);
  const standees=createStandeeRenderer();
  standees.setArmoryEnabled(true);
  const deadline=performance.now()+10000;
  while(!standees.armoryReady()){if(performance.now()>deadline)throw Error('real atlas not ready');await new Promise(r=>requestAnimationFrame(r));}
  const c=document.createElement('canvas');c.width=720;c.height=632;
  const ctx=c.getContext('2d'),b=createGlossaryBattle(entries.find(e=>e.key==='chain'));
  b.units=[b.units[0]];const u=b.units[0];u.attack={phase:'windup',elapsed:0};u.attackDuration=.5;u.motionBlend=0;
  const settings={reducedMotion:true},profile={scale:1,qualityFps:20,fps:20,grid:false};
  function draw(elapsed,animatePieces){
   u.attack.elapsed=elapsed;u.poseElapsed=elapsed;
   let animated=null;
   drawArena({ctx,profile,settings,battle:b,standeeActive:true,standees,COLORS:['#64b3ff','#f58086'],localSeat:-1,showLabels:false,drawEffects:()=>{},...(animatePieces===undefined?{}:{animatePieces}),onPieceRendered:(p,a)=>{animated=a;}});
   return {animated,pixels:Array.from(ctx.getImageData(0,0,c.width,c.height).data)};
  }
  const a=draw(0),z=draw(.45),staticA=draw(0,false),staticZ=draw(.45,false);
  const changed=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>30)n++;return n;};
  return {animated:a.animated&&z.animated,changed:changed(a.pixels,z.pixels),staticChanged:changed(staticA.pixels,staticZ.pixels)};
 });
 assert.ok(poses.animated&&poses.changed>30,'real reduced-motion saver attack changes actor pixels: '+JSON.stringify(poses));
 assert.ok(poses.staticChanged<5,'explicit static tableau remains static');
 const tickerBefore=await layoutSnapshot();releaseFeed();
 await tickerPage.waitForFunction(()=>document.querySelector('#achievementTicker').dataset.active==='true');
 const textX=()=>tickerPage.locator('#recognitionBanner').evaluate(el=>el.getBoundingClientRect().x);
 const firstX=await textX();await tickerPage.waitForTimeout(400);const nextX=await textX();
 assert.ok(nextX<firstX-5,'real ticker moves right to left with combat motion reduced');
 assert.deepEqual(await layoutSnapshot(),tickerBefore,'real ticker does not disturb layout');
 await tickerPage.screenshot({path:'qa-artifacts/menu-live-ticker.png'});
 await tickerPage.waitForFunction(()=>document.querySelector('#recognitionBanner').textContent.includes('Another Rival'),null,{timeout:30000});
 const secondX=await textX();await tickerPage.waitForTimeout(400);assert.ok(await textX()<secondX-5,'next live announcement restarts scrolling');
 assert.deepEqual(await layoutSnapshot(),tickerBefore,'consecutive ticker messages keep layout stable');
 // A separate client waiting for a match is visible to a courtyard spectator.
 const joiningPage=await browser.newPage({viewport:{width:390,height:844}});
 await joiningPage.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');});
 await joiningPage.goto('http://127.0.0.1:'+server.address().port);
 await joiningPage.locator('#choices [data-art=quick]').click();
 await joiningPage.locator('#choices .chassis-choice').first().click();
 await joiningPage.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='queue'&&!document.querySelector('#queueReady').disabled);
 await tickerPage.waitForFunction(()=>document.querySelector('#recognitionBanner').textContent.includes('There is 1 player waiting in the Quick Play lobby.'),null,{timeout:30000});
 assert.equal(await tickerPage.locator('#layout').getAttribute('data-phase'),'mode','spectator is not automatically queued');
 assert.deepEqual(await layoutSnapshot(),tickerBefore,'queue announcement preserves courtyard geometry');
 const noticeX=await textX();await tickerPage.waitForTimeout(400);assert.ok(await textX()<noticeX-5,'matchmaking notice scrolls right to left');
 await joiningPage.locator('#queueLeave').click();
 await tickerPage.waitForFunction(()=>!document.querySelector('#recognitionBanner').textContent.includes('player waiting in the Quick Play lobby'),null,{timeout:12000});
 await joiningPage.close();
 queueFeed=true;
 await tickerPage.locator('#choices [data-art=quick]').click();
 await tickerPage.locator('#choices .chassis-choice').first().click();
 await tickerPage.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='queue'&&!document.querySelector('#queueReady').disabled);
 assert.ok(await tickerPage.locator('#achievementTicker').isVisible(),'ticker remains visible while finding players');
 assert.equal(await tickerPage.locator('.recognition-bar').isVisible(),false,'commendations remain menu only');
 await tickerPage.waitForFunction(()=>document.querySelector('#recognitionBanner').textContent.includes('Queue Rival'),null,{timeout:20000});
 const queueGeometry=()=>tickerPage.evaluate(()=>['#achievementTicker','#phaseTitle','#phaseInfo','#queueReady','#queueLeave'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height];}));
 const queueBefore=await queueGeometry(),queueX=await textX();
 await tickerPage.waitForTimeout(400);
 assert.ok(await textX()<queueX-5,'queue ticker scrolls right to left');
 assert.deepEqual(await queueGeometry(),queueBefore,'ticker does not move queue countdown or controls');
 await tickerPage.screenshot({path:'qa-artifacts/queue-live-ticker.png'});
 await tickerPage.locator('#queueReady').click();
 await tickerPage.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='draft',null,{timeout:20000});
 assert.equal(await tickerPage.locator('#achievementTicker').isVisible(),false,'ticker hidden once drafting begins');
 assert.equal(await tickerPage.locator('#restart').isVisible(),false);
 await tickerPage.locator('#matchMenu').click();
    await tickerPage.locator('#matchMenuDialog').waitFor({state:'visible'});
    assert.equal(await tickerPage.locator('#draftRestartDialog').isVisible(),false,'menu opens without exit warning');
    await tickerPage.locator('#matchMenuExit').click();
    await tickerPage.locator('#draftRestartDialog').waitFor({state:'visible'});
 assert.equal(await tickerPage.locator('#draftRestartConfirm').textContent(),'Leave match');
 await tickerPage.locator('#draftRestartConfirm').click();
 await tickerPage.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='mode');
 await tickerPage.close();
 await freshServer();
 const errors=[],fixtureTraffic=[];
 const newMenuPage=async(preset,viewport,label)=>{
  const p=await browser.newPage({viewport,deviceScaleFactor:1});
  await p.addInitScript(initialPreset=>{
   localStorage.setItem('ab-beta-statistics-notice-v1','yes');
   localStorage.setItem('autobattler-share-playtest-v2','no');
   localStorage.setItem('autobattler-share-performance-v1','no');
   localStorage.setItem('ab-share-draft-stats-v1','no');
   localStorage.setItem('ab-tutorial-invited-v1','yes');
   if(!localStorage.getItem('ab-performance-v1'))localStorage.setItem('ab-performance-v1',JSON.stringify({preset:initialPreset,reducedMotion:false}));
  },preset);
  const traffic={label,requests:0,rateLimited:[],staticTimes:[]};fixtureTraffic.push(traffic);
  p.on('request',r=>{traffic.requests++;if(!new URL(r.url()).pathname.startsWith('/api/'))traffic.staticTimes.push(Date.now());});
  p.on('response',r=>{if(r.status()===429)traffic.rateLimited.push(new URL(r.url()).pathname);});
  p.on('pageerror',e=>errors.push(String(e)));
  return p;
 };
 const verifyFixtureTraffic=()=>{
  const reports=fixtureTraffic.map(({label,requests,rateLimited,staticTimes})=>{
   let first=0,peak=0;for(let i=0;i<staticTimes.length;i++){while(staticTimes[i]-staticTimes[first]>=60000)first++;peak=Math.max(peak,i-first+1);}
   return {label,requests,peakStaticPerMinute:peak,rateLimited};
  });
  console.log('MATCH_FIXTURE_TRAFFIC '+JSON.stringify(reports));
  assert.ok(reports.every(r=>r.rateLimited.length===0),'unexpected fixture rate limits '+JSON.stringify(reports));
 };
 let page=await newMenuPage('balanced',{width:390,height:844},'living-menu');
 await mkdir('qa-artifacts',{recursive:true});
 for(const [asset,mime] of [['game-shell.css','text/css'],['interface-polish.css','text/css'],['assets/art/arena-surround.svg','image/svg+xml']]){
  const res=await page.request.get('http://127.0.0.1:'+server.address().port+'/'+asset);
  assert.equal(res.status(),200,asset+' served');
  assert.ok(res.headers()['content-type'].startsWith(mime),asset+' content type');
 }
 await page.goto('http://127.0.0.1:'+server.address().port);
 const phase=key=>page.waitForFunction(key=>document.querySelector('#layout')?.dataset.phase===key,key);
 await phase('mode');
 let living=page.locator('#menuArena #arena');
 assert.ok(await living.isVisible(),'living menu canvas visible');
 assert.equal(await page.locator('#achievementTicker').isVisible(),true,'stable reserved ticker lane');
 assert.equal(await page.locator('#achievementTicker').getAttribute('data-active'),'false','no announcement initially');
 assert.equal(await page.locator('#recognitionMenu').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px','plain commendations');
 assert.equal(await page.locator('canvas#arena').count(),1,'one physical arena canvas');
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.renderedTick)>0);
 // Compare actual menu pixels to the exact shared match terrain/ambient pass.
 // Keep the sample above the playable floor except for the isolated torch spill.
 const sampleTorch=()=>page.evaluate(async()=>{
  const tag=(await (await fetch('/build.json',{cache:'no-store'})).json()).version;
  const {createStandeeRenderer}=await import('/src/standee-renderer.js?v='+tag);
  const {ARENAS,STEP}=await import('/src/simulation.js?v=engine-360-r16');
  const canvas=document.querySelector('#arena'),ctx=canvas.getContext('2d');
  const time=Number(canvas.dataset.renderedTick)*STEP,scale=canvas.width/720;
  const ref=document.createElement('canvas');ref.width=canvas.width;ref.height=canvas.height;
  const g=ref.getContext('2d');g.setTransform(scale,0,0,scale,0,112*scale);
  const renderer=createStandeeRenderer();renderer.terrain(g,ARENAS[0],true,scale);
  const read=(c,x,y,w,h)=>Array.from(c.getImageData(Math.round(x*scale),Math.round((112+y)*scale),Math.round(w*scale),Math.round(h*scale)).data);
  const regions=[[195,-50,12,12],[233,-65,10,18],[229,22,18,9]];
  const unlit=regions.map(r=>read(g,...r));
  renderer.environment(g,ARENAS[0],time,{detail:true,animate:true,high:false,units:[]});
  const expected=regions.map(r=>read(g,...r)),actual=regions.map(r=>read(ctx,...r));
  const delta=(a,b)=>a.reduce((sum,n,i)=>sum+Math.abs(n-b[i]),0)/a.length;
  return {time,wallGlow:delta(expected[0],unlit[0]),floorGlow:delta(expected[2],unlit[2]),diff:actual.map((a,i)=>delta(a,expected[i])),flame:actual[1]};
 });
 // Dynamic pieces and their lighting can cross a floor sample. Compare multiple
 // frames, requiring all regions to match in at least one complete frame.
 let torch=await sampleTorch();
 for(let i=0;i<30&&torch.diff.some(d=>d>=2);i++){await page.waitForTimeout(100);torch=await sampleTorch();}
 assert.ok(torch.wallGlow>.5&&torch.floorGlow>.5,'shared torch casts real wall and floor light');
 assert.ok(torch.diff.every(d=>d<2),'menu torch and light pixels match shared arena: '+JSON.stringify(torch.diff));
 await page.waitForFunction(t=>Number(document.querySelector('#arena').dataset.renderedTick)>t/ (1/30)+4,torch.time);
 const torchLater=await sampleTorch();
 assert.notDeepEqual(torchLater.flame,torch.flame,'torch flame visibly animates in menu');
 await page.waitForFunction(()=>{const d=document.querySelector('#arena').dataset,bodies=d.menuEnemyBodies.split(',').filter(Boolean);return bodies.length>0&&bodies.length===Number(d.visibleEnemies)&&bodies.every(id=>id==='withered');},null,{timeout:15000});
 assert.equal(await living.getAttribute('data-menu-wave'),'1');
 assert.equal(await living.getAttribute('data-menu-finished'),'false');
 await page.screenshot({path:'qa-artifacts/menu-withered-portrait.png'});
 const signature=await living.getAttribute('data-pose-signature');
 const pixels=await living.evaluate(el=>el.toDataURL());
 await page.waitForFunction(s=>document.querySelector('#arena').dataset.poseSignature!==s,signature,{timeout:10000});
 await page.waitForFunction(p=>document.querySelector('#arena').toDataURL()!==p,pixels,{timeout:10000});
 assert.ok(Number(await living.getAttribute('data-visible-enemies'))>0,'initial portrait shot contains visible challengers');
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.visibleEnemies)>=6,null,{timeout:10000});
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.attacks)>0,null,{timeout:15000});
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.animatedAttackFrames)>0,null,{timeout:15000});
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.defeats)>0,null,{timeout:20000});
 await page.waitForFunction(()=>{const d=document.querySelector('#arena').dataset;return Number(d.celebrations)>0&&!!d.menuEmotes&&d.visibleEnemies==='0';},null,{timeout:45000});
 assert.ok((await living.getAttribute('data-menu-emotes')).length>0,'actual equipped cosmetic clip visible in a quiet wave break');
 await page.screenshot({path:'qa-artifacts/menu-celebration-portrait.png'});
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.visibleEnemies)>0,null,{timeout:15000});

 await page.emulateMedia({reducedMotion:'reduce'});
 const priorTick=Number(await living.getAttribute('data-tick')),priorAttacks=Number(await living.getAttribute('data-animated-attack-frames'));
 await page.waitForFunction(t=>Number(document.querySelector('#arena').dataset.tick)>t,priorTick);
 await page.waitForFunction(n=>Number(document.querySelector('#arena').dataset.animatedAttackFrames)>n,priorAttacks,{timeout:25000});
 assert.equal(await living.getAttribute('data-paused'),'false','menu motion has its own opt-out');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('#choices [data-art=options]').click();await phase('options');
 await page.locator('#livingMenu').evaluate(el=>{el.closest('details').open=true;});
 await page.locator('#livingMenu').uncheck();await page.locator('#restart').click();await phase('mode');
 assert.equal(await living.getAttribute('data-paused'),'true');
 const stopped=await living.getAttribute('data-tick');await page.waitForTimeout(400);assert.equal(await living.getAttribute('data-tick'),stopped);
 await page.reload();await phase('mode');assert.equal(await living.getAttribute('data-paused'),'true','opt-out persists');
 await page.locator('#choices [data-art=options]').click();await phase('options');
 await page.locator('#livingMenu').evaluate(el=>{el.closest('details').open=true;});await page.locator('#livingMenu').check();
 await page.locator('#restart').click();await phase('mode');
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.tick)>0);
 const checkMenuArt=async()=>{
  const controls=page.locator('#choices .mode-choice.illustrated img');
  await controls.last().waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelectorAll('#choices .mode-choice.illustrated').length===6);
  const art=await controls.evaluateAll(images=>images.map(im=>{
   const box=im.getBoundingClientRect(),button=im.parentElement;
   return {key:button.dataset.art,url:im.src,width:box.width,height:box.height,
    loaded:im.complete&&im.naturalWidth>0,label:button.querySelector('strong').textContent};
  }));
  assert.deepEqual(art.map(a=>a.key),['solo','quick','ranked','armory','guide','options']);
  for(const a of art){
   assert.ok(a.url.includes('/assets/art/menu/'+a.key+'.webp')&&a.loaded&&a.label,a.key+' retains artwork and accessible label');
   assert.ok(a.height>=25&&a.width>=36,a.key+' has visible artwork');
  }
 };
 await checkMenuArt();
 assert.ok(await page.locator('#choices .mode-choice[data-art=ranked]').isEnabled(),'Champions stable is available');
 await page.locator('#choices .mode-choice[data-art=ranked]').click();
 await page.locator('#championsPanel').waitFor({state:'visible'});
 await page.locator('#championsEmptyGuide').waitFor({state:'visible'});
 assert.match(await page.locator('#championsEmptyGuide').innerText(),/Win in Quick Play to promote a squad to the Champions Arena/);
 assert.equal(await page.locator('#championsEntries .champion-team-tabs button:disabled').count(),3,'empty stable has three unavailable slots');
 assert.match(await page.locator('#championsStatus').innerText(),/0\/3 saved squads/);
 await page.locator('#championsClose').click();
 await page.locator('#championsPanel').waitFor({state:'hidden'});
 await checkMenuArt();
 // Fullscreen is optional; exercise the real browser API where available.
 const fullscreenSupported=await page.evaluate(()=>document.fullscreenEnabled);
 if(fullscreenSupported){
  const toggle=page.locator('#fullscreenToggle');
  assert.ok(await toggle.isVisible(),'fullscreen opt-in visible');
  await page.locator('#choices [data-art=options]').click();await phase('options');
  await page.locator('#ambientMode').evaluate(el=>{el.closest('details').open=true;});
  assert.equal(await page.locator('#ambientMode').isChecked(),false);
  await page.locator('#ambientMode').check();await page.locator('#restart').click();await phase('mode');
  await page.clock.install();
  await toggle.click();
  await page.waitForFunction(()=>!!document.fullscreenElement);
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  await page.clock.fastForward(61000);
  await page.waitForFunction(()=>document.documentElement.dataset.ambientDim==='true',null,{timeout:10000}).catch(async e=>{throw Error('Ambient dim failed: '+JSON.stringify(await page.evaluate(()=>({fullscreen:!!document.fullscreenElement,hidden:document.hidden,phase:document.querySelector('#layout').dataset.phase,settings:localStorage.getItem('ab-performance-v1'),dim:document.documentElement.dataset.ambientDim}))),{cause:e});});
  await page.mouse.move(10,10);
  assert.equal(await page.locator('html').getAttribute('data-ambient-dim'),'false');
  await page.clock.fastForward(61000);
  await page.waitForFunction(()=>document.documentElement.dataset.ambientDim==='true');
  await toggle.click();
  await page.waitForFunction(()=>!document.fullscreenElement);
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('html').getAttribute('data-ambient-dim'),'false');
 }else assert.equal(await page.locator('#fullscreenToggle').isVisible(),false);
 const inViewport=async(selector,name)=>{const b=await page.locator(selector).boundingBox();const v=page.viewportSize();assert.ok(b&&b.y>=-1&&b.y+b.height<=v.height+1,name+' '+selector+' within viewport')};
 for(const [name,width,height] of [['small-portrait',360,640],['portrait',390,844],['landscape',844,390],['desktop',1366,768]]){await page.setViewportSize({width,height});await page.waitForTimeout(100);await inViewport('#choices .mode-choice:last-child',name+' menu');
  const geometry=await living.evaluate(el=>({canvas:el.width/el.height,css:el.clientWidth/el.clientHeight,w:el.width,h:el.height}));
  assert.ok(Math.abs(geometry.canvas-geometry.css)<.025,name+' native world projection '+JSON.stringify(geometry));
  assert.ok(geometry.w>=540&&geometry.h>=390,name+' full field backing');
  const menuBox=await page.locator('#decision').boundingBox();
  if(width<height){
   const arenaBox=await living.boundingBox();
   const mount=await page.locator('#menuArena').boundingBox();
   assert.ok(Math.abs(arenaBox.y-mount.y)<1&&Math.abs(arenaBox.height-mount.height)<1,name+' camera fills available height');
   assert.ok(Math.abs(menuBox.y-arenaBox.y-arenaBox.height)<=5,name+' dock meets arena rail');
   const fit=await page.locator('#decision').evaluate(d=>{
    const resume=d.querySelector('#resumeSolo'),hidden=resume.hidden;
    try{
     resume.hidden=false;
     return getComputedStyle(d).overflowY==='visible'&&resume.getBoundingClientRect().bottom<=Math.min(innerHeight,d.getBoundingClientRect().bottom)+1;
    }finally{resume.hidden=hidden;}
   });
   assert.ok(fit,name+' Resume Solo fits without scrolling');
  }
   await inViewport('#recognitionMenu',name+' recognition');
   if(await page.locator('#recognitionOpponent option').count()>1)assert.ok(await page.locator('#recognitionMore').isVisible(),name+' commendation access');
   const ticker=page.locator('#recognitionMenu > #achievementTicker');
   assert.equal(await ticker.count(),1,name+' ticker belongs to recognition panel');
   assert.equal(await ticker.evaluate(el=>el.nextElementSibling?.classList.contains('recognition-bar')),true,name+' ticker directly above props');
   // Use one browser task: real feed timers can replace a synthetic message
   // between separate Playwright calls, especially after clock fast-forward.
   const probe=await ticker.evaluate(el=>{
    const text=el.firstElementChild,children=[...text.childNodes];
    const was={active:el.dataset.active,static:el.dataset.static,duration:text.style.getPropertyValue('--ticker-duration'),travel:text.style.getPropertyValue('--ticker-travel')};
    const priorAnimation=text.getAnimations().find(a=>a.animationName==='achievement-pass'),priorTime=priorAnimation?.currentTime;
    const geometry=()=>['#achievementTicker','#recognitionMenu','.recognition-bar','#choices','#decision','#menuArena','#arena'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height];});
    try{
     el.dataset.active='false';const before=geometry();
     el.dataset.static='false';text.textContent='Test announcement with a long description that must not resize the menu or move the controls.';
     text.style.setProperty('--ticker-duration','12000ms');text.style.setProperty('--ticker-travel',el.clientWidth+'px');el.dataset.active='true';
     const moving=geometry(),start=el.getBoundingClientRect();
     const animation=text.getAnimations().find(a=>a.animationName==='achievement-pass');
     let motion=null;
     if(animation){
      animation.pause();
      const position=t=>{animation.currentTime=t;return text.getBoundingClientRect();};
      motion={a:position(0).left,b:position(6000).left,c:position(12000).right,left:start.left,right:start.right};
     }
     el.dataset.static='true';const stationary=geometry();
     el.dataset.active='false';const idle=geometry();
     const fits=r=>r[1]>=-1&&r[1]+r[3]<=innerHeight+1;
     const menu=document.querySelector('#choices .mode-choice:last-child').getBoundingClientRect();
     return {before,moving,stationary,idle,motion,visible:fits(moving[0]),menuFits:menu.top>=-1&&menu.bottom<=innerHeight+1,animationName:getComputedStyle(text).animationName};
    }finally{
     text.replaceChildren(...children);
     if(was.static===undefined)delete el.dataset.static;else el.dataset.static=was.static;
     if(was.active===undefined)delete el.dataset.active;else el.dataset.active=was.active;
     text.style.setProperty('--ticker-duration',was.duration);text.style.setProperty('--ticker-travel',was.travel);
     const restored=text.getAnimations().find(a=>a.animationName==='achievement-pass');
     if(restored&&priorTime!=null)restored.currentTime=priorTime;
    }
   });
   const sameGeometry=(actual,message)=>{assert.equal(actual.length,probe.before.length,message);for(let i=0;i<actual.length;i++)for(let j=0;j<4;j++)assert.ok(Math.abs(actual[i][j]-probe.before[i][j])<=.05,message+' geometry delta '+JSON.stringify({i,j,before:probe.before[i][j],actual:actual[i][j]}));};
   assert.ok(probe.visible,name+' visible ticker');
   sameGeometry(probe.moving,name+' fixed lane leaves arena and all menu controls unchanged');
   const motion=probe.motion;
   assert.ok(motion&&motion.a>=motion.right-1&&motion.b<motion.a&&motion.c<=motion.left+1,name+' marquee travels completely right to left '+JSON.stringify(motion));
   sameGeometry(probe.stationary,name+' stationary announcement leaves geometry unchanged');
   sameGeometry(probe.idle,name+' idle announcement leaves geometry unchanged');
   assert.ok(probe.menuFits,name+' menu with fixed ticker within viewport');
  const court=await living.boundingBox();assert.ok(court.height>100&&court.width>100,name+' useful fitted court');
  await page.screenshot({path:'qa-artifacts/menu-'+name+'.png'});}
 // Saver startup and Solo handoff are independent of the long menu/ticker
 // fixture above. Keep one origin/context across the actual saver-to-normal
 // reload and subsequent match, without accumulating unrelated startup loads.
 await page.close();verifyFixtureTraffic();
 await freshServer();
 page=await newMenuPage('saver',{width:390,height:580},'saver-to-solo');
 living=page.locator('#menuArena #arena');
 const mobile=await page.context().newCDPSession(page);await mobile.send('Emulation.setCPUThrottlingRate',{rate:4});
 await navigateToReadyMenu(page,origin,{artifact:'qa-artifacts/menu-saver-readiness.png'});await phase('mode');
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.renderedTick)>10,null,{timeout:20000});
 const saverSignature=await page.locator('#arena').getAttribute('data-pose-signature');
 const saverPixels=await page.locator('#arena').evaluate(el=>el.toDataURL());
 await page.waitForFunction(s=>document.querySelector('#arena').dataset.poseSignature!==s,saverSignature,{timeout:20000});
 await page.waitForFunction(p=>document.querySelector('#arena').toDataURL()!==p,saverPixels,{timeout:20000});
 await page.screenshot({path:'qa-artifacts/menu-saver-short-portrait.png'});
 await mobile.send('Emulation.setCPUThrottlingRate',{rate:1});
 await page.evaluate(()=>localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',reducedMotion:false})));await navigateToReadyMenu(page,page.url(),{reload:true,artifact:'qa-artifacts/menu-post-saver-readiness.png'});await phase('mode');
 await page.setViewportSize({width:390,height:844});
 const currentArena=await page.locator('#arena').elementHandle();
 await page.locator('#choices .mode-choice').first().click();
 await phase('start');
 assert.equal(await living.count(),0,'arena leaves menu mount');assert.ok(await currentArena.evaluate(el=>el===document.querySelector('#arena')&&el.parentElement.id==='arenaSurface'),'same canvas restored to combat surface');assert.equal(await page.locator('#menuArenaControl').count(),0,'no menu playback button');
 for(const [name,width,height] of [['small-portrait',360,640],['landscape',844,390],['desktop',1366,768]]){await page.setViewportSize({width,height});await page.waitForTimeout(100);await inViewport('#restart',name+' chassis');await inViewport('#dungeonPreview',name+' dungeon preview');for(const id of ['bruiser','rogue','ranged'])await inViewport('#choices .chassis-choice[data-art='+id+']',name+' '+id);await page.screenshot({path:'qa-artifacts/chassis-'+name+'.png'});}
 await page.setViewportSize({width:390,height:844});
 await page.locator('#choices .chassis-choice').first().click();
 await phase('draft');
 for(const [name,width,height] of [['portrait',390,844],['landscape',844,390],['desktop',1366,768],['laptop',1280,720],['large-desktop',1920,1080]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#decision > #arenaStage #arena').count(),1,name+' shared opening draft canvas');
  assert.equal(await page.locator('#layout').getAttribute('data-intro-board'),'true',name+' opening board shared with Quick Play');
  assert.ok(await page.locator('#decision > #arenaStage #arena').isVisible(),name+' preparation court visible');
  assert.equal(await page.locator('#arenaHostBanner').isVisible(),false,name+' Solo skips opening cinematic');
  const board=await page.locator('#decision').boundingBox(),court=await page.locator('#arena').boundingBox();
  assert.ok(court.width>=board.width-4&&court.height>=board.height-4,name+' full draft board court');
  await page.waitForFunction(()=>{const a=document.querySelector('#arena');return Math.abs(a.width/a.height-a.clientWidth/a.clientHeight)<.02;});
  assert.equal(await page.locator('#battlePanel').isVisible(),false,name+' inactive combat controls hidden');
  assert.equal(await page.locator('#choices .draft-card').count(),6);
  for(const selector of ['#advance','#skipDraft','#squad'])assert.ok(await page.locator(selector).isVisible(),name+' '+selector);
  const card=page.locator('#choices .draft-card:not(:disabled):not([data-kind=unit])').first();
  if(await card.count())await card.click();else await page.locator('#choices .draft-card:not(:disabled)').first().click();
  assert.ok(await page.locator('.draft-assignment-preview').isVisible(),name+' pending assignment');
  if(name==='portrait'){
   const selected=await page.locator('#choices .draft-card.selected').textContent();
   assert.equal(await page.locator('#restart').isVisible(),false,'no destructive action beside draft controls');
   const menuBounds=await page.locator('#matchMenu').boundingBox(),confirmBounds=await page.locator('#advance').boundingBox();
   assert.ok(menuBounds.y+menuBounds.height<confirmBounds.y,'match menu physically separated from confirm');
   await page.locator('#matchMenu').click();
    await page.locator('#matchMenuDialog').waitFor({state:'visible'});
    assert.equal(await page.locator('#draftRestartDialog').isVisible(),false,'menu opens without exit warning');
    await page.locator('#matchMenuExit').click();
    await page.locator('#draftRestartDialog').waitFor({state:'visible'});
   assert.equal(await page.locator('#draftRestartCancel').evaluate(el=>document.activeElement===el),true,'safe action focused');
   await page.locator('#draftRestartCancel').click();
   assert.equal(await page.locator('#layout').getAttribute('data-phase'),'draft');
   assert.equal(await page.locator('#choices .draft-card.selected').textContent(),selected,'cancel preserves selection');
   await page.locator('#matchMenu').click();await page.keyboard.press('Escape');
   assert.equal(await page.locator('#matchMenuDialog').isVisible(),false,'Escape closes match menu');
    assert.equal(await page.locator('#draftRestartDialog').isVisible(),false,'Escape never initiates restart');
  }
  await page.evaluate(()=>window.scrollTo(0,0));
  if(width<1101){
   assert.equal(await page.locator('#draftOpponents').isVisible(),false,name+' compact scouting access');
   await page.locator('.draft-squad-more').click();
   assert.match(await page.locator('#draftInfoDialog').textContent(),/Bot 1/);
   await page.locator('#draftInfoDialog button').click();
   await page.evaluate(()=>window.scrollTo(0,0));
   for(const selector of ['#choices','#advance','#skipDraft'])await inViewport(selector,name+' draft');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),name+' no draft page scrolling');
  }
  if(width>=1101&&height>=650){
   const opponents=page.locator('#draftOpponents');
   assert.ok(await opponents.isVisible(),name+' opponent scouting visible');
   assert.equal(await opponents.locator('.draft-opponent-team').count(),3);
   const offersBox=await page.locator('#choices').boundingBox(),scoutingBox=await opponents.boundingBox();
   assert.ok(scoutingBox.y>=offersBox.y+offersBox.height-1&&scoutingBox.height>=90,name+' scouting below offers');
   await inViewport('#draftOpponents',name+' opponent builds');
   assert.ok(await page.locator('.draft-desktop-detail').isVisible(),name+' inline card description');
   assert.ok((await page.locator('.draft-desktop-detail').textContent()).trim().length>0);
   const offers=page.locator('#choices'),squad=page.locator('#squad');
   const a=await offers.boundingBox(),b=await squad.boundingBox();
   assert.ok(a.x+a.width<=b.x+1,name+' offers beside assignment rail');
   for(const selector of ['#choices','#advance','#skipDraft','#matchMenu'])await inViewport(selector,name+' draft');
   const bounds=await page.evaluate(()=>({height:innerHeight,scroll:document.documentElement.scrollHeight,main:document.querySelector('main').getBoundingClientRect().bottom,decision:document.querySelector('#decision').getBoundingClientRect().bottom}));
   assert.ok(bounds.scroll<=bounds.height+1,name+' no draft page scrolling '+JSON.stringify(bounds));
  }
  await page.screenshot({path:'qa-artifacts/draft-'+name+'.png',fullPage:true});
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#skipDraft').click();
 await page.locator('#advance').click();
 await phase('fight');
 assert.ok(await page.locator('#portraitFighters').isVisible(),'roster visible on direct portrait combat entry');
 assert.ok(await page.locator('.portrait-event-list').isVisible(),'combat events visible on entry');
 await page.waitForFunction(()=>document.querySelector('#layout').dataset.portraitCamera==='follow');
 assert.ok(await page.locator('#cameraToggle').isVisible(),'portrait camera toggle');
 const initialFocus=await page.locator('#arena').boundingBox();assert.ok(initialFocus.height>initialFocus.width,'tall portrait view');
 await page.locator('#cameraToggle').click();
 await page.waitForFunction(()=>document.querySelector('#layout').dataset.portraitCamera==='overview');
 const full=await page.locator('#arena').boundingBox();assert.ok(full.width>full.height,'overview restores wide arena');
 await page.locator('#cameraToggle').click();
 await page.waitForFunction(()=>document.querySelector('#layout').dataset.portraitCamera==='follow');
 await page.locator('#speed').selectOption('0.5');
 const tray=page.locator('#combatTrayToggle');
 const eventTray=page.locator('#eventTrayToggle');
 await inViewport('#eventTrayToggle','independent event control');
 const beforeEventTray=await page.locator('#arena').boundingBox();
 await eventTray.click();
 assert.equal(await eventTray.getAttribute('aria-expanded'),'true');
 assert.ok(await page.locator('#combatEventTray').isVisible(),'event tray opens');
 await page.screenshot({path:'qa-artifacts/combat-event-tray-portrait.png'});
 const afterEventTray=await page.locator('#arena').boundingBox();
 for(const key of ['x','y','width','height'])assert.ok(Math.abs(beforeEventTray[key]-afterEventTray[key])<=1,'event overlay preserves arena '+key);
 await tray.click();
 assert.ok(await page.locator('#combatEventTray').isVisible(),'event tray remains open independently');
 await eventTray.click();
 assert.equal(await page.locator('#combatEventTray').isVisible(),false);
 assert.equal(await tray.getAttribute('aria-expanded'),'false');
 assert.equal(await page.locator('#portraitFighters').isVisible(),false,'collapsed portrait tray');
 assert.equal(await page.locator('#standings').isVisible(),true,'essential team standings retained');
 await inViewport('#combatTrayToggle','collapsed portrait restore control');
 await inViewport('#cameraToggle','collapsed portrait camera control');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.ok(await page.locator('#arena').evaluate(el=>Math.abs(el.width/el.height-el.clientWidth/el.clientHeight)<.02),'collapsed portrait uniform backing');
 await tray.click();
 assert.equal(await tray.getAttribute('aria-expanded'),'true');
 assert.ok(await page.locator('.portrait-event-list').isVisible(),'restored recent combat events');
 for(const [name,width,height] of [['landscape',844,390],['short-landscape',640,360],['ultrawide-short',915,300],['desktop',1366,768],['large-desktop',1920,1080],['small-portrait',360,640],['portrait',390,844],['rotated-back',844,390]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(150);
  await phase('fight');
  if(name==='landscape'){
   assert.equal(await page.locator('#combatEventTray').isVisible(),true,'landscape events use information rail');
   assert.equal(await page.locator('#layout > #combatEventTray').count(),1,'wide event tray mounted in rail');
   const beforeEvents=await page.locator('#arena').boundingBox();
   await page.locator('#eventTrayToggle').click();
   assert.equal(await page.locator('#combatEventTray').isVisible(),false,'wide event tray closes');
   const afterEvents=await page.locator('#arena').boundingBox();
   for(const key of ['x','y','width','height'])assert.ok(Math.abs(beforeEvents[key]-afterEvents[key])<=1,'wide event tray preserves arena '+key);
   await page.locator('#eventTrayToggle').click();
   await tray.click();
   assert.equal(await page.locator('#combatEventTray').isVisible(),true,'wide event tray stays open independently');
   assert.equal(await page.locator('#fighterInfo').isVisible(),false,'collapsed wide inspector');
   assert.equal(await page.locator('#squad').isVisible(),false,'collapsed wide squad');
   await inViewport('#combatTrayToggle','wide restore control');
   assert.ok(await page.locator('#arena').isVisible());
   await tray.click();
   assert.ok(await page.locator('#squad').isVisible(),'wide squad restored');
  }
  const arena=await page.locator('#arena').boundingBox();
  const standings=await page.locator('.standings-panel').boundingBox();
  assert.ok(arena&&standings,name+' arena and standings');
  assert.equal(await page.locator('#arenaSurface > .standings-panel').count(),1,name+' single mounted standings');
  assert.equal(await page.locator('#standings .stand').count(),4,name+' four team health displays');
  assert.ok(standings.x>=arena.x-1&&standings.x+standings.width<=arena.x+arena.width+1,name+' standings aligned to arena width');
  const wall=await page.locator('#arena').evaluate(el=>el.dataset.wall==='true');
  const slot=await page.locator('#arenaStage').boundingBox();
  assert.ok(slot&&arena.width<=slot.width+1&&arena.height<=slot.height+1,name+' fit to actual slot');
  const overlay=await page.locator('#arenaSurface > .standings-panel').evaluate(el=>getComputedStyle(el).position==='absolute');
  const focused=await page.locator('#layout').evaluate(el=>el.dataset.portraitCamera==='follow');
   if(focused){
    assert.ok(width<height,name+' follow is portrait-only');
    assert.ok(await page.locator('#cameraMap').isVisible(),name+' minimap visible');
    assert.ok(standings.y+standings.height<=arena.y+1,name+' fixed standings outside camera');
    const backing=await page.locator('#arena').evaluate(el=>({ratio:el.width/el.height,display:el.clientWidth/el.clientHeight}));
    assert.ok(Math.abs(backing.ratio-backing.display)<.02,name+' uniform backing aspect');
   }else{
   const budget=slot.height-(overlay?0:36);
  const expected=Math.min(slot.width,budget*(wall?720/632:720/520));
  assert.ok(Math.abs(arena.width-expected)<=2,name+' maximizes uniform scale');
  if(wall&&overlay){
   assert.ok(standings.y>=arena.y-1&&standings.y+standings.height<=arena.y+arena.height*112/632+1,name+' HUD stays within decorative wall');
  }else{
   assert.ok(standings.y+standings.height<=arena.y+1,name+' HUD above playable canvas');
  }
  assert.ok(arena.x>=-1&&arena.x+arena.width<=width+1,name+' horizontal arena bounds');
  const ratio=await page.locator('#arena').evaluate(el=>el.dataset.wall==='true'?720/632:720/520);
  assert.ok(Math.abs(arena.width/arena.height-ratio)<0.03,name+' arena ratio');
   }
  assert.equal(await page.locator('#choices').isVisible(),false,name+' hide draft offers');
  if(width>height){
   assert.ok(arena.y>=-1&&arena.y+arena.height<=height+1,name+' vertical arena bounds');
   assert.ok(arena.x+arena.width<= (await page.locator('#fighterInfo').boundingBox()).x+1,name+' arena left of inspection');
   assert.ok(await page.locator('#squad').isVisible(),name+' squad visible');
   assert.ok(await page.locator('#fighterInfo').isVisible(),name+' fighter inspection available');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),name+' no page overflow');
  }else{
   assert.ok(arena.y+arena.height<=height+1,name+' portrait arena fits');
   assert.ok(arena.x>=-1&&arena.x+arena.width<=width+1,name+' portrait arena horizontally fits '+JSON.stringify(arena));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' no portrait horizontal overflow');
   assert.equal(await page.locator('#decision').isVisible(),false,name+' portrait unchanged');
  }
  if(width<height){
   const roster=page.locator('#portraitFighters'),strip=roster.locator('.portrait-team-roster'),cards=strip.locator('button');
   assert.ok(await roster.isVisible(),name+' persistent portrait roster');
   assert.ok(await cards.count()>=4,name+' all teams represented');
   const panel=await roster.boundingBox(),surface=await page.locator('#arenaSurface').boundingBox();
   if(focused&&height>=520){
    assert.equal(await roster.evaluate(el=>getComputedStyle(el).position),'absolute',name+' roster floats over scene');
    assert.ok(panel.y<surface.y+surface.height-1,name+' tactical overlay shares world surface');
    assert.ok(Math.abs(panel.y+panel.height-surface.y-surface.height)<=3,name+' dock anchored to scene bottom');
    const toggle=await page.locator('#cameraToggle').boundingBox();
    assert.ok(toggle&&toggle.y+toggle.height<=panel.y+1,name+' overview control above dock');
   }else assert.ok(panel.y>=surface.y+surface.height-1,name+' fitted overview/short fallback roster');
   // Rotation preserves an existing desktop selection. Explicitly clear it before testing the feed.
   const selected=roster.locator('button.portrait-fighter-card[aria-pressed=true]');
   if(await selected.count()){assert.ok(await roster.locator('.portrait-build-modules').isVisible(),name+' rotation preserves selected build');await roster.locator('.portrait-clear-fighter').click();}
   assert.ok(await roster.locator('.portrait-event-list').isVisible(),name+' events visible when unselected');
   const detailBox=await roster.locator('.portrait-fighter-build').boundingBox();
   assert.ok(detailBox&&detailBox.height>=40,name+' contextual panel has usable height');
   // Measure inspection stability within the same camera mode. A camera
   // mode switch intentionally changes the fitted rectangle.
   if(await page.locator('#layout').getAttribute('data-portrait-camera')!=='follow'){
    await page.locator('#cameraToggle').click();
    await page.waitForFunction(()=>document.querySelector('#layout').dataset.portraitCamera==='follow');
   }
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const before=await page.locator('#arena').boundingBox();
   await cards.nth(1).click();
   await page.waitForFunction(()=>document.querySelector('#layout').dataset.portraitCamera==='follow');
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await cards.nth(1).getAttribute('aria-pressed'),'true');
   assert.ok(await roster.locator('.portrait-build-modules').isVisible(),name+' drafted modules visible without disclosure');
   assert.ok((await roster.locator('.portrait-build-modules').textContent()).trim().length>0);
   const after=await page.locator('#arena').boundingBox();
   for(const key of ['x','y','width','height'])assert.ok(Math.abs(before[key]-after[key])<=1,name+' stable arena '+key+' '+JSON.stringify({before,after}));
   assert.ok(after.x>=-1&&after.x+after.width<=width+1,name+' inspected portrait fits horizontally');
   await inViewport('#portraitFighters',name+' roster');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),name+' no portrait page overflow');
   await page.screenshot({path:'qa-artifacts/inspection-'+name+'-build.png'});
   await roster.locator('.portrait-clear-fighter').click();
   assert.ok(await roster.locator('.portrait-event-list').isVisible(),name+' log restored');
   await page.screenshot({path:'qa-artifacts/inspection-'+name+'-dashboard.png'});
  }else{
  const info=page.locator('#fighterInfo');
  const summary=info.locator(':scope > summary');
  if(await info.evaluate(el=>el.open))await summary.click();
  const before=await page.locator('#arena').boundingBox();
  await summary.click();
  assert.equal(await info.evaluate(el=>el.open),true,name+' inspection opens');
  const after=await page.locator('#arena').boundingBox();
  for(const key of ['x','y','width','height'])assert.ok(Math.abs(before[key]-after[key])<=1,name+' stable arena '+key);
  assert.ok(await page.locator('#inspector').isVisible(),name+' inspection content available');
  assert.equal(await page.locator('.inspector-teams>button').count(),4,name+' four teams available');
  await summary.click();
  assert.equal(await info.evaluate(el=>el.open),false,name+' inspection closes');
  if(width>=1101&&width>height){
   assert.match(await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundImage),/arena-surround\.svg/);
   const squadButton=page.locator('#squad > button.fighter').first();
   const old=await page.locator('#arena').boundingBox();
   await squadButton.click();
   assert.equal(await squadButton.getAttribute('aria-pressed'),'true',name+' squad selection');
   assert.equal(await info.evaluate(el=>el.open),true,name+' squad opens inspection');
   assert.ok(await page.locator('#inspector h3').first().isVisible(),name+' selected fighter details');
   const current=await page.locator('#arena').boundingBox();
   for(const key of ['x','y','width','height'])assert.ok(Math.abs(old[key]-current[key])<=1,name+' squad selection stable '+key);
   await page.screenshot({path:'qa-artifacts/inspection-'+name+'.png'});
   await summary.click();
  }else{
   assert.match(await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundImage),/arena-surround\.svg/);
  }
  }
  await page.screenshot({path:'qa-artifacts/combat-'+name+'.png'});
 }
 await page.locator('#speed').selectOption('4');
 await page.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='results',{},{timeout:60000});
 assert.equal(await page.locator('#layout > .standings-panel').count(),1,'standings returned to results layout');
 assert.equal(await page.locator('#arenaHeading #resultHeadline').count(),1,'outcome attached to battlefield');
 assert.equal(await page.locator('#layout').getAttribute('data-result-scene'),'confirmed');
 for(const [name,width,height] of [['small-portrait',360,640],['portrait',390,844],['landscape',844,390],['short-landscape',640,360],['desktop',1366,768],['laptop',1280,720],['large-desktop',1920,1080]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(100);
  await inViewport('#advance',name+' result next draft');
  assert.equal(await page.locator('#resultDetails').evaluate(el=>el.open),false);
  if((width>=1101&&height>=650)||(width<height&&height>=520)){
   const arena=page.locator('#arena'),before=await arena.boundingBox();
   assert.ok(before&&before.width>80&&before.height>60,name+' visible final court');
   if(width<height)assert.ok(before.width>=width*.80,name+' final court keeps at least 80% screen width '+JSON.stringify(before));
   assert.ok(before.x>=-1&&before.x+before.width<=width+1,name+' final court fits horizontally');
   const slot=await page.locator('#arenaStage').boundingBox();
   const ratio=await arena.evaluate(el=>el.dataset.wall==='true'?720/632:720/520);
   assert.ok(Math.abs(before.width-Math.min(slot.width,slot.height*ratio))<=2,name+' result arena fitted');
   await page.locator('#resultDetails summary').click();
   await inViewport('#advance',name+' expanded result action');
   const after=await arena.boundingBox();
   for(const key of ['x','y','width','height'])assert.ok(Math.abs(before[key]-after[key])<=1,name+' stable results arena '+key);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),name+' no results page scrolling');
   await page.locator('#resultDetails summary').click();
  }
  await page.screenshot({path:'qa-artifacts/results-'+name+'.png'});
 }
 await page.locator('#resultDetails summary').click();assert.equal(await page.locator('#roundSummary').isVisible(),true);
 await page.locator('#resultDetails summary').click();
 // The same canvas must survive a complete second-round handoff.
 await page.setViewportSize({width:360,height:640});
 await page.locator('#advance').click();
 await phase('draft');
 assert.equal(await page.locator('#decision > #arenaStage #arena').count(),1,'later round shares the preparation court');
 const draftBacking=await page.locator('#arena').evaluate(el=>({ratio:el.width/el.height,display:el.clientWidth/el.clientHeight,width:el.clientWidth}));
 assert.ok(Math.abs(draftBacking.ratio-draftBacking.display)<.03&&draftBacking.width>=300,'later draft retains a substantial uniformly projected arena');
 await page.locator('#skipDraft').click();
 await page.locator('#advance').click();
 await phase('fight');
 assert.equal(await page.locator('#battlePanel #arena').count(),1);
 await page.waitForFunction(()=>document.querySelector('#layout').dataset.portraitCamera==='follow');
 await page.waitForFunction(()=>{const el=document.querySelector('#arena');return el.clientHeight>0&&Math.abs(el.width/el.height-el.clientWidth/el.clientHeight)<.02;},{},{timeout:2000});
 assert.ok(await page.locator('#arena').evaluate(el=>Math.abs(el.width/el.height-el.clientWidth/el.clientHeight)<.02),'round two uniform combat backing');
 // The standalone Armory is an independent scenario. Use a fresh server and
 // context so the many preceding menu/match navigations cannot exhaust its
 // per-client asset budget. Keep the normal production admission guard enabled.
 await page.close();verifyFixtureTraffic();
 armoryServer=createApp();
 await new Promise(resolve=>armoryServer.listen(0,'127.0.0.1',resolve));
 const armoryPage=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1});
 const armoryErrors=[],armoryHttpErrors=[],armoryFailedRequests=[];
 armoryPage.on('pageerror',e=>{errors.push(String(e));armoryErrors.push(String(e));});
 armoryPage.on('response',r=>{if(r.status()>=400)armoryHttpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
 armoryPage.on('requestfailed',r=>armoryFailedRequests.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
 try{
  await armoryPage.goto('http://127.0.0.1:'+armoryServer.address().port+'/armory.html',{waitUntil:'domcontentloaded'});
  assert.ok(await armoryPage.locator('link[href*="interface-polish.css"]').count(),'Armory shares interface materials');
  await armoryPage.waitForFunction(()=>document.getElementById('equip')?.disabled===false);
 }catch(error){
  const state=await armoryPage.evaluate(()=>({readyState:document.readyState,status:document.getElementById('status')?.textContent,equipDisabled:document.getElementById('equip')?.disabled,playDisabled:document.getElementById('play')?.disabled})).catch(e=>({evaluationError:String(e)}));
  console.error('ARMORY_READINESS_FAILURE '+JSON.stringify({state,errors:armoryErrors,httpErrors:armoryHttpErrors,failedRequests:armoryFailedRequests}));
  await armoryPage.screenshot({path:'qa-artifacts/armory-readiness-failure.png'}).catch(()=>{});
  throw error;
 }
 for(const [name,width,height] of [['desktop',1366,768],['portrait',390,844],['landscape',844,390]]){
  await armoryPage.setViewportSize({width,height});await armoryPage.waitForTimeout(100);
  await armoryPage.evaluate(()=>window.scrollTo(0,0));
  assert.ok(await armoryPage.locator('#preview').isVisible());
  assert.ok(await armoryPage.locator('#preview').evaluate(el=>el.width===264&&el.height===280&&el.getBoundingClientRect().width<=264.1),'native preview dimensions');
  assert.ok(await armoryPage.locator('#gearSearch').isVisible());
  const count=await armoryPage.locator('#gear .armory-item:not([hidden])').count();
  assert.ok(count>0&&count<=(width>=1200?6:4),name+' one equipment row');
  if(await armoryPage.locator('#gearNext').isVisible()){
   const first=await armoryPage.locator('#gear .armory-item:not([hidden])').first().getAttribute('data-item');
   await armoryPage.locator('#gearNext').click();
   assert.notEqual(await armoryPage.locator('#gear .armory-item:not([hidden])').first().getAttribute('data-item'),first);
   await armoryPage.locator('#gearPrev').click();
   assert.equal(await armoryPage.locator('#gear .armory-item:not([hidden])').first().getAttribute('data-item'),first);
  }
  await armoryPage.locator('#gearSearch').fill('zzzz-no-match');
  assert.equal(await armoryPage.locator('#gear .armory-item:not([hidden])').count(),0);
  assert.ok(await armoryPage.locator('#gearEmpty').isVisible());
  await armoryPage.locator('#gearSearch').fill('');
  assert.equal(await armoryPage.locator('#gear .armory-item:not([hidden])').count(),count);
  await armoryPage.screenshot({path:'qa-artifacts/armory-'+name+'.png',fullPage:true});
 }
 assert.deepEqual(errors,[]);
 console.log('Responsive arena, draft, and rotation browser checks passed');
}finally{
 await browser?.close();
 if(armoryServer)await new Promise(resolve=>armoryServer.close(resolve));
 await new Promise(resolve=>server.close(resolve));
}
