import release from '../build.json' with {type:'json'};
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {openActivityTelemetry,validActivityReport} from '../server/activity-telemetry.js';
import {createPlayAnalytics} from '../src/play-analytics.js';
const build=release.release,DAY=86400000;
const report=()=>({schema:1,build,soloSeconds:12,quickSeconds:0,starts:1,finishes:0,exits:0});
test('daily activity aggregation rejects identifiers and expires data',()=>{
 let t=100*DAY;const db=new DatabaseSync(':memory:');try{const sink=openActivityTelemetry(db,{now:()=>t,build,limit:2}),v=report();
 assert.equal(validActivityReport({...v,guest:'x'}),false);assert.equal(sink.record({...v,build:'wrong'}),400);
 assert.equal(sink.record(v),200);assert.equal(sink.record({...v,starts:0,finishes:1}),200);assert.equal(sink.record(v),429);
 const [row]=sink.report();assert.equal(row.reports,2);assert.equal(row.soloSeconds,24);assert.equal(row.starts,1);assert.equal(row.finishes,1);assert.equal(row.id,undefined);
 t+=30*DAY;sink.cleanup();assert.equal(sink.report().length,0);
 }finally{db.close();}
});
test('revocation discards pending activity; never retransmit cumulative counts',()=>{
 let t=0;const sent=[],a=createPlayAnalytics({now:()=>t,visible:()=>true,send:v=>sent.push(v)});
 a.enable(true);a.update({phase:'draft',mode:'quick',playing:true});t=5000;a.enable(false);a.flush();assert.equal(sent.length,0);
 a.enable(true);a.update({phase:'draft',mode:'quick',playing:true});t=10000;a.flush();t=15000;a.flush();a.update({phase:'over',mode:'quick'});a.flush();a.flush();
 assert.equal(sent.reduce((n,r)=>n+r.quickSeconds,0),10);assert.equal(sent.reduce((n,r)=>n+r.starts,0),1);assert.equal(sent.reduce((n,r)=>n+r.finishes,0),1);assert.ok(sent.every(v=>validActivityReport(v)));
});
