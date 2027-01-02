import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {daylightAt,paintSceneDaylight} from '../src/expedition/daylight.js';
import {groundPalette} from '../src/expedition/terrain-art.js';
import {rotation} from '../src/expedition/archetypes.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('one uniform screen-space scene shade includes foreground and depth, before readable cues',()=>{
 const calls=[],g={save(){calls.push('save');},restore(){calls.push('restore');},
  setTransform(...a){calls.push(a);},fillRect(...a){calls.push([this.globalAlpha,...a]);}};
 const light=daylightAt(5400);
 paintSceneDaylight(g,light,380,760);
 assert.deepEqual(calls,['save',[1,0,0,1,0,0],'save',[light.opacity*.78,0,0,380,760],'restore','restore']);
 assert.ok(light.opacity*.78<.33);
 calls.length=0;paintSceneDaylight(g,null,380,760);assert.deepEqual(calls,[]);
 const live=read('src/expedition/live-view.js');
 assert.ok(live.indexOf('  drawForeground(ctx,')<live.indexOf('  paintSceneDaylight(ctx,'));
 assert.ok(live.indexOf('  paintSceneDaylight(ctx,')<live.indexOf('  drawStoryCues(ctx,'));
 assert.equal(live.match(/paintSceneDaylight\(ctx,/g)?.length,1);
 assert.doesNotMatch(read('src/expedition/countryside.js'),/paintDaylight\(/);
 assert.doesNotMatch(read('src/expedition/occlusion.js'),/country\.light\.opacity/);
});

test('six world styles reuse one deterministic material system with distinctive ground colors',()=>{
 const palettes=rotation.map(groundPalette);
 assert.equal(new Set(palettes.map(p=>p[0])).size,rotation.length);
 for(const p of palettes){assert.equal(p.length,5);assert.match(p[0],/^#[0-9a-f]{6}$/i);
  assert.ok(p.slice(1).every(c=>/^#[0-9a-f]{8}$/i.test(c)));}
 assert.deepEqual(groundPalette('unknown'),groundPalette('Riverlands'));
});

test('polish preserves the existing camera, tap controls, world clock and small HUD module',()=>{
 const html=read('expedition.html'),css=read('expedition-hud.css');
 assert.ok(Buffer.byteLength(css)<10000);
 for(const id of ['stance','hostility','travel','hold','enter','moreToggle','remaining','worldZoom','mate0'])
  assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/expedition-hud\.css\?v=roster16/);
 assert.match(html,/preview\.js\?v=extraction-sustained-636/);
 assert.doesNotMatch(html,/id="clock"|Time in this run/);
 const preview=read('src/expedition/preview.js');
 assert.doesNotMatch(preview,/\$\('clock'\)/);
 assert.match(preview,/camera\.frame\(watch,cameraBounds/);
 assert.match(preview,/command\('Rally',\{goal,point\}\)/);
 assert.match(preview,/paintDaylight\(g,country\.light,sheet\.x/);
 assert.match(css,/#travel:enabled/);
 assert.match(css,/#dial button\[data-drag=true\]/);
});
