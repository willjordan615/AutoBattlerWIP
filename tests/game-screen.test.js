import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readStaticFile} from '../server/stylesheet.js';
import {mapFrame,mapPoint} from '../src/expedition/viewport.js';
import {interpolatedWorldCamera} from '../src/browser/arena-lod.js';
import {portraitBacking} from '../src/browser/portrait-camera.js';

test('all screens load the shared fixed root and the bundled app includes the HUD layer',async()=>{
 for(const page of ['index','armory','glossary','expedition','dungeon-lab','scalability-lab']){
  const html=await readFile(page+'.html','utf8');
  for(const marker of ['data-viewport','viewport-fit=cover','<main data-screen=','./viewport.css'])assert.ok(html.includes(marker),page+' '+marker);
 }
 assert.match(String(await readStaticFile('interface-polish.css')),/main\[data-screen=game\]/);
});
test('orders and markers share one projection clear of overlaid controls',()=>{
 for(const [w,h,top,bottom,rail] of [[320,480,115,345,0],[370,800,140,630,0],[800,370,125,220,500]]){
  const f=mapFrame(w,h,top,bottom,rail);
  assert.ok(f.x>=0&&f.x+720*f.zoom<=(rail||w));
  assert.ok(f.y>=(rail?0:top)&&f.y+960*f.zoom<=(rail?h:bottom));
  for(const [x,y] of [[10,10],[360,480],[710,950]]){
   const p=mapPoint(f,f.x+x*f.zoom,f.y+y*f.zoom);
   assert.ok(Math.hypot(p.x-x,p.y-y)<1e-6);
  }
 }
});
test('dungeon overview fits the whole world within a constant pixel budget',()=>{
 for(const aspect of [320/568,370/800,800/370,16/9]){
  const {width:w,height:h}=portraitBacking(aspect,1,112);
  assert.ok(w*h<=720*632);
  const camera=interpolatedWorldCamera({width:2160,height:1560,headroom:112,partyX:1,partyY:1,progress:0,viewportWidth:w,viewportHeight:h});
  assert.ok(camera.left<=0&&camera.top<=0);
  assert.ok((2160-camera.left)*camera.zoom<=w+.001);
  assert.ok((1560-camera.top)*camera.zoom<=h+.001);
 }
});

test('main menu links directly to Extraction and the field returns to the menu',async()=>{
 const home=await readFile('src/game/match-screen.js','utf8');
 const field=await readFile('expedition.html','utf8');
 assert.ok(home.includes("button('Extraction','Loot and escape',()=>location.assign('./expedition.html'))"));
 assert.ok(field.includes('href="./" aria-label="Back to main menu"'));
 const css=String(await readStaticFile('interface-polish.css'));
 assert.ok(css.includes('[data-armory=true]>#armoryScenePanel'));
 assert.ok(!css.includes('>#menuArena:not([hidden]){\n position:absolute!important'));
});
