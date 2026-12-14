import test from 'node:test';
import assert from 'node:assert/strict';
import {auditOffers} from '../scripts/recruitment-audit.js';
test('production recruitment offers by draft position (deterministic 512 opening boards)',t=>{
 const r=auditOffers(512);
 assert.equal(r.boards,512);assert.ok(r.boardsWithRecruit>0&&r.boardsWithRecruit<r.boards);assert.ok(r.recruits<=r.boards*2);assert.ok(r.seats.every(s=>s.turns===512&&s.recruited<=s.offered));
 t.diagnostic(JSON.stringify(r));
});
