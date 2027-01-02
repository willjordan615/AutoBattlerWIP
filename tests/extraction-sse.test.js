import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer,get} from 'node:http';
import {once} from 'node:events';
import {createGunzip} from 'node:zlib';
import {PassThrough} from 'node:stream';
import {extractionRoute} from '../server/extraction-route.js';
import {acceptsGzip,extractionStream} from '../server/extraction-sse.js';

test('gzip negotiation respects explicit refusals and identity fallback',()=>{
 for(const value of [undefined,'','br, deflate','gzip;q=0, *','*;q=0','gzip;q=oops','notgzip'])
  assert.equal(acceptsGzip(value),false);
 for(const value of ['gzip','br, GZip; q=0.5','*','*;q=0, gzip;q=1'])
  assert.equal(acceptsGzip(value),true);
});

test('Extraction delivers live frames, replaces a gzip stream and reconnects in plain text',{timeout:15000},async t=>{
 const route=extractionRoute({
  extractionEntries:{releasePending(){},list:()=>[]},
  extractionBank:{read:()=>({total:321})},extractionStock:{read:()=>null},
  extractionCheckpoint:{read:()=>null,save(){}}
 });
 const traffic={openStream:()=>()=>{}};
 const server=createServer((req,res)=>route(req,res,()=>({id:'guest'}),traffic,'test'));
 t.after(()=>{route.close();server.closeAllConnections();server.close();});
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 async function connect(encoding){
  const request=get({host:'127.0.0.1',port:server.address().port,headers:{'Accept-Encoding':encoding}});
  const [res]=await once(request,'response');
  assert.equal(res.headers.vary,'Accept-Encoding');
  assert.equal(res.headers['content-encoding'],encoding==='gzip'?'gzip':undefined);
  const body=encoding==='gzip'?res.pipe(createGunzip()):res;
  let text='';
  body.setEncoding('utf8');
  body.on('data',data=>{text+=data;});
  const ended=once(body,'end');
  while(!text.includes('\n\ndata: ')||!text.endsWith('\n\n'))await once(body,'data');
  assert.match(text,/^retry: 2000\n\n/);
  assert.equal(JSON.parse(text.split('\n\n')[1].slice(6)).bankTotal,321);
  return async()=>{await ended;assert.ok(text.endsWith('event: replaced\ndata: {}\n\n'));};
 }
 const replaced=await connect('gzip');
 const next=await connect('gzip');
 await replaced();
 await connect('gzip;q=0');
 await next();
});

test('queued input is bounded even before compression completes',()=>{
 const res=new PassThrough();
 res.writeHead=()=>{};
 const stream=extractionStream({headers:{'accept-encoding':'gzip'}},res,{});
 stream.write('x'.repeat(256001));
 stream.write('next');
 assert.ok(res.destroyed);
});
