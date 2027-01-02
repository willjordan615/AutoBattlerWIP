import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {stylesheet} from './stylesheet-helper.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const css=read('styles/interface-polish/large-experience.css');
const viewport=read('viewport.css');
test('roomy audit is scoped to large viewports and loads after B6',()=>{
 const manifest=read('interface-polish.css');
 assert.ok(manifest.indexOf('large-experience.css')>manifest.indexOf('large-menus.css'));
 assert.ok(Buffer.byteLength(css)<10000);
 for(const query of css.matchAll(/@media([^\{]+)\{/g)){
  assert.match(query[1],/min-width:(700|760|1101)px/);
  assert.match(query[1],/min-height:(600|700)px|min-width:1101px/);
 }
 assert.ok(read('index.html').includes('interface-polish.css?v=extraction-broadcast-637'));
 assert.ok(read('expedition.html').includes('viewport.css?v=b78-634'));
});
test('roomy combat does not let an expanded inspector take the playback lane',()=>{
 assert.match(css,/\[data-event-tray=open\] #fighterInfo\[open\]\{\s*grid-area:inspector;min-height:0;overflow:auto/);
 assert.doesNotMatch(css,/\[data-combat-tray=closed\][^{]*#arena/);
});
test('portrait tablet results put all report controls in separate bounded lanes',()=>{
 assert.match(css,/\[data-phase=results\]>#battlePanel\{display:contents\}/);
 assert.match(css,/#arenaStage\{\s*position:absolute;inset:0;z-index:0/);
 for(const [id,row] of [['.standings-panel',1],['#arenaHeading',2],['#fighterInfo',4],['#resultsPanel',5],['#decision',6],['#advancedPanel',7]]){
  assert.ok(css.includes(id+'{grid-row:'+row));
 }
 assert.match(css,/width:min\(100cqw,calc\(100cqh\*720\/632\)\)/);
});
test('spectator score clears the profile and standings clear their own controls',()=>{
 assert.match(css,/\.champions-menu-strip\{\s*top:var\(--hud-bottom\)/);
 assert.match(css,/\[data-standings-expanded=true\]>#decision\{\s*top:auto;bottom:var\(--south\);height:132px/);
 assert.match(css,/bottom:calc\(var\(--south\) \+ 140px\);width:var\(--spectator-rail\)/);
 for(const [w,h] of [[760,600],[1024,768],[1280,720],[1920,1080]]){
  const edge=Math.max(12,Math.min(w*.015,24)),rail=Math.max(300,Math.min(w*.32,460));
  assert.ok(w-rail-edge-12>=420);
  assert.ok(h-58-144>=398);
 }
});
test('extraction keeps the camera safe-field convention and bounded controls',()=>{
 const html=read('expedition.html'),camera=read('src/expedition/preview.js');
 assert.match(html,/class="hud" data-overlay="top"/);
 assert.match(html,/<footer data-overlay="bottom">/);
 assert.match(camera,/const side=footer\.width<b\.width\*\.8/);
 assert.match(viewport,/\[data-overlay\]\{width:clamp\(310px,32vw,440px\)\}/);
 for(const [w,h] of [[760,600],[1024,768],[1280,720],[1920,1080]]){
  const rail=Math.max(310,Math.min(w*.32,440));
  assert.ok(rail<w*.8);assert.ok(h*.42+h*.44<h-8);
 }
 for(const w of [700,768,1024]){
  assert.ok(w-8>w*.8); // portrait bars continue to occupy the full width
 }
 assert.match(viewport,/\[data-screen=expedition\] footer\{max-height:44dvh;overflow:auto/);
});

test('Railway assembler includes the B7/B8 audit exactly once before contextual guidance',async()=>{
 const manifest=read('interface-polish.css');
 const paths=[...manifest.matchAll(/@import "([^"]+)";/g)].map(m=>m[1]);
 const expected=readdirSync(new URL('../styles/interface-polish',import.meta.url)).sort();
 assert.deepEqual(paths.map(p=>p.split('/').at(-1)).sort(),expected);
 for(const path of paths)assert.ok(Buffer.byteLength(read(path))<=10000);
 const assembled=await stylesheet('interface-polish.css');
 assert.equal(assembled,paths.map(p=>read(p).replaceAll('url("../../assets/','url("./assets/')).join(''));
 assert.ok(assembled.endsWith(css+read('styles/interface-polish/context-guide.css').replaceAll('url("../../assets/','url("./assets/')));
});
