import test from 'node:test';
import assert from 'node:assert/strict';
import {createOpeningPresentation,portraitDraftFrame} from '../src/browser/opening-presentation.js';
import {MATCH_INTRO_MS} from '../src/match-intro-timing.js';
test('opening clock anchors once, retains board across draft, and clears transient geometry on exit',()=>{
 const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,style:{opacity:'',removeProperty(){}}});return nodes.get(id);};
 const canvas={dataset:{openingProgress:'5'},getBoundingClientRect:()=>({left:10,top:20,width:200,height:150})};
 let serverTime=1100;const state={onlineState:{openingAt:1000,serverNow:1100}};
 const opening=createOpeningPresentation({$,canvas,ctx:null,COLORS:[],getState:()=>state,estimatedServerTime:()=>serverTime});
 opening.startIntroViewport();assert.deepEqual(opening.viewport.from,{left:10,top:20,width:200,height:150});
 assert.equal(opening.openingElapsed(500),100);serverTime=1600;assert.equal(opening.openingElapsed(550),150);
 assert.equal(opening.openingElapsed(999999),MATCH_INTRO_MS);
 opening.showHostBanner({name:'Test host'});assert.equal($('arenaHostPlayer').textContent,'Hosted by Test host');
 opening.clearHostBanner(true);assert.ok(opening.viewport);assert.equal(canvas.dataset.openingProgress,undefined);
 opening.clearHostBanner();assert.equal(opening.viewport,null);assert.equal($('arenaHostBanner').hidden,true);
});

test('portrait draft centers the focused formation between roster and actions',()=>{
 const units=[{owner:0,x:300,y:290},{owner:0,x:360,y:330},{owner:1,x:500,y:322}];
 for(const [width,height] of [[320,640],[360,640],[380,824],[412,915]]){
  const view={width,height,top:12};
  for(const seat of [0,1]){
   const r=portraitDraftFrame(units,seat,view,12+height*.54,12+height*.9,80);
   assert.equal(r.left+r.width/2,seat?500:330);
   assert.ok(Math.abs(r.top+r.height*.72-(seat?315:303))<1e-6);
  }
  const r=portraitDraftFrame([{owner:0,x:30,y:485}],0,view,400,500,80);
  assert.equal(r.left+r.width/2,30);
  assert.ok(Math.abs(r.top+r.height*(450-view.top)/height-478)<1e-6);
  assert.equal(portraitDraftFrame(units,0,view,500,490,80),null);
 }
});
