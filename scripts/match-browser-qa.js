// Real-browser responsive match checks; development-only Playwright.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../server/index.js';
import {createMatch,assign,catalog} from '../src/headless.js';
import {makeChassis} from '../src/simulation.js';
import {attachRandom,makeCheckpoint} from '../src/solo-storage.js';
const short=[['700x220',700,220],['720x240',720,240],['760x280',760,280],['844x320',844,320],['844x390',844,390]];
const layouts=[...short,['small-portrait',360,640],['portrait',390,844],['desktop',1366,768]];
const types=['bruiser','rogue','ranged','bruiser'];
function checkpoint(){
 const m=attachRandom(createMatch(types,12345));
 m.players.forEach((p,i)=>{p.name=['LongPlayerName01#1234','LongPlayerName02#2345','LongPlayerName03#3456','LongPlayerName04#4567'][i];});
 m.players[0].squad=['bruiser','rogue','ranged'].map(makeChassis);
 const utilities=catalog.filter(c=>c.kind==='utility'),attacks=catalog.filter(c=>c.kind==='attack');
 const u=m.players[0].squad[0];
 for(const card of utilities.slice(0,2)){u.passives.push(card.key);u.mods[card.key]=1;u.modules.push({kind:card.kind,name:card.name,passiveSlot:u.passives.length});}
 const offers=[utilities[2],...attacks.slice(0,3),...catalog.filter(c=>c.kind==='target').slice(0,2)].map((c,i)=>({...c,uid:'1-'+i}));
 m.draft={pool:offers.map(c=>({...c})),originalPool:offers.map(c=>({...c})),order:[1,0,2,3],turn:0,picks:[]};
 assign(m,1,offers[1].uid,0);
 return {save:makeCheckpoint(m,types,[]),utility:offers[0].key};
}
const server=createApp();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true});
 await mkdir('qa-artifacts',{recursive:true});
 for(const theme of ['standees','classic']){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const fixture=checkpoint();
  await page.addInitScript(({save,theme})=>{
   localStorage.setItem('ab-solo-checkpoint-v1',save);
   localStorage.setItem('ab-performance-v1',JSON.stringify({theme,reducedMotion:true,soundEnabled:false,musicEnabled:false}));
  },{save:fixture.save,theme});
  await page.goto('http://127.0.0.1:'+server.address().port);
  const phase=key=>page.waitForFunction(key=>document.querySelector('#layout').dataset.phase===key,key);
  const resize=async(w,h)=>{await page.setViewportSize({width:w,height:h});await page.waitForTimeout(100);await page.evaluate(()=>window.scrollTo(0,0));};
  const bounds=async(selector,name)=>{const loc=page.locator(selector);assert.ok(await loc.count()>0,name+' missing '+selector);for(const el of await loc.all()){const b=await el.boundingBox(),v=page.viewportSize();assert.ok(b&&b.width>0&&b.height>0&&b.x>=-1&&b.y>=-1&&b.x+b.width<=v.width+1&&b.y+b.height<=v.height+1,name+' '+selector+' outside viewport '+JSON.stringify(b));}};
  const noOverflow=async(name)=>assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),name+' page overflow');
  const screenshot=async(name)=>page.screenshot({path:'qa-artifacts/'+theme+'-'+name+'.png'});
  await phase('mode');
  assert.equal(await page.locator('#fullscreenOnStart').isChecked(),false);
  if(theme==='standees'){
   for(const [name,w,h] of layouts){await resize(w,h);await bounds('#choices .mode-choice',name+' menu');if(w>h&&h<=420){await bounds('#resumeSolo',name+' resume');await screenshot('menu-'+name);}}
   await resize(844,390);await page.locator('#choices .mode-choice').first().click();await phase('start');
   for(const [name,w,h] of layouts){await resize(w,h);await bounds('#choices .chassis-choice',name+' chassis');await bounds('#restart',name+' chassis');if(w>h&&h<=420)await screenshot('chassis-'+name);}
   await page.locator('#restart').click();await phase('mode');
   await page.locator('#fullscreenToggle').click();await page.waitForFunction(()=>!!document.fullscreenElement);
   assert.equal(await page.locator('#fullscreenToggle').getAttribute('aria-pressed'),'true');
   await page.locator('#fullscreenToggle').click();await page.waitForFunction(()=>!document.fullscreenElement);
   await page.locator('#choices .mode-choice').last().click();await phase('options');
   await page.locator('#fullscreenOnStart').evaluate(el=>el.closest('details').open=true);
   await page.locator('#fullscreenOnStart').check();
   assert.equal(await page.evaluate(()=>localStorage.getItem('ab-fullscreen-on-start-v1')),'yes');
   await page.reload();await phase('mode');assert.equal(await page.locator('#fullscreenOnStart').isChecked(),true);
   // Browser start gesture should request fullscreen; leaving it restores the UI.
   await page.locator('#resumeSolo').click();await phase('draft');
   await page.waitForFunction(()=>!!document.fullscreenElement);
   await page.locator('#fullscreenToggle').click();await page.waitForFunction(()=>!document.fullscreenElement);
  }else{await page.locator('#resumeSolo').click();await phase('draft');}
  await page.locator('#choices .draft-card[data-art="'+fixture.utility+'"]').click();
  assert.equal(await page.locator('#squad>.fighter').count(),3);
  assert.equal(await page.locator('#slot option').count(),3);
  assert.equal(await page.locator('#passiveSlot').isEnabled(),true);
  for(const [name,w,h] of layouts){
   await resize(w,h);assert.equal(await page.locator('#arena').isVisible(),false);
   assert.equal(await page.locator('#choices .draft-card').count(),6);
   for(const selector of ['#choices .draft-card','#advance','#skipDraft','#squad .draft-squad-more','#draftSelection .draft-more','#slot','#passiveSlot'])await bounds(selector,name+' selected utility draft');
   if(w>h&&h<=420){const a=await page.locator('#slot').boundingBox(),b=await page.locator('#passiveSlot').boundingBox();assert.ok(Math.abs(a.y-b.y)<=2,name+' selectors side by side');await noOverflow(name+' draft');}
   await screenshot('draft-'+name);
  }
  await resize(844,390);await page.locator('#draftSelection .draft-more').click();assert.ok(await page.locator('#draftInfoDialog').isVisible());await page.locator('#draftInfoDialog button').click();
  await page.locator('#passiveSlot').selectOption('1');await page.locator('#advance').click();await phase('fight');
  await page.locator('#speed').selectOption('0.5');
  await page.waitForFunction(theme=>document.querySelector('#arena').dataset.wall===(theme==='standees'?'true':'false'),theme);
  const backing=await page.locator('#arena').evaluate(el=>[el.width,el.height]);
  for(const [name,w,h] of [...short,['desktop',1366,768],['large-desktop',1920,1080],['portrait',390,844],['rotated-back',844,390]]){
   await resize(w,h);await phase('fight');
   const arena=await page.locator('#arena').boundingBox(),standings=await page.locator('.standings-panel').boundingBox();
   const ratio=theme==='standees'?720/632:720/520;
   assert.ok(Math.abs(arena.width/arena.height-ratio)<0.03,name+' arena ratio');
   assert.deepEqual(await page.locator('#arena').evaluate(el=>[el.width,el.height]),backing,name+' backing-store stability');
   assert.equal(await page.locator('#choices').isVisible(),false);
   await bounds('#arena',name+' arena');
   if(w>h){
    assert.ok(arena.x+arena.width<=standings.x+1,name+' arena left of standings');
    for(const selector of ['#standings .stand','#squad>.fighter','#fighterInfo>summary','#gameHud','#speed'])await bounds(selector,name+' combat');
    await noOverflow(name+' combat');
    if(h<=420){assert.ok(arena.height>=h-10,name+' full-height arena');assert.ok(await page.locator('#layout>#gameHud').count(),name+' sidebar HUD');}
   }else{assert.ok(standings.y+standings.height<=arena.y+1,name+' portrait standings above arena');assert.equal(await page.locator('#decision').isVisible(),false);}
   await screenshot('combat-'+name);
  }
  await page.locator('#fighterInfo>summary').click();assert.ok(await page.locator('#inspector').isVisible());await screenshot('inspection');await page.locator('#fighterInfo>summary').click();
  await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='results',{},{timeout:60000});
  for(const [name,w,h] of layouts){await resize(w,h);await bounds('#advance',name+' results next draft');assert.equal(await page.locator('#resultDetails').evaluate(el=>el.open),false);await screenshot('results-'+name);}
  await page.locator('#resultDetails summary').click();assert.ok(await page.locator('#roundSummary').isVisible());await page.locator('#resultDetails summary').click();
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Short-landscape, fullscreen, populated squad, utility slot, both themes, and portrait/desktop checks passed');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
