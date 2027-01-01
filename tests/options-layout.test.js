import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stylesheet} from './stylesheet-helper.js';
const styleCSS=await stylesheet('style.css');
test('all existing settings reside in Options and resume remains a launch action',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const panel=html.match(/<section id="settingsPanel"[^>]*>([\s\S]*?)<\/section>/)[1];
 for(const id of ['graphicsPreset','reducedMotion','keepAwake','accountPanel','createAccount','displayNameInput','saveDisplayName','signInAccount','signOutAccount','deleteAccount','musicEnabled','musicVolume','soloHistoryConsent','quickHistoryConsent','playtestConsent','discardSolo']){assert.ok(panel.includes('id="'+id+'"'),id);assert.equal(html.split('id="'+id+'"').length,2,id);}
 assert.ok(!panel.includes('id="resumeSolo"'));assert.match(html,/<div id="soloResume"><button id="resumeSolo"/);
 const css=styleCSS;assert.ok(!css.includes('.layout[data-phase=mode] #playtestOptIn'));assert.ok(!css.includes('.layout[data-phase=mode] #historyPanel'));
});

test('Options keeps all seven native sections and only the tutorial shortcut inside the scrolling list',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const panel=html.split('<section id="settingsPanel"')[1].split('</section>')[0];
 assert.equal(panel.match(/<details[^>]*class="option-group"><summary>/g).length,7);
 assert.match(panel,/<button id="replayTutorial"[^>]*type="button"/);
 assert.doesNotMatch(panel,/<a href="\.\/armory\.html"/);
 assert.match(readFileSync(new URL('../src/game/match-screen.js',import.meta.url),'utf8'),/armory=button\('Armory',.*?game\.openArmory\(\)\)/);
 assert.ok(!panel.includes('id="restart"'));
 const css=await stylesheet('interface-polish.css');
 assert.match(css,/\.options-links\{[^}]*grid-template-columns:1fr;/);
 assert.match(css,/#layout\[data-phase=options\] #settingsPanel\{[^}]*overflow:auto/);
 assert.match(css,/#layout\[data-phase=options\] #restart\{[^}]*flex:none/);
 for(const control of ['#guestName::before','#fullscreenToggle{','#gameHud::before']){
  assert.ok(css.split('\n').some(line=>line.includes('[data-phase=options]')&&line.includes(control)),control);
 }
 assert.match(css,/#fullscreenToggle\[aria-pressed=true\]::before/);
});
