import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {BRUISER_ATLASES} from '../src/bruiser-paperdoll.js';
import {ROGUE_ATLASES} from '../src/rogue-paperdoll.js';
import {RANGED_ATLASES} from '../src/ranged-paperdoll.js';
import {MODULAR_ATLASES} from '../src/modular-bruiser.js';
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

test('all illustrated battlefield atlases are served as WebP, including versioned URLs',async()=>{
 const server=createApp();
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const version=JSON.parse(readFileSync(new URL('../build.json',import.meta.url),'utf8')).version;
 try{
  for(const name of [...BRUISER_ATLASES,...ROGUE_ATLASES,...RANGED_ATLASES,...MODULAR_ATLASES]){
   const path='/assets/art/'+name+'?v='+version;
   const res=await fetch(url+path);
   assert.equal(res.status,200,name);
   assert.equal(res.headers.get('content-type'),'image/webp',name);
   assert.equal(res.headers.get('cache-control'),'no-cache',name);
   assert.deepEqual(Buffer.from(await res.arrayBuffer()),readFileSync(new URL('../assets/art/'+name,import.meta.url)),name);
   const head=await fetch(url+path,{method:'HEAD'});
   assert.equal(head.status,200,name);
   assert.equal(head.headers.get('content-type'),'image/webp',name);
   assert.equal(await head.text(),'');
  }
  for(const path of ['/personalization.html','/personalization.css','/src/browser/personalization-page.js']){const r=await fetch(url+path+'?v='+version);assert.equal(r.status,200,path);assert.ok((await r.text()).length>100);}
  const missing=await fetch(url+'/assets/art/not-approved.webp');
  assert.equal(missing.status,404);
  await missing.text();
 }finally{await new Promise(r=>server.close(r));}
});


test('standalone placement editor is served as isolated HTML, not a source download',async()=>{const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;try{const r=await fetch(url+'/tools/paperdoll/editor.html');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/^text\/html/);assert.match(r.headers.get('content-security-policy'),/sandbox allow-scripts allow-downloads/);assert.match(r.headers.get('content-security-policy'),/script-src 'sha256-/);assert.ok(!r.headers.get('content-security-policy').includes('allow-same-origin'));assert.equal(await r.text(),readFileSync(new URL('../tools/paperdoll/editor.html',import.meta.url),'utf8'));const no=await fetch(url+'/tools/paperdoll/README.md');assert.equal(no.status,404);await no.text();}finally{await new Promise(r=>server.close(r));}});
