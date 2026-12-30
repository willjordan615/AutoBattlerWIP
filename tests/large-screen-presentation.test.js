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
 assert.match(menu,/#layout:is\(\[data-phase=mode\],\[data-phase=queue\]\).*?>#decision\{\s*position:absolute;z-index:3;inset:auto 0 var\(--south\) 0/);
 assert.match(menu,/#menuArena>#arena\{\s*border:0;border-radius:0;box-shadow:none/);
 assert.match(menu,/width:max\(100cqw,calc\(100cqh\*720\/632\)\)/);
 assert.match(menu,/width:max\(100cqw,calc\(100cqh\*720\/520\)\)/);
 assert.match(menu,/#gameHud\{[\s\S]*?pointer-events:none;/);
 assert.match(menu,/#gameHud button\{\s*pointer-events:auto/);
});
test('combat and results keep the same full-screen scene fit independent of overlay state',()=>{
 assert.match(combat,/#layout:is\(\[data-phase=fight\],\[data-phase=results\]\) #arenaStage\{\s*position:absolute!important;inset:0!important;grid-area:auto!important/);
 assert.match(combat,/width:100%!important;height:100%!important/);
 assert.match(combat,/#arenaSurface\{[\s\S]*?width:min\(100cqw,calc\(max\(0px,100cqh - 36px\)\*720\/520\)\)/);
 assert.match(combat,/#arenaSurface:has\(#arena\[data-wall=true\]\)\{\s*width:min\(100cqw,calc\(100cqh\*720\/632\)\)/);
 assert.match(combat,/#arenaSurface #arena\{\s*display:block;width:100%;height:auto/);
 assert.match(combat,/#layout\[data-phase=fight\]\[data-combat-tray=closed\]\{\s*grid-template-areas:/);
 assert.doesNotMatch(combat,/\[data-combat-tray=closed\][^{]*#arena/);
 assert.match(combat,/#combatEventTray\{\s*position:fixed/);
});

test('large combat standings cannot occupy the right-side controls',()=>{
 assert.match(combat,/#arenaStage #arenaSurface>\.standings-panel\{\s*position:fixed;inset:calc\(var\(--north\) \+ 54px\) calc\(var\(--info-width\) \+ var\(--overlay-edge\) \+ 8px\) auto var\(--west\)/);
});
test('draft information does not stretch to fill the exposed character view',()=>{
 assert.match(menu,/#draftSelection\{\s*align-self:start;max-height:24dvh/);
});
