import test from 'node:test';
import assert from 'node:assert/strict';
import {resizeBacking,fullFieldBacking,beginWorldFrame,TEAM_COLORS} from '../src/browser/render-surface.js';
import {visualCue} from '../src/browser/visual-cues.js';
import {readFileSync} from 'node:fs';
test('shared backing only reallocates when dimensions change',()=>{
 let w=0,h=0,changes=0;const canvas={get width(){return w;},set width(n){w=n;changes++;},get height(){return h;},set height(n){h=n;changes++;}};
 assert.deepEqual(fullFieldBacking(canvas,1,112),{width:720,height:632});
 for(let i=0;i<120;i++)fullFieldBacking(canvas,1,112);
 assert.equal(changes,2);
 assert.deepEqual(resizeBacking(canvas,540,474),{width:540,height:474});assert.equal(changes,4);
 const transforms=[],ctx={canvas,setTransform(...args){transforms.push(args);},clearRect(...args){assert.deepEqual(args,[0,0,540,474]);}};
 assert.equal(beginWorldFrame(ctx,.75,112,{zoom:2,left:10,top:-20}),1.5);
 assert.deepEqual(transforms,[[1,0,0,1,0,0],[1.5,0,0,1.5,-15,30]]);
 assert.equal(TEAM_COLORS.length,4);assert.ok(Object.isFrozen(TEAM_COLORS));
});
test('all consumers use canonical cue timing without changing source events',()=>{
 const e=Object.freeze({kind:'moduleCue',cue:'shieldBreak',targetId:2});
 assert.deepEqual(visualCue(e,3),{...e,born:3,duration:.4});
 assert.equal(visualCue({kind:'damage'},0,{damageNumbers:false}),null);
 assert.equal(visualCue({kind:'mobility'},0,{afterimages:false}),null);
 assert.equal(visualCue({kind:'wallImpact'},0,{qualityFps:20}),null);
 assert.equal(visualCue({kind:'reaction',ability:'repulsion'},2).kind,'repulsion');
 assert.equal(visualCue({kind:'reaction',ability:'repulsion'},2,{reducedMotion:true}),null);
});
test('world scene adapters use one compositor, no legacy lab actor drawing',()=>{
 const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 for(const path of ['src/game/combat-visuals.js','src/browser/menu-scene.js','src/browser/glossary-page.js','src/browser/dungeon-lab.js','src/browser/armory-arena.js']){
  const s=source(path);assert.match(s,/import \{drawArena\}/,path);assert.match(s,/\bdrawArena\(/,path);assert.match(s,/render-surface\.js/,path);
 }
 assert.match(source('src/game/round-finale.js'),/import \{drawArena\}/);assert.match(source('src/game/round-finale.js'),/\bdrawArena\(/);
 assert.doesNotMatch(source('src/browser/dungeon-lab.js'),/radiusOf\(|ctx\.arc\(u\.x,u\.y,r|ctx\.arc\(p\.x,p\.y,p\.radius/);
 assert.match(source('src/armory-preview.js'),/createArmoryRenderer/);
 assert.match(source('src/standee-renderer.js'),/createArmoryRenderer/);
});
