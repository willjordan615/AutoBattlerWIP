import test from 'node:test';
import assert from 'node:assert/strict';
import {roundCountdownText,paintRoundCountdown,paintOnlineClock} from '../src/browser/match-hud.js';
import {readFileSync} from 'node:fs';

import {stylesheet} from './stylesheet-helper.js';
const interfacePolishCSS=await stylesheet('interface-polish.css');
test('locked rounds show the shared 3-2-1 clock, then switch to entrance without restarting',()=>{
 const preparing={phase:'preparing',deadline:4000};
 assert.equal(roundCountdownText(preparing,'draft',1000),'3');
 assert.equal(roundCountdownText(preparing,'draft',2000),'2');
 const combat={phase:'combat',startedAt:4000};
 assert.equal(roundCountdownText(combat,'fight',2500),'2');
 assert.equal(roundCountdownText(combat,'fight',3000),'1');
 assert.equal(roundCountdownText(combat,'fight',4000),'');
 assert.equal(roundCountdownText(combat,'fight',3999,1),'');
});
test('late preparation waits, reconnect uses the same deadline, and unrelated views clear the overlay',()=>{
 const preparing={phase:'preparing',deadline:4000};
 const element={hidden:true,textContent:'',dataset:{}};
 paintRoundCountdown(element,preparing,'draft',3800);assert.equal(element.textContent,'1');
 paintRoundCountdown(element,preparing,'draft',4250);assert.equal(element.textContent,'Preparing combat…');assert.equal(element.dataset.waiting,'true');
 paintRoundCountdown(element,{phase:'combat',startedAt:5750},'fight',4250);assert.equal(element.textContent,'2');assert.equal(element.dataset.waiting,'false');
 paintRoundCountdown(element,{phase:'combat',startedAt:5750},'fight',5750);assert.equal(element.hidden,true);
 for(const view of ['queue','mode','results','over'])assert.equal(roundCountdownText(preparing,view,1000),'');
 assert.equal(roundCountdownText({phase:'draft',deadline:5000},'draft',1000),'');
 assert.equal(roundCountdownText({phase:'combat',startedAt:null},'fight',1000),'');
 paintRoundCountdown(element,preparing,'draft',2000);
 paintOnlineClock({$:id=>id==='roundCountdown'?element:null,online:null,onlineState:null,view:'mode'});
 assert.equal(element.hidden,true);assert.equal(element.textContent,'');
});
test('countdown is mounted on the persistent field, noninteractive, and agent contract includes preparing',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const html=read('index.html'),css=interfacePolishCSS,api=JSON.parse(read('agents/openapi.json'));
 assert.match(html,/<div id="arenaSurface">[\s\S]*?<canvas id="arena"[^>]*><\/canvas><output id="roundCountdown"[^>]*hidden><\/output>/);
 assert.match(css,/#roundCountdown\{[^}]*position:absolute[^}]*pointer-events:none[^}]*#eee9d9[^}]*system-ui[^}]*#171d1e/);
 assert.ok(css.includes('#roundCountdown[hidden]{display:none!important}'));
 assert.ok(css.includes(':not(#arena,#arenaHostBanner,#roundCountdown)'));
 assert.ok(Object.values(api.components.schemas).some(s=>s.properties?.phase?.enum?.includes('preparing')));
});
