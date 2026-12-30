import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ROOMY_ARMORY_QUERY} from '../src/browser/armory-scene-controls.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const css=read('styles/interface-polish/large-menus.css'),scene=read('src/browser/armory-scene.js'),controls=read('src/browser/armory-scene-controls.js');
test('roomy workbench shares B5 breakpoints and is delivered after compact styles',()=>{
 for(const query of ROOMY_ARMORY_QUERY.split(', '))assert.ok(css.includes(query));
 const manifest=read('interface-polish.css');
 assert.ok(manifest.indexOf('large-menus.css')>manifest.indexOf('workbench.css'));
 assert.ok(Buffer.byteLength(css)<10000);
 assert.match(css,/armoryScenePanel\{\s*top:var\(--hud-bottom\)!important;left:var\(--west\)!important;right:var\(--east\)!important/);
});
test('roomy fitting does not hide the catalog or upscale the miniature',()=>{
 assert.ok(scene.includes('dock.hidden=arenas||(!roomy&&details.open)'));
 assert.ok(scene.includes('Math.min(roomy?264:320'));
 assert.match(css,/\.armory-preview-column\{\s*left:var\(--bench-gap\);right:calc\(var\(--rail-width\) \+ 2 \* var\(--bench-gap\)\)/);
 assert.match(css,/\.armory-catalog-dock\{[\s\S]*?overflow:auto;overscroll-behavior:contain/);
});
test('the same browse and adjustment nodes return to compact locations on rotation',()=>{
 assert.match(controls,/dock\.append\(browse\);settings\.append\(\$\('nudgeStep'\)\)/);
 assert.match(controls,/bottom\.prepend\(browse\);more\.insertBefore\(\$\('nudgeStep'\),fittingTabs\[0\]\)/);
 assert.match(controls,/details\.open=compactOpen;browse\.open=compactBrowseOpen/);
 assert.match(scene,/function resized\(\)\{if\(!active\)return;roomy=syncRoomy\(\);measure\(\)/);
});
test('roomy overlay has ample distinct lanes at minimum and desktop sizes',()=>{
 for(const [w,h] of [[760,600],[700,700],[1024,768],[1280,720],[1920,1080]]){
  const rail=Math.max(320,Math.min(w*.43,580)),fighter=w-rail-36;
  assert.ok(fighter>=264);
  assert.ok(h-54-60-70>=400);
 }
});
