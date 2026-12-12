import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApp} from '../server/index.js';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {makeChassis} from '../src/simulation.js';
import {SERIES_SLOT_MS} from '../src/champions-match.js';
let t=Date.now(),h=openHistory(':memory:',{now:()=>t});
const guests=createGuests({key:'champions-qa-only-key-not-for-production-123456789'});
const profiles=Array.from({length:4},()=>guests.issue());
for(const [i,p] of profiles.entries()){
 h.accounts.ensureDevice(p.profile);
 const c=makeChassis(['rogue','bruiser','ranged','rogue'][i]);
 const m={phase:'finished',players:[{hp:1,squad:[c]},{hp:0},{hp:0},{hp:0}],history:[{round:1,ranking:[0,1,2,3],remaining:[1,0,0,0],combatReport:[]}]};
 h.champions.record(p.profile.id,'m'+i,m,0);h.championsDay.activity(p.profile.id);h.championsDay.nominate(p.profile.id,h.champions.read(p.profile.id).entries[0].id);
}
const start=t+1000,event=h.championsDay.prepare('2026-12-12',start,1);assert.equal(h.championsDay.batch(event.id).published,true);t=start+3000;
const server=createApp({history:h,guests});await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const origin='http://127.0.0.1:'+server.address().port;
 const raw=profiles[0].cookie.split(';')[0],at=raw.indexOf('=');
 await page.context().addCookies([{name:raw.slice(0,at),value:raw.slice(at+1),url:origin}]);
 await page.addInitScript(()=>{localStorage.setItem('ab-beta-statistics-notice-v1','yes');localStorage.setItem('autobattler-share-playtest-v2','no');localStorage.setItem('autobattler-share-performance-v1','no');localStorage.setItem('ab-share-draft-stats-v1','no');localStorage.setItem('ab-tutorial-invited-v1','yes');localStorage.setItem('ab-performance-v1',JSON.stringify({preset:'balanced',reducedMotion:true,livingMenu:true}));});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);
 await page.waitForFunction(()=>document.querySelector('#arena')?.dataset.champions==='true'&&Number(document.querySelector('#arena').dataset.tick)>0,null,{timeout:30000});
 const strip=page.locator('.champions-menu-strip');assert.match(await strip.innerText(),/Your squad/);
 await strip.getByRole('button',{name:'Next arena'}).click();
 await page.waitForFunction(()=>!document.querySelector('.champions-menu-strip strong').textContent.includes('Your squad'));
 await strip.getByRole('button',{name:'Follow my team'}).click();
 await page.waitForFunction(()=>document.querySelector('.champions-menu-strip strong').textContent.includes('Your squad'));
 await strip.locator('summary').click();
 assert.match(await strip.locator('.champions-live-standings').innerText(),/0\/0 wins/);
 await strip.locator('summary').click();
 t=start+SERIES_SLOT_MS+1000;
 await page.waitForFunction(()=>document.querySelector('.champions-live-standings')?.textContent.includes('/1 wins'),null,{timeout:15000});
 await page.locator('#choices [data-art=solo]').click();await page.waitForFunction(()=>document.querySelector('#layout').dataset.phase==='start');
 assert.equal(await strip.isVisible(),false);
 await page.locator('#restart').click();await page.waitForFunction(()=>document.querySelector('#arena').dataset.champions==='true',null,{timeout:20000});
 t=event.ends;
 await page.waitForFunction(()=>document.querySelector('#arena').dataset.champions==='false',null,{timeout:20000});
 assert.equal(await strip.isVisible(),false);assert.deepEqual(errors,[]);
 console.log('Champions Day actual browser replay, lane switch, owner follow, standings, Solo and courtyard fallback passed');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
