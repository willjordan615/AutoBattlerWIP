import test from 'node:test';
import assert from 'node:assert/strict';
import {entries} from '../src/browser/glossary-scenarios.js';
import {cardDetail} from '../src/module-info.js';
test('each recruit lesson documents the conditional catch-up offer and pick cost',()=>{
 const recruits=entries.filter(c=>c.kind==='unit');assert.equal(recruits.length,3);
 for(const c of recruits){assert.equal(c.detail,cardDetail(c));assert.match(c.detail,/previous round winner has more fighters than the lowest-placing surviving player/);assert.match(c.detail,/guarantees a random recruit/);assert.match(c.detail,/costs one pick/);}
 assert.ok(entries.filter(c=>c.kind!=='unit').every(c=>!c.detail.includes('Catch-up:')));
});
