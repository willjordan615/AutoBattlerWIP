import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {createStaticDelivery} from '../server/static-delivery.js';
import {stylesheetEntries} from '../server/stylesheet.js';

const serve=createStaticDelivery();
for(const name of stylesheetEntries)test(name+' serves each component once in manifest order',async()=>{
 const base=new URL('../',import.meta.url);
 const group=name.slice(0,-4);
 const dir=new URL('styles/'+group+'/',base);
 const manifest=await readFile(new URL(name,base),'utf8');
 const paths=Array.from(manifest.matchAll(/@import "([^"]+)";/g),m=>m[1]);
 const files=await readdir(dir);
 assert.deepEqual([...paths].sort(),files.sort().map(f=>'./styles/'+group+'/'+f));
 let expected='';
 for(const path of paths){
  const url=new URL(path,base);
  assert.ok((await stat(url)).size<=10000,path+' exceeds 10 KB');
  const css=await readFile(url,'utf8');
  assert.doesNotMatch(css,/@import/);
  expected+=css.replaceAll('../../assets/','./assets/');
 }
 const path='/'+name;
 let status,body;
 await serve({method:'GET',headers:{},url:path},{
  writeHead(code){status=code;},end(data){body=data;}
 },path);
 assert.equal(status,200);
 assert.ok(body.toString()===expected,'served CSS differs from ordered modules');
});
