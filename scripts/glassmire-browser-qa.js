import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {createApp} from '../server/index.js';
import {ARENAS} from '../src/simulation.js';
const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;const dir='qa-artifacts/glassmire';await mkdir(dir,{recursive:true});let browser;
const combos=[{floor:'limestone',wall:'glasshouse',light:'ivy-sconce',cloth:'jade-banner',plant:'white-lily-urn',specimen:'orchid-cloche',obstacle:'stone'},{floor:'moonstone',wall:'moonvine',light:'globe-lantern',cloth:'hanging-wisteria',plant:'violet-planter',specimen:'orchid-cloche',obstacle:'stone'},{floor:'warmstone',wall:'glasshouse',light:'ivy-sconce',cloth:'jade-banner',plant:'lily-planter',specimen:'greenhouse-cloche',obstacle:'lotus'}];
try{
 browser=await chromium.launch({headless:true});const errors=[],cases=[];const page=await browser.newPage({viewport:{width:1000,height:1040}});page.on('pageerror',e=>errors.push(String(e)));await page.goto(origin+'/glassmire-review.html');await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:30000});
 for(let layout=0;layout<ARENAS.length;layout++)for(const quality of ['balanced','high','saver']){
  const m=await page.evaluate(p=>window.glassmireQA.configure(p),{layout,quality,skin:{skin:'glassmire',...combos[layout]},ticks:32});
  assert.deepEqual(m.obstacles,ARENAS[layout].obstacles);assert.equal(m.terrain,5);assert.equal(m.skin.loaded,20);assert.ok(m.armoryReady&&m.skin.ready&&m.rendered>0&&m.spikes>0,JSON.stringify(m));
  if(quality==='balanced')await page.locator('canvas').screenshot({path:`${dir}/layout-${layout}-active.png`});
  await page.evaluate(()=>glassmireQA.step(110));const end=await page.evaluate(()=>glassmireQA.render(12));assert.ok(end.rendered>0&&end.activeAttackFrames>0,JSON.stringify(end));if(quality==='saver')assert.equal(end.maxParticles,0);else assert.ok(end.maxParticles>0);if(quality==='balanced')await page.locator('canvas').screenshot({path:`${dir}/layout-${layout}-combat.png`});cases.push({...end,quality});console.log('layout/preset',layout,quality,'rendered',end.rendered,'attack frames',end.activeAttackFrames,'max particles',end.maxParticles);
 }
 const a=await page.evaluate(()=>glassmireQA.configure({layout:1,quality:'balanced',skin:{skin:'glassmire'},ticks:120}));const b=await page.evaluate(()=>glassmireQA.configure({layout:1,quality:'balanced',skin:{skin:'courtyard'},ticks:120}));assert.deepEqual(a.unitStates,b.unitStates,'skin must not change battle state');
 await page.evaluate(()=>glassmireQA.configure({layout:1,quality:'balanced',skin:{skin:'glassmire'},ticks:120}));await page.setViewportSize({width:390,height:844});await page.locator('canvas').screenshot({path:`${dir}/mobile-twin-pillars.png`});

// Shared presentation validation: exercise a data-only alternate manifest, actual tile/parts drawing,
// and visible time-varying environmental pixels independent of simulation.
const shared=await page.evaluate(async()=>{
 const {createArenaSkinSystem}=await import('/src/browser/arena-skin.js?v=arena-skin-stage-2');
 const {ARENA_SKINS}=await import('/src/browser/arena-skin-catalog.js?v=arena-skin-stage-2');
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

 const manifest=JSON.parse(await readFile('assets/art/glassmire/manifest.json','utf8'));const verified=[];for(const item of manifest.assets){const response=await page.request.get(origin+'/'+item.file);assert.equal(response.status(),200);assert.equal(response.headers()['content-type'],'image/webp');assert.equal(createHash('sha256').update(await response.body()).digest('hex'),item.sha256);verified.push(item.id);}
 // Existing semantic raster and inactive/active/retracted spike transitions.
 const cues=await page.evaluate(async()=>{const {drawMenuTerrain}=await import('/src/browser/menu-terrain.js?v=2026-12-10-terrain-readability-5926');const {drawMenuSpikes}=await import('/src/browser/menu-spike-art.js?v=2026-12-10-terrain-readability-5926');const c=document.createElement('canvas');c.width=c.height=160;const g=c.getContext('2d'),r={x:16,y:16,w:128,h:128,shape:'circle',cycle:{period:3.5,active:1.25,offset:.5}};const tags=[['damage'],['damage','periodic'],['slow'],['beneficial'],['obscure']];const pixels=()=>g.getImageData(0,0,160,160).data;const counts=tags.map(t=>{g.clearRect(0,0,160,160);drawMenuTerrain(g,{arena:{terrain:[{...r,tags:t}]},time:1});const a=pixels();let n=0;for(let i=3;i<a.length;i+=4)if(a[i]>50)n++;return n;});const capture=t=>{g.clearRect(0,0,160,160);return {n:drawMenuSpikes(g,r,t,false),a:pixels()};};const inactive=capture(.1),active=capture(1),reset=capture(2);let raised=0,retracted=true;for(let i=3;i<active.a.length;i+=4){if(active.a[i]>0&&inactive.a[i]===0)raised++;if(reset.a[i]!==inactive.a[i])retracted=false;}return {counts,raised,retracted,spikes:active.n};});assert.ok(cues.counts.every(n=>n>0)&&cues.raised>50&&cues.retracted,JSON.stringify(cues));
 const game=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});game.on('pageerror',e=>errors.push(String(e)));await game.addInitScript(()=>{localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',soundEnabled:false}));});await game.goto(origin);await game.waitForFunction(()=>document.querySelector('#arena')?.dataset.renderedTick&&document.querySelector('[data-glassmire]'),{},{timeout:30000});await game.screenshot({path:`${dir}/full-game-mobile.png`});const gameMenu=await game.locator('#arena').evaluate(el=>({...el.dataset,width:el.width,height:el.height}));assert.equal(errors.length,0,errors.join('\n'));await writeFile(`${dir}/report.json`,JSON.stringify({cases,verified,engineParity:true,shared,cues,gameMenu,errors},null,2));console.log('Glassmire browser QA PASS:',cases.length,'cases;',verified.length,'byte-verified HTTP assets');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
