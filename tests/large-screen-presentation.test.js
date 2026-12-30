import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const menu=read('styles/interface-polish/large-screen.css');
const combat=read('styles/interface-polish/large-combat.css');
test('large-screen overlay rules are limited to tablet and larger viewports',()=>{
 for(const css of [menu,combat]){
  assert.match(css,/orientation:landscape\) and \(min-width:760px\) and \(min-height:600px\)/);
  assert.match(css,/orientation:portrait\) and \(min-width:(700|1101)px\)/);
  assert.doesNotMatch(css,/@media[^{]+max-width:499px/);
 }
 const manifest=read('interface-polish.css');
 assert.ok(manifest.indexOf('screen.css";')<manifest.indexOf('large-screen.css";'));
 assert.ok(manifest.indexOf('large-screen.css";')<manifest.indexOf('large-combat.css";'));
});
test('menu and queue retain a shared edge-to-edge scene beneath the dock',()=>{
 assert.match(menu,/#layout:is\(\[data-phase=mode\],\[data-phase=queue\]\).*?>#menuArena\{\s*position:absolute;inset:0;width:100%;height:100%/);
 assert.match(menu,/#layout:is\(\[data-phase=mode\],\[data-phase=queue\]\).*?>#decision\{\s*position:absolute;z-index:3;inset:auto var\(--east\) var\(--south\) var\(--west\)/);
 assert.match(menu,/#menuArena>#arena\{\s*border:0;border-radius:0;box-shadow:none/);
 assert.match(menu,/width:max\(100cqw,calc\(100cqh\*720\/632\)\)/);
 assert.match(menu,/width:max\(100cqw,calc\(100cqh\*720\/520\)\)/);
 assert.match(menu,/#gameHud\{[\s\S]*?pointer-events:none;/);
 assert.match(menu,/#gameHud button\{\s*pointer-events:auto/);
});
test('combat and results keep the same full-screen scene fit independent of overlay state',()=>{
 assert.match(combat,/#layout:is\(\[data-phase=fight\],\[data-phase=results\]\) #arenaStage\{\s*position:absolute!important;inset:0!important;grid-area:auto!important/);
 assert.match(combat,/width:100%!important;height:100%!important/);
 assert.match(combat,/#arenaSurface\{[\s\S]*?width:min\(100cqw,calc\(100cqh\*720\/520\)\)/);
 assert.match(combat,/#arenaSurface:has\(#arena\[data-wall=true\]\)\{\s*width:min\(100cqw,calc\(100cqh\*720\/632\)\)/);
 assert.match(combat,/#arenaSurface #arena\{\s*display:block;width:100%;height:auto/);
 assert.match(combat,/#layout\[data-phase=fight\]\[data-combat-tray=closed\]\{\s*grid-template-areas:/);
 assert.doesNotMatch(combat,/\[data-combat-tray=closed\][^{]*#arena/);
 assert.match(combat,/#combatEventTray\{\s*position:fixed/);
});

test('large combat standings cannot occupy the right-side controls',()=>{
 assert.match(combat,/#arenaStage #arenaSurface>\.standings-panel\{\s*position:fixed;inset:var\(--hud-bottom\) calc\(var\(--info-width\) \+ var\(--overlay-edge\) \+ 8px\) auto var\(--west\)/);
});
test('draft information does not stretch to fill the exposed character view',()=>{
 assert.match(menu,/#draftSelection\{\s*align-self:start;max-height:24dvh/);
});

test('living menu crops decorative headroom uniformly and seats the controls on the existing rail',()=>{
 const focus=read('styles/interface-polish/menu-focus.css');
 const manifest=read('interface-polish.css');
 assert.ok(manifest.indexOf('large-combat.css";')<manifest.indexOf('menu-focus.css";'));
 assert.match(focus,/width:max\(100cqw,calc\(100cqh\*720\/552\)\);height:auto/);
 assert.match(focus,/aspect-ratio:720\/632;translate:var\(--menu-pan,0%\) 0/);
 assert.match(focus,/margin-top:max\(calc\(100cqh - var\(--menu-width\)\*632\/720\),calc\(var\(--menu-width\)\*-96\/720\)\)/);
 assert.match(focus,/background:#321d14 url\("\.\.\/\.\.\/assets\/art\/menu\/rail\.webp\?v=rail1"\) center top\/100% auto no-repeat/);
 for(const line of focus.split('\n').filter(s=>s.includes('#layout:'))){
  assert.match(line,/\[data-phase=mode\],\[data-phase=queue\]/);
  for(const state of ['armory','codex','champion-stable','champion-standings'])assert.ok(line.includes('[data-'+state+'=true]'));
 }
 // Representative wide geometries: preserve uniform scaling, cover the
 // available height, and remove only decorative headroom from the top.
 for(const [w,h] of [[760,600],[1024,768],[1363,936],[1920,1080],[2560,1080]]){
  const width=Math.max(w,h*720/552),scale=width/720;
  const crop=Math.min(width*632/720-h,96*scale);
  assert.ok(crop/scale>=79.99&&crop/scale<=96.01);
  assert.ok(width>=w&&width*632/720-crop>=h-0.01);
 }
});

test('phase HUD offsets and asymmetric safe edges stay on overlays',()=>{
 const screen=read('styles/interface-polish/screen.css');
 assert.ok(screen.includes('--hud-bottom:calc(var(--north) + var(--hud-height))'));
 assert.ok(screen.includes('--safe-width:calc(100% - var(--west) - var(--east))'));
 assert.ok(menu.includes('max-width:var(--safe-width)'));
 assert.ok(menu.includes('inset:var(--hud-bottom) max(var(--east),var(--large-edge))'));
 assert.match(combat,/#arenaStage\{[^}]*padding:0;/);
 assert.doesNotMatch(combat,/54px|100cqh -/);
});
