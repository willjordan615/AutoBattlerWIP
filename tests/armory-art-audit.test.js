import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,byId,reviewDocument,fitChanges,outfit,proposedDest} from '../scripts/art/armory-audit-core.js';
test('catalog includes every stable design, including bodies',()=>{assert.equal(new Set(catalog.map(i=>i.id)).size,catalog.length);assert.ok(catalog.some(i=>i.id==='hair-17'));assert.ok(catalog.some(i=>i.slot==='body'));});
test('only verified refits become default destination changes',()=>{const doc=reviewDocument();const e=doc.entries['head-01'];e.fit.dx=4;e.grade='refit';assert.deepEqual(fitChanges(doc),{});e.verified=true;assert.deepEqual(fitChanges(doc)['head-01'],proposedDest(byId.get('head-01'),e.fit));e.baseline[0]++;assert.throws(()=>fitChanges(doc),/Stale/);});
test('face adjustment stays independent and body edits are flagged rather than guessed',()=>{const v=outfit(byId.get('hair-17'),{body:'furry'},{dx:2,dy:3,scale:95});assert.equal(v.bodyMod,'default');assert.deepEqual(v.face.offsets.hair,[2,3]);const doc=reviewDocument();doc.entries.furry.fit.dx=1;assert.throws(()=>fitChanges(doc),/Body fit/);});
