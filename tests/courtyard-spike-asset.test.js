import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/index.js';

test('production server serves the exact courtyard spike atlas without widening the art allowlist',async()=>{
 const server=createApp();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const response=await fetch(origin+'/assets/art/courtyard-spike.webp?v=asset-test');
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/webp');
  const bytes=Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.equal(bytes.toString('ascii',12,16),'VP8X');
  assert.equal(bytes.readUIntLE(24,3)+1,96);
  assert.equal(bytes.readUIntLE(27,3)+1,96);
  assert.equal((await fetch(origin+'/assets/art/not-allowed.webp')).status,404);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
