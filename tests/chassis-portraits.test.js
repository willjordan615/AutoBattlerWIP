import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHASSIS_PORTRAITS,warmChassisPortraits} from '../src/browser/chassis-portraits.js';
test('all three CSS portraits are preloaded and decoded once without blocking',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../presentation.css',import.meta.url),'utf8');
 assert.equal(CHASSIS_PORTRAITS.length,3);
 for(const url of CHASSIS_PORTRAITS){assert.ok(html.includes('rel="preload" as="image" type="image/webp" href="'+url+'"'));assert.ok(css.includes(url));}
 let decoded=0;class Img{decode(){decoded++;return Promise.resolve();}}
 const a=warmChassisPortraits({ImageCtor:Img});assert.equal(decoded,3);assert.deepEqual(a.map(i=>i.src),CHASSIS_PORTRAITS);assert.equal(warmChassisPortraits({ImageCtor:Img}),a);assert.equal(decoded,3);
});
