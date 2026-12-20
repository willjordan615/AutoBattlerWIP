import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {readFile} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createStaticAssetCache,StaticAssetBusy} from '../server/static-asset-cache.js';
import {createStaticDelivery} from '../server/static-delivery.js';

test('28 simultaneous 310-module launches share disk reads, hashes and gzip work',async()=>{
 let reads=0,compressions=0;
 const cache=createStaticAssetCache({
  read:async file=>{reads++;return Buffer.from(file.repeat(512));},
  compress:async data=>{compressions++;return gzipSync(data);}
 });
 const jobs=Array.from({length:28},()=>Array.from({length:310},(_,i)=>cache.get('module-'+i,true))).flat();
 assert.deepEqual(cache.counts(),{entries:0,bytes:0,active:8,queued:302,pending:310});
 const results=await Promise.all(jobs);
 assert.equal(results.length,8680);
 assert.equal(reads,310);assert.equal(compressions,310);
 assert.equal(cache.counts().entries,310);assert.equal(cache.counts().pending,0);
 for(let i=0;i<310;i++)assert.equal(results[i],results[310+i]);
 await Promise.all(Array.from({length:310},(_,i)=>cache.get('module-'+i,true)));
 assert.equal(reads,310);assert.equal(compressions,310);
});

test('cold work is bounded, identical requests coalesce at capacity, failures release slots',async()=>{
 const releases=[];
 const cache=createStaticAssetCache({maxActive:1,maxPending:2,read:file=>new Promise((resolve,reject)=>releases.push({file,resolve,reject}))});
 const a=cache.get('a',false),b=cache.get('b',false);
 assert.equal(cache.get('a',false),a);
 await assert.rejects(cache.get('c',false),StaticAssetBusy);
 assert.equal(releases.length,1);
 releases[0].reject(Error('deleted'));assert.equal(await a,null);
 assert.equal(releases[1].file,'b');releases[1].resolve(Buffer.from('b'));await b;
 assert.equal(cache.counts().pending,0);
 const retry=cache.get('a',false);releases[2].resolve(Buffer.from('a'));assert.ok(await retry);
});

test('resident bytes, entry count, LRU and local expiry are bounded',async()=>{
 let now=0,reads=0;
 const cache=createStaticAssetCache({maxBytes:6,maxEntries:2,ttlMs:1000,now:()=>now,read:async f=>{reads++;return Buffer.from(f);}});
 await cache.get('aa',false);await cache.get('bb',false);await cache.get('aa',false);await cache.get('cc',false);
 assert.equal(cache.counts().entries,2);assert.equal(cache.counts().bytes,4);
 await cache.get('aa',false);assert.equal(reads,3);
 await cache.get('bb',false);assert.equal(reads,4);
 await cache.get('too-large',false);assert.ok(cache.counts().bytes<=6);
 now=1001;await cache.get('bb',false);assert.equal(reads,6);
 const zipped=createStaticAssetCache({maxBytes:1100,read:async()=>Buffer.alloc(1024),compress:async()=>Buffer.alloc(100)});
 await zipped.get('x',true);assert.equal(zipped.counts().entries,0);
});

