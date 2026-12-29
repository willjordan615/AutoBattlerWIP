import release from '../build.json' with {type:'json'};
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createPerformanceTelemetry} from '../src/browser/performance-telemetry.js';
import {openPerformanceTelemetry,validPerformanceReport} from '../server/performance-telemetry.js';
import {createApp} from '../server/index.js';
import {openHistory} from '../server/history.js';
const build=release.release,DAY=86400000;
const report=()=>({schema:1,build,scene:'solo',preset:'balanced',fps:30,frames:60,work:[60,0,0,0,0,0,0],gaps:[0,59,0,0,0,0],backingChanges:0,peakRasterMiB:16});
test('no sampling or sends without consent; discard pending samples on revoke',()=>{
 let t=0,shown=true;const sent=[],canvas={width:720,height:632};
 const a=createPerformanceTelemetry({now:()=>t,visible:()=>shown,send:r=>sent.push(r)});
 const frame=()=>{const s=a.begin({scene:'solo',active:true,preset:'balanced',fps:30,canvas});t+=4;a.finish(s);t+=29;};
 for(let i=0;i<90;i++)frame();a.flush();assert.equal(sent.length,0);
 a.enable(true);for(let i=0;i<60;i++)frame();a.enable(false);a.flush();assert.equal(sent.length,0);
 a.enable(true);const stale=a.begin({scene:'solo',active:true,preset:'balanced',fps:30,canvas});a.enable(false);a.enable(true);a.finish(stale);
 for(let i=0;i<60;i++)frame();shown=false;a.visibility();assert.equal(sent.length,1);assert.equal(sent[0].frames,60);assert.equal(validPerformanceReport(sent[0],build),true);assert.equal(sent[0].gaps[1],59);
 for(let i=0;i<60;i++)frame();a.flush();assert.equal(sent.length,1);
});
test('long active sessions continue sending bounded batches; no scene identifiers or raw data',()=>{
 let t=0;const sent=[],a=createPerformanceTelemetry({initial:true,now:()=>t,visible:()=>true,send:r=>sent.push(r)}),canvas={width:720,height:632};
 for(let i=0;i<7202;i++){const s=a.begin({scene:'menu',active:true,preset:'balanced',fps:60,canvas});t+=2;a.finish(s);t+=14;}
 a.flush();assert.ok(sent.length>=2);assert.ok(sent.every(v=>validPerformanceReport(v,build)));assert.ok(sent.reduce((n,r)=>n+r.frames,0)>=7200);
});
test('strict schema, daily aggregation, rate bound and retention',()=>{
 let t=100*DAY;const db=new DatabaseSync(':memory:');try{
 const sink=openPerformanceTelemetry(db,{now:()=>t,build,limit:2}),v=report();
 assert.equal(sink.record({...v,guest:'secret'}),400);assert.equal(sink.record({...v,build:'stale'}),400);assert.equal(sink.record({...v,work:[1,0,0,0,0,0,0]}),400);
 assert.equal(sink.record(v),200);assert.equal(sink.record({...v,peakRasterMiB:20}),200);assert.equal(sink.record(v),429);
 const [r]=sink.report();assert.equal(r.reports,2);assert.equal(r.frames,120);assert.equal(r.gap1,118);assert.equal(r.peak_raster_mib,20);
 assert.equal(sink.report().length,1);t+=30*DAY;sink.cleanup();assert.equal(sink.report().length,0);
 }finally{db.close();}
});
test('anonymous HTTP write persists only fixed aggregate, no public reader',async()=>{
 const history=openHistory(),server=createApp({history});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{const send=v=>fetch(url+'/api/playtest/performance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)});
 assert.equal((await send(report())).status,200);assert.equal((await send({...report(),id:'x'})).status,400);assert.equal(history.performanceTelemetry.report()[0].reports,1);
 assert.equal((await fetch(url+'/api/playtest/performance')).status,404);
 }finally{await new Promise(r=>server.close(r));}
});
