import {MATCH_INTRO_MS,INTRO_BANNER_MS,INTRO_ACTOR_MS,INTRO_SWEEP_MS,INTRO_SUMMON_MS} from '../src/match-intro-timing.js';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {navigateToReadyMenu} from './browser-menu-readiness.js';
import {createBrowserQaTraffic} from './browser-qa-traffic.js';
import {createQuickPlay} from '../server/quick-play.js';
import {ARENAS} from '../src/simulation.js';
import {ARENA_SKINS} from '../src/browser/arena-skin-catalog.js';
const traffic=createBrowserQaTraffic();
const collectionFixture=await traffic.start('arena-collection');let origin=collectionFixture.url;
const dir='qa-artifacts/staging';await mkdir(dir,{recursive:true});let browser;
const skins=[{id:'courtyard',label:'Original courtyard',assets:{}},...ARENA_SKINS];
const selection=(m,layout)=>({skin:m.id,...Object.fromEntries(Object.entries(m.slots||{}).map(([k,s])=>{const v=s.values.filter(x=>x!=='none');return [k,v[layout%v.length]||s.default];}))});
const parity=new Map();
try{
 browser=await chromium.launch({headless:true});const errors=[],cases=[];const page=await browser.newPage({viewport:{width:1000,height:1040}});page.on('pageerror',e=>errors.push(String(e)));await page.goto(origin+'/arena-review.html');await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:30000});

 for(const skin of skins)for(let layout=0;layout<ARENAS.length;layout++)for(const quality of ['balanced','high','saver']){
  const m=await page.evaluate(p=>window.arenaQA.configure(p),{layout,quality,skin:selection(skin,layout),ticks:32});
  assert.deepEqual(m.obstacles,ARENAS[layout].obstacles);assert.equal(m.terrain,5);assert.equal(m.skin.loaded,Object.keys(skin.assets).length);
  assert.equal(m.skin.ready,skin.id!=='courtyard');assert.ok(m.armoryReady&&m.rendered>0&&m.spikes>0,JSON.stringify(m));
  const early=await page.evaluate(()=>arenaQA.render(12));
  if(quality==='balanced')await page.locator('canvas').screenshot({path:`${dir}/${skin.id}-layout-${layout}-active.png`});
  await page.evaluate(()=>arenaQA.step(110));const end=await page.evaluate(()=>arenaQA.render(12));
  assert.ok(end.rendered>0&&end.activeAttackFrames>0&&end.simulationSamples>0,JSON.stringify(end));
  if(quality==='saver')assert.equal(end.maxParticles,0);else assert.ok(end.maxParticles>0);
  const key=String(layout);if(parity.has(key))assert.deepEqual(end.unitStates,parity.get(key),'skin and graphics must not change battle state');else parity.set(key,end.unitStates);
  if(quality==='balanced')await page.locator('canvas').screenshot({path:`${dir}/${skin.id}-layout-${layout}-combat.png`});
  cases.push({...end,skinId:skin.id,quality,earlyRenderMedian:early.frameMedian,earlyRenderP95:early.frameP95,earlyCombatants:early.rendered});
  console.log('ARENA_CASE '+JSON.stringify({skin:skin.id,layout:ARENAS[layout].name,quality,initialCombatants:early.rendered,combatants:end.rendered,renderMs:end.frameMedian,renderP95:end.frameP95,earlyRenderMs:early.frameMedian,earlyRenderP95:early.frameP95,simMs:end.simulationMedian,simP95:end.simulationP95,simSamples:end.simulationSamples,particles:end.maxParticles,spikes:end.spikes}));
 }
 await page.setViewportSize({width:390,height:844});
 for(const skin of skins){
  await page.evaluate(p=>arenaQA.configure(p),{layout:1,quality:'balanced',skin:selection(skin,1),ticks:120});
  await page.locator('canvas').screenshot({path:`${dir}/${skin.id}-mobile-twin-pillars.png`});
 }
 await page.setViewportSize({width:1000,height:1040});

