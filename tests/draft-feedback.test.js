import test from 'node:test';
import assert from 'node:assert/strict';
import {createDraftFeedback} from '../src/browser/draft-feedback.js';
test('draft feedback remains local and reduced motion skips transfer animation without suppressing confirmation',async()=>{
 const el={hidden:true,textContent:''};const $=()=>el;let cue=null;
 const feedback=createDraftFeedback({$,doc:{hidden:false},audio:{unlock:async()=>true,play:value=>cue=value},getReducedMotion:()=>true});
 const card={kind:'attack',key:'range',name:'Attack: Range'};
 assert.equal(feedback.draftTransfer(card,0),null);feedback.draftConfirmed(card);
 await Promise.resolve();assert.equal(el.textContent,'Acquired · Range');assert.equal(el.hidden,false);assert.equal(cue,'confirm');
 feedback.clearDraftFeedback();assert.equal(el.hidden,true);assert.equal(el.textContent,'');
 feedback.draftConfirmed(null);assert.equal(el.textContent,'Draft skipped');feedback.clearDraftFeedback();
});
