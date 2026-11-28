import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createApp} from '../server/index.js';
test('production import graph and browser module identities are valid',()=>{
 assert.match(execFileSync(process.execPath,['scripts/audit-architecture.js'],{encoding:'utf8',cwd:new URL('../',import.meta.url)}),/Architecture:/);
});
test('static assets revalidate, negotiate gzip and leave private responses uncached',async()=>{
 const server=createApp();
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 try{
  const a=await fetch(url+'/src/game.js',{headers:{'Accept-Encoding':'identity'}});
  assert.equal(a.status,200);assert.equal(a.headers.get('cache-control'),'no-cache');
  assert.equal(a.headers.get('content-encoding'),null);const etag=a.headers.get('etag');assert.ok(etag);
  const source=await a.text();
  const b=await fetch(url+'/src/game.js',{headers:{'Accept-Encoding':'identity','If-None-Match':etag}});
  assert.equal(b.status,304);assert.equal(await b.text(),'');
  const c=await fetch(url+'/src/game.js',{headers:{'Accept-Encoding':'gzip'}});
  assert.equal(c.headers.get('content-encoding'),'gzip');assert.notEqual(c.headers.get('etag'),etag);assert.equal(await c.text(),source);
  const d=await fetch(url+'/src/game.js',{method:'HEAD',headers:{'Accept-Encoding':'identity'}});
  assert.equal(d.headers.get('etag'),etag);assert.equal(await d.text(),'');
  const api=await fetch(url+'/health');assert.equal(api.headers.get('cache-control'),'no-store');await api.text();
 }finally{await new Promise(r=>server.close(r));}
});