// Shared presentation validation: exercise a data-only alternate manifest, actual tile/parts drawing,
// and visible time-varying environmental pixels independent of simulation.
const shared=await page.evaluate(async()=>{
 const {createArenaSkinSystem}=await import('/src/browser/arena-skin.js?v=arena-skin-stage-4');
 const {ARENA_SKINS}=await import('/src/browser/arena-skin-catalog.js?v=arena-skin-stage-4');
 const m=structuredClone(ARENA_SKINS[0]);m.id='fixture-second';m.label='Data-only QA fixture';
 m.floor.limestone={mode:'tile',asset:'floor-limestone',rect:[20,20,680,480],tileWidth:180};
 m.perimeter={mode:'parts',parts:[{mode:'image',asset:'perimeter',rect:[0,0,720,20],crop:[0,0,1,20/520]},{mode:'image',asset:'perimeter',rect:[0,500,720,20],crop:[0,500/520,1,20/520]}]};
 const s=createArenaSkinSystem({manifests:[ARENA_SKINS[0],m],storage:null});
 const painter=s.create();await s.load();
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=632;const c=canvas.getContext('2d',{willReadFrequently:true});
 const arena={obstacles:[]};const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>12)n++;return n;};
 const draw=(t,animate,withEnv=true)=>{c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,720,632);c.translate(0,112);painter.terrain(c,arena);if(withEnv)painter.environment(c,arena,t,{animate,high:false,units:[]});return c.getImageData(0,0,720,632).data;};
 const a=draw(.15,true),b=draw(1.65,true),stillA=draw(.15,false),stillB=draw(1.65,false);
 // Directly compare light spill on floor only (below wall and outside prop pixels).
 const floor=()=>c.getImageData(20,132,680,100).data;draw(.3,false);const lit=floor();s.set({light:'none'});draw(.3,false);const dark=floor();
 s.set({skin:'fixture-second'});await s.load();const second=draw(.7,true);const fixtureReady=painter.active()&&s.status().loaded===20;
 s.set({skin:'courtyard'});const fallback=!painter.active()&&s.status().loaded===0;painter.dispose();
 return {animatedPixels:diff(a,b),staticPixels:diff(stillA,stillB),lightSpillPixels:diff(lit,dark),fixtureReady,fixturePixels:second.reduce((n,v,i)=>n+(i%4===3&&v>0?1:0),0),fallback};
});
assert.ok(shared.animatedPixels>150&&shared.staticPixels===0&&shared.lightSpillPixels>150&&shared.fixtureReady&&shared.fixturePixels>200000&&shared.fallback,JSON.stringify(shared));
console.log('Shared arena environment QA',JSON.stringify(shared));


 const verified=[],budgets=[];
 for(const skin of ARENA_SKINS){
  const record=JSON.parse(await readFile('assets/art/'+skin.assetDirectory+'/manifest.json','utf8'));
  assert.equal(record.assets.length,Object.keys(skin.assets).length);
  assert.deepEqual(record.assets.map(a=>a.id).sort(),Object.keys(skin.assets).sort());
  let bytes=0,decodedBytes=0;
  for(const item of record.assets){
   const response=await page.request.get(origin+'/'+item.file);
   assert.equal(response.status(),200);assert.equal(response.headers()['content-type'],'image/webp');
   const body=await response.body();assert.equal(createHash('sha256').update(body).digest('hex'),item.sha256);assert.equal(body.length,item.bytes);
   bytes+=body.length;decodedBytes+=item.dimensions[0]*item.dimensions[1]*4;verified.push(skin.id+':'+item.id);
  }
  budgets.push({skin:skin.id,assets:record.assets.length,bytes,decodedBytes});
 }
 // Check each real skin at phone width, separating animation from simulation.
 const environment=await page.evaluate(async()=>{
  const {createArenaSkinSystem}=await import('/src/browser/arena-skin.js?v=arena-skin-stage-4');
  const {ARENA_SKINS}=await import('/src/browser/arena-skin-catalog.js?v=arena-skin-stage-4');
  const s=createArenaSkinSystem({manifests:ARENA_SKINS,storage:null}),painter=s.create(),c=document.createElement('canvas');
  c.width=380;c.height=Math.round(632*380/720);const g=c.getContext('2d',{willReadFrequently:true}),scale=380/720;
  const arena={obstacles:[]},diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>12)n++;return n;};
  const draw=(t,animate,high=false)=>{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(scale,0,0,scale,0,112*scale);painter.terrain(g,arena);painter.environment(g,arena,t,{animate,high,units:[]});return g.getImageData(0,0,c.width,c.height).data;};
  const output=[];
  for(const m of ARENA_SKINS){
   const defaults=Object.fromEntries(Object.entries(m.slots).map(([k,v])=>[k,v.default]));s.set({skin:m.id,...defaults});await s.load();
   const a=draw(.15,true),b=draw(1.65,true),hiA=draw(.15,true,true),hiB=draw(1.65,true,true),stillA=draw(.15,false),stillB=draw(1.65,false);
   const floor=()=>g.getImageData(11,70,358,50).data;draw(.3,false);const lit=floor();
   const off=Object.fromEntries(Object.entries(m.slots).filter(([k,v])=>v.values.includes('none')&&v.values.some(id=>m.props[id]?.light)).map(([k])=>[k,'none']));s.set(off);draw(.3,false);const dark=floor();
   output.push({skin:m.id,loaded:s.status().loaded,animatedPixels:diff(a,b),highAnimatedPixels:diff(hiA,hiB),staticPixels:diff(stillA,stillB),lightSpillPixels:diff(lit,dark)});
  }
  painter.dispose();return output;
 });
 for(const e of environment)assert.ok(e.animatedPixels>30&&e.highAnimatedPixels>30&&e.staticPixels===0&&e.lightSpillPixels>30,JSON.stringify(e));
 console.log('ARENA_ENVIRONMENT '+JSON.stringify(environment));console.log('ARENA_ASSETS '+JSON.stringify(budgets));

 // Existing semantic raster and inactive/active/retracted spike transitions.
 const cues=await page.evaluate(async()=>{const {drawMenuTerrain}=await import('/src/browser/menu-terrain.js?v=2026-12-18-movement-efficiency-6114');const {drawMenuSpikes}=await import('/src/browser/menu-spike-art.js?v=2026-12-18-movement-efficiency-6114');const c=document.createElement('canvas');c.width=c.height=160;const g=c.getContext('2d'),r={x:16,y:16,w:128,h:128,shape:'circle',cycle:{period:3.5,active:1.25,offset:.5}};const tags=[['damage'],['damage','periodic'],['slow'],['beneficial'],['obscure']];const pixels=()=>g.getImageData(0,0,160,160).data;const counts=tags.map(t=>{g.clearRect(0,0,160,160);drawMenuTerrain(g,{arena:{terrain:[{...r,tags:t}]},time:1});const a=pixels();let n=0;for(let i=3;i<a.length;i+=4)if(a[i]>50)n++;return n;});const capture=t=>{g.clearRect(0,0,160,160);return {n:drawMenuSpikes(g,r,t,false),a:pixels()};};const inactive=capture(.1),active=capture(1),reset=capture(2);let raised=0,retracted=true;for(let i=3;i<active.a.length;i+=4){if(active.a[i]>0&&inactive.a[i]===0)raised++;if(reset.a[i]!==inactive.a[i])retracted=false;}return {counts,raised,retracted,spikes:active.n};});assert.ok(cues.counts.every(n=>n>0)&&cues.raised>50&&cues.retracted,JSON.stringify(cues));
 await page.close();await traffic.close(collectionFixture);
 const menuFixture=await traffic.start('mobile-menu');origin=menuFixture.url;
 let game=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});game.on('pageerror',e=>errors.push(String(e)));await game.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',soundEnabled:false}));});await navigateToReadyMenu(game,origin,{artifact:dir+'/mobile-menu-readiness.png'});await game.screenshot({path:`${dir}/full-game-mobile.png`});const gameMenu=await game.locator('#arena').evaluate(el=>({...el.dataset,width:el.width,height:el.height}));
 // Separate the initial menu screenshot; keep equip, return and reload on one origin and quota.
 const armoryFixture=await traffic.start('armory-equip-return-reload');origin=armoryFixture.url;
 // Actual Armory: keyboard-accessible navigation, responsive preview, transactional equip and game return.
 await game.goto(origin+'/armory.html');await traffic.close(menuFixture);
 await game.getByRole('button',{name:'Arenas',exact:true}).click();
 await game.locator('#arenaCosmeticPreview[data-ready="true"]').waitFor();
 assert.equal(await game.locator('#armoryFighters').getAttribute('aria-pressed'),'false');
 assert.equal(await game.locator('#armory-fighter-top').isVisible(),false);
 const collections=await game.locator('#arenaCollection option').evaluateAll(es=>es.map(e=>e.value));
 assert.deepEqual(collections,['courtyard',...ARENA_SKINS.map(m=>m.id)]);
 for(const m of ARENA_SKINS){
  await game.locator('#arenaCollection').selectOption(m.id);
  await game.locator('#arenaCosmeticPreview[data-ready="true"][data-skin="'+m.id+'"]').waitFor();
  assert.equal(await game.locator('#arenaCosmeticSlots select').count(),Object.keys(m.slots).length);
  await game.screenshot({path:dir+'/armory-'+m.id+'-portrait.png',fullPage:true});
 }
 const chosen=ARENA_SKINS.at(-1),floor=chosen.slots.floor.values.at(-1);
 await game.locator('#arenaSlot-floor').selectOption(floor);
 await game.locator('#arenaPreviewLayout').selectOption('0');
 await game.setViewportSize({width:844,height:390});
 await game.screenshot({path:dir+'/armory-arena-landscape.png',fullPage:true});
 await game.setViewportSize({width:1280,height:800});
 await game.screenshot({path:dir+'/armory-arena-desktop.png',fullPage:true});
 assert.equal(await game.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await game.setViewportSize({width:390,height:844});
 await game.getByRole('button',{name:'Use arena',exact:true}).click();
 await game.waitForURL(origin+'/');
 await game.waitForFunction(async id=>{const {arenaSkinStatus}=await import('/src/browser/arena-skin.js?v=arena-skin-stage-4');const s=arenaSkinStatus();return s.ready&&s.selection.skin===id;},chosen.id,{timeout:30000});
 const saved=await game.evaluate(()=>JSON.parse(localStorage.getItem('ab-arena-skin-v2')));
 assert.equal(saved.skin,chosen.id);assert.equal(saved.floor,floor);
 await game.goto(origin+'/armory.html#arenas');
 await game.locator('#arenaCosmeticPreview[data-ready="true"][data-skin="'+chosen.id+'"]').waitFor();
 assert.equal(await game.locator('#arenaSlot-floor').inputValue(),floor);
 await game.locator('#arenaCollection').selectOption('courtyard');
 await game.locator('#arenaCosmeticPreview[data-ready="true"][data-skin="courtyard"]').waitFor();
 assert.equal(await game.evaluate(()=>JSON.parse(localStorage.getItem('ab-arena-skin-v2')).skin),chosen.id);
 await game.getByRole('button',{name:'Fighters',exact:true}).click();
 assert.equal(await game.locator('#armoryArenaPanel').isVisible(),false);
 assert.equal(await game.locator('#armory-fighter-top').isVisible(),true);
 console.log('Armory arena QA PASS: catalog, previews, saved equipment, no save on browse, return to game, responsive layout');
 // Real menu-to-queue transition is a separate scenario from asset/Armory review.
 // Preserve the actually equipped arena, but start a fresh local server and browser
 // context so the asset-heavy preceding scenario cannot consume this client's quota.
 await game.close();await traffic.close(armoryFixture);
 const queueFixture=await traffic.start('queue-host-intro',{service:createQuickPlay({drawHost:()=>0,openingMs:MATCH_INTRO_MS})});
 const queueOrigin=queueFixture.url;
 game=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 game.on('pageerror',e=>errors.push(String(e)));
 await game.addInitScript(({equipped})=>{
  localStorage.setItem('ab-beta-statistics-notice-v1','yes');
  localStorage.setItem('autobattler-share-playtest-v2','no');
  localStorage.setItem('autobattler-share-performance-v1','no');
  localStorage.setItem('ab-share-draft-stats-v1','no');
  localStorage.setItem('ab-tutorial-invited-v1','yes');
  if(!localStorage.getItem('ab-performance-v1'))localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',soundEnabled:false}));
  if(!localStorage.getItem('ab-arena-skin-v2'))localStorage.setItem('ab-arena-skin-v2',JSON.stringify(equipped));
 },{equipped:saved});
 await navigateToReadyMenu(game,queueOrigin+'/',{artifact:dir+'/menu-return-readiness-failure.png'});
 await game.evaluate(()=>{window.queueCanvas=document.querySelector('#arena');window.queueTick=Number(window.queueCanvas.dataset.renderedTick||0);});
 const arenaBounds=()=>game.locator('#arena').evaluate(el=>{const visible=JSON.parse(el.dataset.openingVisibleRect||'null');if(document.querySelector('#layout').dataset.phase==='intro'&&visible){const [x,y,width,height]=visible;return {x,y,width,height};}const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};});
 const assertSameArena=async(before,label)=>{const after=await arenaBounds();assert.ok(before&&after,label+' missing arena');for(const k of ['x','y','width','height'])assert.ok(Math.abs(before[k]-after[k])<=1,label+' '+k+': '+before[k]+' -> '+after[k]);};
 const portraitMenuBounds=await arenaBounds();
 await game.evaluate(()=>{window.queueRevealTargets=[];document.addEventListener('animationstart',e=>{if(e.animationName==='queue-controls-enter')window.queueRevealTargets.push(e.target.id);});});
 const controlStyle=selector=>game.locator(selector).evaluate(b=>{const s=getComputedStyle(b),t=getComputedStyle(b.querySelector('strong'));return {background:s.backgroundImage,color:s.color,border:s.borderTopColor,radius:s.borderTopLeftRadius,shadow:s.boxShadow,font:t.fontFamily,weight:t.fontWeight};});
 const normalMenuStyle=await controlStyle('#choices [data-art=quick]');
 assert.deepEqual(await controlStyle('#choices [data-art=solo]'),normalMenuStyle,'idle Solo has the same treatment as Quick Play');
 await game.locator('#choices [data-art=solo]').hover();await game.mouse.down();
 const confirmedStyle=await controlStyle('#choices [data-art=solo]');assert.notEqual(confirmedStyle.background,normalMenuStyle.background,'pressed Solo shows gold');
 await game.mouse.move(0,0);await game.mouse.up();
 await game.locator('#choices [data-art=quick]').click();
 await game.locator('#queueChassis button:enabled').first().waitFor({timeout:30000});
 assert.equal(await game.evaluate(()=>window.queueCanvas===document.querySelector('#menuArena>#arena')),true);
 await assertSameArena(portraitMenuBounds,'portrait menu -> queue');
 await game.waitForFunction(()=>window.queueRevealTargets.includes('choices')&&window.queueRevealTargets.includes('phaseInfo'));
 assert.deepEqual(await game.evaluate(()=>[...new Set(window.queueRevealTargets)].sort()),['choices','phaseInfo']);
 assert.equal(await game.locator('#arena').evaluate(el=>getComputedStyle(el).animationName),'none');
 assert.deepEqual(await controlStyle('#queueLeave'),normalMenuStyle,'queue secondary control shares menu material and font');
 assert.deepEqual(await controlStyle('#queueReady'),normalMenuStyle,'unconfirmed Ready is neutral');
 assert.equal((await controlStyle('#queueChassis [aria-pressed=true]')).background,confirmedStyle.background,'selected chassis uses confirmation gold');
 await game.waitForFunction(()=>Number(document.querySelector('#arena').dataset.renderedTick)>window.queueTick);
 assert.equal(await game.locator('#queueChassis button').count(),3);await game.locator('#queueChassis [data-art=rogue]').click();await game.locator('#queueChassis button:enabled').first().waitFor();
 assert.equal(await game.locator('#queueChassis [aria-pressed=true]').getAttribute('data-art'),'rogue');assert.match(await game.locator('#queueChassisStats').textContent(),/HP 95 · Damage 18/);
 assert.notEqual((await controlStyle('#queueChassis [data-art=bruiser]')).background,confirmedStyle.background,'previous selection loses gold');
 await game.waitForFunction(()=>['bruiser','rogue','ranged'].every(type=>{const b=document.querySelector('#queueChassis [data-art='+type+']');return getComputedStyle(b,'::before').backgroundImage.startsWith('url("data:image/png;base64,');}));
 await assertSameArena(portraitMenuBounds,'portrait chassis selection');
 await game.screenshot({path:dir+'/queue-portrait.png'});
 for(const [label,width,height] of [['landscape',844,390],['desktop',1280,800],['compact portrait',360,640]]){
  await game.setViewportSize({width,height});await game.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const queued=await arenaBounds();await game.locator('#queueLeave').click();await game.locator('#layout[data-phase=mode]').waitFor();await assertSameArena(queued,label+' queue -> menu');
  await game.locator('#choices [data-art=quick]').click();await game.locator('#queueChassis button:enabled').first().waitFor();await assertSameArena(queued,label+' menu -> queue');
  await game.screenshot({path:dir+'/queue-'+label.replaceAll(' ','-')+'.png'});
 }
 await game.setViewportSize({width:390,height:844});await game.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await game.locator('#queueLeave').click();
 await game.locator('#layout[data-phase=mode]').waitFor();assert.equal(await game.evaluate(()=>window.queueCanvas===document.querySelector('#menuArena>#arena')),true);await assertSameArena(portraitMenuBounds,'portrait queue -> menu');
 await game.emulateMedia({reducedMotion:'reduce'});await game.locator('#choices [data-art=quick]').click();await game.locator('#queueChassis button:enabled').first().waitFor();assert.equal(await game.locator('#queueChassis [aria-pressed=true]').getAttribute('data-art'),'rogue');
 assert.equal(await game.locator('#choices').evaluate(el=>getComputedStyle(el).animationName),'none');await game.emulateMedia({reducedMotion:'no-preference'});
 await game.reload();
 // Recover the actual queued seat and check the server-selected host banner.
 await game.locator('#queueChassis button:enabled').first().waitFor({timeout:30000});assert.equal(await game.locator('#queueChassis [aria-pressed=true]').getAttribute('data-art'),'rogue');
 await game.emulateMedia({reducedMotion:'reduce'});
 const introStart=await arenaBounds();await game.locator('#queueReady').click();
 await game.locator('#arenaHostBanner').waitFor({state:'visible',timeout:30000});
 assert.equal(await game.locator('#arenaHostName').isVisible(),false);
 const bannerBounds=await game.locator('#arenaHostBanner').boundingBox(),openingBounds=await arenaBounds();assert.ok(Math.abs(bannerBounds.y+bannerBounds.height/2-openingBounds.y-openingBounds.height/2)<2,'host banner centered');
 assert.match(await game.locator('#arenaHostPlayer').textContent(),/^Hosted by /);
 assert.equal(await game.locator('#arena').getAttribute('data-opening-motion'),'full','OS preference must not override enabled in-game intro motion');
 await assertSameArena(introStart,'queue -> establishing shot');
 assert.equal(await game.locator('#layout').getAttribute('data-phase'),'intro');
 assert.equal(await game.locator('#choices .draft-card').count(),0);
 assert.equal(await game.locator('#arenaSurface #arenaHostBanner').count(),1);
 await game.screenshot({path:dir+'/arena-host-banner.png'});
 await game.waitForFunction(async id=>{const {arenaSkinStatus}=await import('/src/browser/arena-skin.js?v=arena-skin-stage-4');return arenaSkinStatus().selection.skin===id&&arenaSkinStatus().ready;},chosen.id,{timeout:30000});
 assert.deepEqual(await game.evaluate(()=>JSON.parse(localStorage.getItem('ab-arena-skin-v2'))),saved);
 await game.locator('#arenaHostBanner').waitFor({state:'hidden',timeout:10000});
 const shots=[];for(let index=0;index<4;index++){const seat=(index+1)%4;await game.waitForFunction(({seat,index,threshold})=>{const c=document.querySelector('#arena');return Number(c.dataset.openingSeat)===seat&&Number(c.dataset.openingProgress)>=threshold&&Number(c.dataset.openingSummoned)===index+1&&JSON.parse(c.dataset.openingEmote||'null')?.[0]===seat*100;},{seat,index,threshold:INTRO_BANNER_MS+index*INTRO_ACTOR_MS+INTRO_SWEEP_MS+INTRO_SUMMON_MS},{timeout:5000});assert.equal(await game.locator('#choices .draft-card').count(),0);const camera=JSON.parse(await game.locator('#arena').getAttribute('data-opening-camera'));shots.push({camera,bounds:await arenaBounds(),emote:JSON.parse(await game.locator('#arena').getAttribute('data-opening-emote'))});await game.screenshot({path:dir+'/intro-seat-'+seat+'.png'});}
 assert.equal(shots[3].emote[0],0,'local fighter is last');assert.ok(shots[3].bounds.height>introStart.height,'portrait viewport expands toward the draft board');assert.ok(shots.some((s,i)=>i>0&&Math.abs(s.camera[0]-shots[i-1].camera[0])+Math.abs(s.camera[1]-shots[i-1].camera[1])>20),'actual camera changes between fighters');await game.emulateMedia({reducedMotion:'no-preference'});
 await game.waitForFunction(deadline=>Number(document.querySelector('#arena').dataset.openingProgress)>=deadline,MATCH_INTRO_MS-500,{timeout:5000});
 await game.evaluate(()=>{window.draftArrival=[];const original=Element.prototype.animate;Element.prototype.animate=function(frames,options){const animation=original.call(this,frames,options);queueMicrotask(()=>{if(animation.id?.startsWith('draft-'))window.draftArrival.push({id:animation.id,target:this.id||this.className,delay:options.delay,duration:options.duration});});return animation;};});
 const settled=await arenaBounds(),settledCamera=JSON.parse(await game.locator('#arena').getAttribute('data-opening-camera')),spawnPositions=JSON.parse(await game.locator('#arena').getAttribute('data-opening-positions'));
 await game.locator('#layout[data-phase="draft"]').waitFor({timeout:10000});
 assert.ok(await game.locator('#choices .draft-card').count()>0);
 const arrival=await game.evaluate(()=>window.draftArrival);const deals=arrival.filter(a=>a.id==='draft-card-arrival');assert.equal(deals.length,await game.locator('#choices .draft-card').count());assert.ok(deals.every((a,i)=>a.delay===70+Math.min(i,5)*42&&a.duration===300));assert.ok(arrival.some(a=>a.target==='advance'));assert.ok(arrival.every(a=>!['arena','arenaStage','arenaSurface','decision'].includes(a.target)));
 await assertSameArena(settled,'intro -> actual draft board');const finalCamera=JSON.parse(await game.locator('#arena').getAttribute('data-preparation-camera'));assert.ok(finalCamera.every((n,i)=>Math.abs(n-settledCamera[i])<2),'same final camera within backing pixel rounding');
 const board=await game.locator('#decision').evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x+e.clientLeft,y:r.y+e.clientTop,width:e.clientWidth,height:e.clientHeight};});await assertSameArena(board,'canvas exactly fills draft board');await game.screenshot({path:dir+'/intro-draft-handoff.png'});
 assert.deepEqual(JSON.parse(await game.locator('#arena').getAttribute('data-preparation-positions')),spawnPositions,'initial preparation uses the revealed spawn formation');
 await game.locator('#skipDraft').click();assert.equal(await game.evaluate(()=>window.draftArrival.length),arrival.length,'selecting a draft option does not replay the reveal');await game.locator('#advance').click();await game.locator('#layout[data-phase=fight]').waitFor({timeout:30000});
 const actualSpawn=JSON.parse(await game.locator('#arena').getAttribute('data-combat-spawn'));assert.deepEqual(actualSpawn.find(u=>u[0]===0),spawnPositions.find(u=>u[0]===0),'local fighter starts at the introduced coordinate');
 console.log('Arena hosting browser QA PASS: actual join, host snapshot, reconnect banner, equipped arena preserved');
const trafficReport=traffic.verify();assert.equal(errors.length,0,errors.join('\n'));await writeFile(`${dir}/report.json`,JSON.stringify({cases,verified,budgets,environment,engineParity:true,shared,cues,gameMenu,errors,traffic:trafficReport},null,2));console.log('Shared arena browser QA PASS:',cases.length,'cases;',verified.length,'byte-verified HTTP assets');
}finally{await browser?.close();await traffic.closeAll();}
