import test from 'node:test';
import assert from 'node:assert/strict';
import {createOpeningPresentation} from '../src/browser/opening-presentation.js';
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
