import test from 'node:test';
import assert from 'node:assert/strict';
import {draftScoutOrder,nextDraftScoutSeat} from '../src/browser/draft-view.js';
test('scouting cycles only deployed surviving opponents and returns to the local seat',()=>{const match={players:[{hp:20,squad:[{}]},{hp:0,squad:[{}]},{hp:40,squad:[{}]},{hp:50,squad:[{}]}]},before=JSON.stringify(match);assert.deepEqual(draftScoutOrder(match,2),[2,0,3]);assert.equal(nextDraftScoutSeat(match,2,2),0);assert.equal(nextDraftScoutSeat(match,2,0),3);assert.equal(nextDraftScoutSeat(match,2,3),2);assert.equal(nextDraftScoutSeat(match,2,1),2);assert.equal(JSON.stringify(match),before);});
