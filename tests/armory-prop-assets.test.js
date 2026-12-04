import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createApp} from '../server/index.js';
import {PROP_ATLAS,PROP_MASK} from '../src/armory-props.js';
const version=JSON.parse(readFileSync(new URL('../build.json',import.meta.url),'utf8')).version;
test('atlas and mask byte identity and restricted HTTP delivery',async()=>{
 const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const [name,mime,sha] of [[PROP_ATLAS,'image/webp','51d491a1049725fd851b19c4a1db5b4e00bb1167'],[PROP_MASK,'image/png','0885eb300dba7a9a1543f5ae6efb681eae5895de']]){
  const bytes=readFileSync(new URL('../assets/art/'+name,import.meta.url));assert.equal(createHash('sha1').update('blob '+bytes.length).update(Buffer.from([0])).update(bytes).digest('hex'),sha);
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/assets/art/'+name+'?v='+version);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),mime);assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
 }}finally{await new Promise(r=>server.close(r));}
});