test('HTTP cache variants, validators, HEAD, worker CSP and release invalidation',async t=>{
 let reads=0,gzips=0;
 const cache=createStaticAssetCache({read:async f=>{reads++;return readFile(f);},compress:async b=>{gzips++;return gzipSync(b);}});
 const version='current-release';
 const serve=createStaticDelivery({cache,version,cacheVersioned:true});
 const server=createServer((req,res)=>serve(req,res,new URL(req.url,'http://local').pathname).catch(e=>{res.writeHead(500);res.end(String(e));}));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const call=(path,method='GET',headers={})=>new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',port:server.address().port,path,method,headers},res=>{
   const parts=[];res.on('data',b=>parts.push(b));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(parts)}));
  });req.on('error',reject);req.end();
 });
 const path='/src/simulation.js?v='+version;
 const plain=await call(path),zip=await call(path,'GET',{'Accept-Encoding':'gzip'});
 assert.equal(plain.status,200);assert.equal(zip.status,200);
 assert.equal(zip.headers['content-encoding'],'gzip');assert.deepEqual(gunzipSync(zip.body),plain.body);
 assert.equal(plain.headers['cache-control'],'public, max-age=3600, immutable');
 assert.equal(zip.headers.vary,'Accept-Encoding');assert.notEqual(plain.headers.etag,zip.headers.etag);
 const hit=await call(path,'GET',{'Accept-Encoding':'gzip','If-None-Match':'W/'+zip.headers.etag});
 assert.equal(hit.status,304);assert.equal(hit.body.length,0);
 const head=await call(path,'HEAD',{'Accept-Encoding':'gzip'});
 assert.equal(head.status,200);assert.equal(head.body.length,0);assert.equal(Number(head.headers['content-length']),zip.body.length);
 for(const suffix of ['', '?v=old', '?v='+version+'&v=other']){
  const r=await call('/src/simulation.js'+suffix);assert.equal(r.headers['cache-control'],'no-cache');
 }
 assert.equal(reads,1);assert.equal(gzips,1);
 const identity=await call(path,'GET',{'Accept-Encoding':'gzip;q=0'});
 assert.equal(identity.headers['content-encoding'],undefined);assert.deepEqual(identity.body,plain.body);
 for(const url of ['/index.html?v='+version,'/build.json?v='+version]){
  const r=await call(url);assert.equal(r.status,200);assert.equal(r.headers['cache-control'],'no-cache');
 }
 const theme=await call('/menu-theme.css?v='+version);
 assert.equal(theme.status,200);assert.ok(theme.headers['content-type'].startsWith('text/css'));
 const worker=await call('/src/browser/dungeon-simulation-worker.js?v='+version);
 assert.match(worker.headers['content-security-policy'],/wasm-unsafe-eval/);
 assert.doesNotMatch(plain.headers['content-security-policy'],/wasm-unsafe-eval/);
 assert.equal((await call('/server/index.js')).status,404);
 assert.equal((await call('/%E0%A4%A')).status,400);
 assert.equal((await call('/src/nonexistent.js')).status,404);
});

test('saturated static cold work returns a retryable 503 without changing API admission',async()=>{
 const cache={get:async()=>{throw new StaticAssetBusy();}};
 const serve=createStaticDelivery({cache});
 let response,header;
 await serve({method:'GET',url:'/src/simulation.js',headers:{}},{
  setHeader:(k,v)=>{header=[k,v];},writeHead:(status,headers)=>{response={status,headers};},end:()=>{}
 },'/src/simulation.js');
 assert.deepEqual(header,['Retry-After','1']);
 assert.equal(response.status,503);assert.equal(response.headers['Cache-Control'],'no-store');
});

test('illustrated menu ships nine bounded WebPs through the production allowlist',async()=>{
 const serve=createStaticDelivery();
 let bytes=0;
 for(const key of ['solo','quick','ranked','armory','guide','options','shelf','rail','profile']){
  const path='/assets/art/menu/'+key+'.webp';
  let status,headers,body;
  await serve({method:'GET',headers:{},url:path+'?v=wood1'},{
   writeHead(code,h){status=code;headers=h;},end(data){body=data;}
  },path);
  assert.equal(status,200,key);
  assert.equal(headers['Content-Type'],'image/webp');
  assert.equal(body.toString('ascii',8,12),'WEBP');
  bytes+=body.length;
 }
 assert.ok(bytes<300000);
});

test('loading screen title and both progress layers remain available with menu art',async()=>{
 const serve=createStaticDelivery();
 for(const name of ['title','empty','full']){
  const path='/assets/art/loader/'+name+'.webp';
  let status,body;
  await serve({method:'GET',headers:{},url:path},{
   writeHead(code){status=code;},end(data){body=data;}
  },path);
  assert.equal(status,200,path);
  assert.equal(body.toString('ascii',8,12),'WEBP');
 }
});

test('Solo room and controls ship as WebP under 150 KB combined',async()=>{
 const serve=createStaticDelivery();
 let bytes=0;
 for(const name of ['room','board','gate','back']){
  const path='/assets/art/solo/'+name+'.webp';
  let status,body;
  await serve({method:'GET',headers:{},url:path},{
   writeHead(code){status=code;},end(data){body=data;}
  },path);
  assert.equal(status,200,path);
  assert.equal(body.toString('ascii',8,12),'WEBP');
  bytes+=body.length;
 }
 assert.ok(bytes<150000);
});
